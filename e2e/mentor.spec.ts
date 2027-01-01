import { expect, test, type Page } from "@playwright/test";

/**
 * Mentor APROVUM: o Mentor flutuante (bolha/painel), página com prioridades e o assistente guiado
 * (galeria de desenvolvimento, dados fictícios calculados pelo motor real; nada é gravado).
 */
const G = "/dev/galeria";
/** No celular o botão central abre o leque; daqui se entra no painel do Mentor por "Meu plano". */
const abrirPainel = async (page: Page) => { await page.getByTestId("mentor-bolha").click(); await page.getByTestId("menu-leque").getByRole("button", { name: "Meu plano" }).click(); };

// O aviso de cookies cobre a bolha no primeiro acesso; aqui ele já foi lido.
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { localStorage.setItem("na:aviso-cookies:v1", "1"); localStorage.setItem("na:dica-ferramentas:v1", "1"); }); });

test.describe("Mentor flutuante (em todas as telas)", () => {
  test.skip(({ isMobile }) => !isMobile, "no computador o Mentor fica no menu do topo");
  test("bolha com o número de prioridades; abre, mostra motivo/progresso e minimiza", async ({ page }) => {
    await page.goto(`${G}/painel?mentor=ok`);
    const bolha = page.getByTestId("mentor-bolha");
    await expect(bolha).toBeVisible();
    await expect(bolha).toHaveAccessibleName(/3 prioridades/);
    await abrirPainel(page);
    const painel = page.getByTestId("mentor-painel");
    await expect(painel).toHaveAttribute("data-estado", "ok");
    await page.getByRole("tab", { name: /Prioridades/ }).click();
    await expect(painel.getByText("Por quê:").first()).toBeVisible();
    await expect(painel.getByRole("img", { name: /da aula/ }).first()).toBeVisible();
    await expect(painel.getByTestId("mentor-acao").first()).toHaveAttribute("href", `${G}/aula/l-ext`);
    await page.getByTestId("mentor-minimizar").click();
    await expect(painel).toBeHidden();
    await expect(bolha).toBeFocused();
    // Esc também minimiza.
    await abrirPainel(page);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("mentor-painel")).toBeHidden();
  });

  test("acompanha a navegação e lembra se estava aberto (na aba Voz)", async ({ page, isMobile }) => {
    await page.goto(`${G}/painel?mentor=ok`);
    await abrirPainel(page);
    await expect(page.getByRole("tab", { name: "Conversar" })).toHaveCount(0);
    await page.getByRole("tab", { name: "Voz" }).click();
    await expect(page.getByTestId("mentor-voz")).toBeVisible();
    // Navegação dentro do app: o Mentor continua aberto na mesma aba.
    // No celular o Mentor ocupa a tela inteira, então a troca de página é pelo endereço.
    if (isMobile) await page.goto(`${G}/questoes?mentor=ok`);
    else await page.getByRole("navigation", { name: "Principal", exact: true }).getByRole("link", { name: /Questões/ }).first().click();
    await expect(page).toHaveURL(/\/questoes/);
    await expect(page.getByTestId("mentor-painel")).toBeVisible();
    await expect(page.getByRole("tab", { name: "Voz" })).toHaveAttribute("aria-selected", "true");
    // Recarregar a página: continua aberto na mesma aba.
    await page.reload();
    await expect(page.getByTestId("mentor-painel")).toBeVisible();
    await expect(page.getByRole("tab", { name: "Voz" })).toHaveAttribute("aria-selected", "true");
  });

  test("encaixada no menu, a bolha não sai do lugar e um toque com leve deslize abre o leque", async ({ page }) => {
    await page.goto(`${G}/painel?mentor=ok`);
    const bolha = page.getByTestId("mentor-bolha"), a = (await bolha.boundingBox())!, x = a.x + a.width / 2, y = a.y + a.height / 2;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 12, y - 6, { steps: 4 }); await page.mouse.up();
    await expect(page.getByTestId("menu-inferior")).toHaveAttribute("data-radial", "");
    expect((await bolha.boundingBox())!.x).toBeCloseTo(a.x, 0);
  });

  test("dispensar tira a recomendação e avisa", async ({ page }) => {
    await page.goto(`${G}/painel?mentor=ok`);
    await abrirPainel(page);
    const painel = page.getByTestId("mentor-painel");
    await page.getByRole("tab", { name: /Prioridades/ }).click();
    await expect(painel.getByTestId("mentor-lista").locator("li")).toHaveCount(3);
    await painel.getByRole("button", { name: /^Dispensar/ }).first().click();
    await expect(painel.getByRole("status")).toContainText("dispensada");
    await expect(painel.getByTestId("mentor-lista").locator("li")).toHaveCount(2);
  });

  for (const [estado, texto] of [
    ["em_dia", "Você está em dia."],
    ["sem_dados", "Ainda não tenho dados seus suficientes"],
    ["sessao", "Sua sessão expirou."],
    ["erro", "Não foi possível carregar o Mentor agora."],
  ] as const) {
    test(`estado: ${estado}`, async ({ page }) => {
      await page.goto(`${G}/painel?mentor=${estado}`);
      await abrirPainel(page);
      if (estado === "em_dia" || estado === "sem_dados") await page.getByRole("tab", { name: /Prioridades/ }).click();
      await expect(page.getByTestId("mentor-painel").getByText(texto)).toBeVisible();
    });
  }

  test("o painel aberto cabe na tela e não cria rolagem lateral", async ({ page }) => {
    await page.goto(`${G}/trilhas?mentor=ok`);
    await abrirPainel(page);
    const box = (await page.getByTestId("mentor-painel").boundingBox())!;
    const vp = page.viewportSize()!;
    // 1 px de folga: a medida vem com arredondamento da densidade da tela.
    expect(box.x).toBeGreaterThanOrEqual(-1);
    expect(box.y).toBeGreaterThanOrEqual(-1);
    expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test("não aparece duplicado na página do Mentor", async ({ page }) => {
    await page.goto(`${G}/mentor`);
    await expect(page.getByTestId("mentor-pagina")).toBeVisible();
    await expect(page.getByTestId("mentor-bolha")).toHaveCount(0);
  });
});

test.describe("página do Mentor e assistente guiado", () => {
  test("lista prioridades com motivo e links internos", async ({ page }) => {
    await page.goto(`${G}/mentor`);
    const lista = page.getByTestId("mentor-lista");
    await expect(lista.locator("li")).toHaveCount(3);
    await expect(lista.getByText("Por quê:").first()).toBeVisible();
    for (const href of await lista.getByRole("link").evaluateAll((as) => as.map((a) => a.getAttribute("href")))) {
      expect(href).toMatch(/^\/dev\/galeria\/[a-z]/);
    }
  });

  test("perguntas rápidas respondem com os dados do aluno", async ({ page }) => {
    await page.goto(`${G}/mentor`);
    await page.getByRole("button", { name: "O que estudar hoje?" }).click();
    const r1 = page.getByTestId("mentor-resposta").last();
    await expect(r1).toHaveAttribute("data-intencao", "hoje");
    await expect(r1.getByRole("link").first()).toHaveAttribute("href", /^\/dev\/galeria\//);

    await page.getByRole("button", { name: "Revisões vencidas" }).click();
    const r2 = page.getByTestId("mentor-resposta").last();
    await expect(r2).toHaveAttribute("data-intencao", "revisoes");
    await expect(r2).toContainText("Roubo");
  });

  test("pergunta livre e pergunta fora do escopo", async ({ page }) => {
    await page.goto(`${G}/mentor`);
    const input = page.getByLabel("Sua pergunta para o Mentor");
    await input.fill("Em quais assuntos estou errando mais?");
    await page.getByRole("button", { name: "Enviar pergunta" }).click();
    await expect(page.getByTestId("mentor-resposta").last()).toHaveAttribute("data-intencao", "erros");
    await input.fill("qual a capital da França?");
    await input.press("Enter");
    await expect(page.getByTestId("mentor-resposta").last()).toHaveAttribute("data-intencao", "fallback");
    await page.getByRole("button", { name: "Limpar", exact: true }).click();
    await expect(page.getByTestId("mentor-resposta")).toHaveCount(0);
  });

  test("sem dados: o Mentor diz isso honestamente", async ({ page }) => {
    await page.goto(`${G}/mentor?dados=vazio`);
    await expect(page.getByText("Ainda não tenho dados seus suficientes")).toBeVisible();
    await page.getByRole("button", { name: "O que estudar hoje?" }).click();
    await expect(page.getByTestId("mentor-resposta").last()).not.toContainText("%");
  });
});
