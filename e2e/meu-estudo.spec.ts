import { expect, test } from "@playwright/test";

const G = "/dev/galeria/trilhas", P = (n: number) => `00000000-0000-4000-8300-${String(n).padStart(12, "0")}`;
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { localStorage.setItem("na:aviso-cookies:v1", "1"); localStorage.setItem("na:dica-ferramentas:v1", "1"); }); });

test.describe("Meu Estudo (acervo)", () => {
  test("alto da página: painel e missão com os dados recebidos, e nada estoura a largura", async ({ page }) => {
    await page.goto(G); await expect(page.getByRole("heading", { level: 1, name: "Meu Estudo" })).toBeVisible();
    const p = page.getByTestId("painel-desempenho"); await expect(p.getByRole("img", { name: "Desempenho geral: 78,4% das aulas concluídas" })).toBeVisible(); for (const t of ["+8,2%", "124", "86%", "12"]) await expect(p).toContainText(t);
    const m = page.getByTestId("missao-hoje"); await expect(m).toContainText("3 de 5"); await expect(m.getByRole("checkbox")).toHaveCount(5); await expect(m.getByRole("checkbox", { checked: true })).toHaveCount(3);
    const a = page.getByRole("navigation", { name: "Atalhos do estudo" }); await expect(a.getByRole("link", { name: "Revisões inteligentes" })).toHaveAttribute("href", "/revisoes"); await expect(a.getByRole("link", { name: "Mentor IA" })).toHaveAttribute("href", "/mentor"); await expect(a.getByRole("link", { name: "Meu progresso" })).toHaveAttribute("href", "/desempenho");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test("matéria, assunto e aula: abre a pasta, entra no assunto, a aula tem endereço e o voltar do aparelho refaz o caminho", async ({ page }) => {
    await page.goto(G); await expect(page.getByTestId("card-pasta")).toHaveCount(5); await page.waitForTimeout(1500);
    await page.getByRole("button", { name: /^Abrir a pasta CTB/ }).click(); const pasta = page.getByTestId("pasta-aberta"); await expect(pasta).toBeVisible(); await expect(page).toHaveURL(/pasta=/); await expect(pasta.getByTestId("lista-assuntos").getByRole("listitem")).toHaveCount(7);
    await pasta.getByRole("button", { name: /Normas gerais de circulação/ }).click(); const assunto = page.getByTestId("assunto-aberto"); await expect(assunto.getByRole("heading", { name: "Normas gerais de circulação" })).toBeVisible(); await expect(page).toHaveURL(/assunto=/);
    const aulas = assunto.getByTestId("lista-aulas"); await expect(aulas.getByRole("listitem")).toHaveCount(8); await expect(aulas.getByRole("link")).toHaveCount(7); await expect(aulas.getByRole("link", { name: /Continuar/ })).toHaveAttribute("href", /\/aula\/.+000000000007$/); await expect(aulas.getByRole("listitem").last()).toContainText("libera depois da anterior");
    await page.goBack(); await expect(pasta).toBeVisible(); await page.goBack(); await expect(page.getByTestId("missao-hoje")).toBeVisible(); await expect(page).not.toHaveURL(/pasta=/);
  });

  test("percorrer as pastas pelas setas e pelo teclado; chegar direto num assunto pelo endereço", async ({ page }) => {
    await page.goto(G); await page.waitForTimeout(1500); await page.getByRole("button", { name: "Próxima matéria" }).click(); await expect(page.locator(".ac-vez")).toContainText("Processo Penal"); await page.locator(".ac-pasta[data-frente]").focus(); await page.keyboard.press("ArrowLeft"); await expect(page.locator(".ac-vez")).toContainText("CTB");
    await page.goto(`${G}?pasta=${P(2)}&assunto=00000000-0000-4000-8100-000000000008`); await expect(page.getByTestId("assunto-aberto")).toContainText("Inquérito policial"); await page.getByRole("button", { name: "Processo Penal", exact: true }).click(); await expect(page.getByTestId("pasta-aberta")).toBeVisible();
  });

  test("Minhas aulas: busca, situação e atalho para o assunto dentro da pasta dele", async ({ page }) => {
    await page.goto(G); await page.getByRole("button", { name: "Minhas aulas" }).click(); const lista = page.getByTestId("todas-aulas").getByRole("listitem"); await expect(lista).toHaveCount(8); await page.getByRole("button", { name: /^Mostrar mais/ }).click(); await expect(lista).toHaveCount(15);
    await page.getByRole("radio", { name: "Concluídas" }).click(); await expect(lista).toHaveCount(4); await page.getByRole("radio", { name: "Todas", exact: true }).click(); await page.getByRole("searchbox").fill("inquérito"); await expect(lista).toHaveCount(1);
    await lista.first().getByRole("button").click(); await expect(page.getByTestId("assunto-aberto")).toContainText("Processo Penal"); await page.goBack(); await page.getByRole("searchbox").fill("zzz"); await expect(page.getByTestId("sem-resultados")).toBeVisible();
  });

  test("organizar pela pasta, criar pasta e falha que aparece na tela (sem conta, nada é gravado)", async ({ page }) => {
    await page.goto(`${G}?pasta=${P(1)}`); await page.getByRole("button", { name: "Ações da pasta CTB" }).click(); await page.getByRole("menuitem", { name: "Organizar assuntos" }).click(); await expect(page.getByRole("button", { name: /^Excluir estudo Infrações/ })).toBeVisible();
    await page.getByRole("button", { name: "Todas as pastas" }).click(); const c = page.getByTestId("missao-hoje").getByRole("checkbox", { name: /Fazer mini simulado/ }); await c.click(); await expect(page.getByTestId("missao-hoje").getByRole("alert")).toBeVisible(); await expect(c).not.toBeChecked();
    await page.getByRole("button", { name: "Nova pasta" }).click(); await page.getByLabel(/Nome da pasta/).fill("Direitos Humanos"); await page.getByRole("button", { name: "Criar pasta" }).click(); await expect(page.getByTestId("erro-pastas")).toBeVisible();
  });

  test("sem pastas a página convida a criar a primeira; sem movimento tudo continua acessível", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto(`${G}?vazio=1`); await expect(page.getByTestId("estado-vazio")).toBeVisible(); await page.goto(G); await page.getByRole("button", { name: /^Abrir a pasta CTB/ }).click(); await expect(page.getByTestId("pasta-aberta")).toBeVisible(); await page.getByRole("button", { name: "Todas as pastas" }).click(); await expect(page.getByTestId("missao-hoje")).toBeVisible();
  });
});
