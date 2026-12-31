import { expect, test } from "@playwright/test";

/** A página inicial travava no celular: um `overflow-x: hidden` criava uma segunda área de rolagem e o dedo ficava preso nela. */
// a placa de vídeo do teste é simulada: com a esfera viva a página inteira anda a dois quadros por segundo. Aqui o assunto é a rolagem
test.beforeEach(async ({ page }) => { await page.addInitScript(() => sessionStorage.setItem("aprovum-esfera-foto", "1")); });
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
