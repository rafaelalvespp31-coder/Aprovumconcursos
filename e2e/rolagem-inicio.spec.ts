import { expect, test } from "@playwright/test";

/** A página inicial travava no celular: um `overflow-x: hidden` criava uma segunda área de rolagem e o dedo ficava preso nela. */
test("página inicial rola no primeiro toque, em qualquer ponto (inclusive sobre a esfera)", async ({ page, isMobile }) => {
  test.skip(!isMobile, "gesto de toque");
  await page.goto("/dev/galeria/hero");
  await expect(page.getByRole("button", { name: "Falar com o Mentor IA" }).first()).toBeAttached();
  await page.addStyleTag({ content: '[class*="bottom-3"]{display:none!important}' });
  const cdp = await page.context().newCDPSession(page);
  for (const [x, y] of [[195, 420], [195, 560], [60, 300]] as const) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let i = 1; i <= 14; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - (240 * i) / 14 }] }); await page.waitForTimeout(16); }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(150);
  }
});

test("página inicial: a aula em andamento primeiro, depois os destinos, com links reais", async ({ page }) => {
  await page.goto("/dev/galeria/hero");
  await expect(page.getByRole("heading", { level: 2 })).toContainText("Rafael");
  await expect(page.getByRole("link", { name: "Continuar: Tipicidade e resultado" })).toHaveAttribute("href", "/dev/galeria/aula");
  for (const [nome, href] of [["Concursos", "/concursos"], ["Matérias", "/materias"], ["Meu Estudo", "/trilhas"], ["Desempenho", "/desempenho"], ["Plano de estudos", "/meu-plano-de-estudo"], ["Relatórios", "/meu-plano-de-estudo/desempenho"]] as const)
    await expect(page.locator("#acessos").getByRole("link", { name: nome, exact: true })).toHaveAttribute("href", href);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.goto("/dev/galeria/hero?vazio=1");
  await expect(page.getByTestId("inicio-agora")).toHaveAttribute("href", "/nova-trilha");
});

const irAosCards = async (page: import("@playwright/test").Page) => { await page.goto("/dev/galeria/hero"); await expect(async () => page.locator(".pv").scrollIntoViewIfNeeded({ timeout: 2000 })).toPass(); };
const arrastar = async (page: import("@playwright/test").Page, sel: string, k: number) => { const b = (await page.locator(sel).boundingBox())!, y = b.y + b.height * 0.42, x = b.x + b.width * (k < 0 ? 0.8 : 0.2); await page.mouse.move(x, y); await page.mouse.down(); for (let i = 1; i <= 6; i++) await page.mouse.move(x + (b.width * k * i) / 6, y); await page.mouse.up(); };

test("Concursos é uma prova: marcar a bolha corrige com o artigo, e arrastar puxa a próxima folha sem abrir a página", async ({ page }) => {
  await irAosCards(page); const c = page.locator(".pv"), folha = c.locator(".pv-folha[data-topo]"), url = page.url(), b = (await c.boundingBox())!; expect(b.height / b.width).toBeGreaterThan(1.7); await expect(folha.locator("header")).toHaveText("Polícia Militar");
  for (const x of await c.locator(".pv-folha[data-topo] .pv-item").all()) expect(await x.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1);
  await folha.getByRole("button", { name: "Certo" }).click(); await expect(folha.locator(".pv-gab")).toContainText("Acertou. É o que diz o", { timeout: 15_000 }); await expect(folha.getByRole("button", { name: "Certo" })).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(1600); await arrastar(page, ".pv", -0.5); await expect(folha.locator("header")).toHaveText("Polícia Civil", { timeout: 15_000 }); expect(page.url()).toBe(url);
  await expect(c.getByRole("link", { name: "Ver editais: Polícia Civil" })).toHaveAttribute("href", "/concursos/lista?carreira=pc");
  await folha.getByRole("button", { name: "Certo" }).click(); await expect(folha.locator(".pv-gab")).toContainText("O item está errado.", { timeout: 15_000 });
});

test("Matérias é um código: a página vira com o dedo, a fita pula direto e o atalho acompanha", async ({ page }) => {
  await irAosCards(page); const c = page.locator(".cg"), pag = c.locator(".cg-pag[data-topo] h4"), url = page.url(); await expect(pag).toHaveText("Direito Penal"); await arrastar(page, ".cg", -0.5); await expect(pag).toHaveText("Processual Penal", { timeout: 15_000 }); expect(page.url()).toBe(url);
  await page.waitForTimeout(700); await c.getByRole("button", { name: "Informática" }).click(); await expect(pag).toHaveText("Informática", { timeout: 15_000 }); await expect(c.getByRole("link", { name: "Estudar Informática" })).toHaveAttribute("href", "/materias?busca=Inform%C3%A1tica");
  for (const i of [0, 1, 2, 3, 4, 5, 7]) { await c.locator(".cg-fitas button").nth(i).click(); await page.waitForTimeout(1300); expect(await c.locator(".cg-pag[data-topo] .cg-texto").evaluate((e) => e.scrollHeight - e.clientHeight), String(i)).toBeLessThanOrEqual(1); }
});
