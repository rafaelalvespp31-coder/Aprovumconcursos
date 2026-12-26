import { expect, test } from "@playwright/test";

const G = "/dev/galeria/trilhas";
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { localStorage.setItem("na:aviso-cookies:v1", "1"); localStorage.setItem("na:dica-ferramentas:v1", "1"); }); });

test.describe("Meu Estudo (arquivo)", () => {
  test("gaveta com dados reais: folhear pelo teclado, pela etiqueta e botão que segue a pasta da frente", async ({ page }) => {
    await page.goto(G);
    await expect(page.getByRole("heading", { level: 1, name: "Meu Estudo" })).toBeVisible();
    await expect(page.getByTestId("kpi-total")).toContainText("7");
    await expect(page.getByTestId("kpi-concluidas")).toContainText("2");
    // a pasta da aula em andamento abre na frente e continua direto nela
    const ir = page.getByTestId("palco-continuar"), guia = page.getByRole("slider", { name: "Folhear as pastas" });
    await expect(ir).toHaveAttribute("href", "/dev/galeria/aula");
    await expect(guia).toHaveAttribute("aria-valuetext", "Direito Penal, 58% concluído");
    await page.waitForTimeout(1700);
    await guia.focus();
    await page.keyboard.press("ArrowRight");
    await expect(guia).toHaveAttribute("aria-valuetext", /^Processo Penal/);
    await expect(ir).toHaveAttribute("href", /\/trilhas\/.+000000000002$/);
    await page.getByRole("combobox", { name: "Ir para a pasta" }).selectOption({ label: "Sem pasta" });
    await expect(guia).toHaveAttribute("aria-valuetext", /^Sem pasta/);
  });

  test("abrir a pasta pela gaveta, ver as aulas e voltar com ela na frente", async ({ page }) => {
    await page.goto(G);
    await expect(page.getByTestId("card-pasta")).toHaveCount(5);
    await page.waitForTimeout(1700);
    await page.getByRole("combobox", { name: "Ir para a pasta" }).selectOption({ label: "Matemática" });
    await page.waitForTimeout(1300);
    await page.getByRole("button", { name: /^Abrir a pasta Matemática/ }).click();
    await expect(page.getByTestId("pasta-aberta")).toBeVisible();
    await expect(page).toHaveURL(/pasta=/);
    await expect(page.getByTestId("lista-aulas").getByRole("link")).toHaveCount(2);
    await page.getByRole("button", { name: "Todas as pastas" }).click();
    await expect(page.getByRole("slider", { name: "Folhear as pastas" })).toHaveAttribute("aria-valuetext", /^Matemática/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test("busca e situação filtram as aulas; o ritmo troca de semana", async ({ page }) => {
    await page.goto(G);
    const lista = page.getByTestId("todas-aulas").getByRole("link");
    await expect(lista).toHaveCount(7);
    await page.getByRole("radio", { name: "Concluídas" }).click();
    await expect(lista).toHaveCount(2);
    await page.getByRole("radio", { name: "Todas", exact: true }).click();
    await page.getByRole("searchbox").fill("inquérito");
    await expect(lista).toHaveCount(1);
    await page.getByRole("searchbox").fill("zzz");
    await expect(page.getByTestId("sem-resultados")).toBeVisible();
    await page.getByRole("radio", { name: /^Há 2 semanas/ }).click();
    await expect(page.getByRole("radio", { name: /^Há 2 semanas/ })).toHaveAttribute("aria-checked", "true");
  });

  test("organizar pelo menu, nova pasta acima do menu do app e falha que aparece na tela", async ({ page }) => {
    await page.goto(G);
    await page.waitForTimeout(1700);
    await page.getByRole("button", { name: "Ações da pasta Direito Penal" }).click();
    await page.getByRole("menuitem", { name: "Organizar aulas" }).click();
    await expect(page.getByRole("button", { name: /^Excluir estudo Teoria/ })).toBeVisible();
    await page.getByRole("button", { name: "Todas as pastas" }).click();
    await page.getByRole("button", { name: "Nova pasta" }).click();
    await page.getByLabel(/Nome da pasta/).fill("Direitos Humanos");
    await page.getByRole("button", { name: "Criar pasta" }).click();
    await expect(page.getByTestId("erro-pastas")).toBeVisible();
  });
});
