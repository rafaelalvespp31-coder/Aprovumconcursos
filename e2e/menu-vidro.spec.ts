import { expect, test, type Page } from "@playwright/test";

/** Menu inferior em vidro: gaveta que nasce da barra, gota de novidades que vira card e a lente central (galeria, dados fictícios). */
const G = "/dev/galeria";
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { localStorage.setItem("na:aviso-cookies:v1", "1"); localStorage.setItem("na:dica-ferramentas:v1", "1"); sessionStorage.setItem("aprovum_mentor_aviso", "1"); }); await page.setViewportSize({ width: 390, height: 800 }); });
const semSobra = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test("puxar a barra para cima abre o menu, puxar para baixo fecha, e os atalhos navegam", async ({ page }) => {
  await page.goto(`${G}/questoes`); const bar = page.getByTestId("menu-inferior"), mais = bar.getByRole("button", { name: "Mais opções" }), folha = page.getByRole("dialog", { name: "Mais opções" });
  await expect(mais).toHaveAttribute("aria-expanded", "false"); const b = (await bar.boundingBox())!, x = b.x + 60, y = b.y + b.height - 30;
  await page.waitForTimeout(600); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y - 190, { steps: 10 }); await page.mouse.up();
  await expect(mais).toHaveAttribute("aria-expanded", "true"); await expect(folha).toBeVisible(); await expect(folha.getByRole("link")).toHaveCount(5); await semSobra(page);
  // nenhum nome sai do próprio vidro
  await page.setViewportSize({ width: 360, height: 740 }); expect(await folha.getByRole("link").evaluateAll((as) => as.filter((a) => a.scrollWidth > a.clientWidth).length)).toBe(0);
  await page.keyboard.press("Escape"); await expect(mais).toHaveAttribute("aria-expanded", "false"); await expect(folha).toBeHidden();
  await mais.click(); await folha.getByRole("link", { name: "Desempenho" }).click(); await expect(page).toHaveURL(new RegExp(`${G}/desempenho`), { timeout: 30_000 });
});

test("a gota de novidades vira um card com os avisos reais; dispensar diminui e o Mentor abre", async ({ page }) => {
  await page.goto(`${G}/questoes`); const gota = page.getByTestId("mentor-gota"), card = page.getByTestId("cartao-avisos");
  await expect(gota).toBeVisible(); await gota.click(); await expect(card).toHaveAttribute("data-on", ""); await expect(card.getByRole("heading", { name: /novidade/ })).toBeVisible();
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--card-c"))).toBe("1.000"); await semSobra(page);
  await page.keyboard.press("Escape"); await expect(card).not.toHaveAttribute("data-on", ""); await expect(gota).toBeVisible();
  await gota.click(); await card.getByRole("button", { name: /Abrir o Mentor/ }).click(); await expect(page.getByTestId("mentor-painel")).toBeVisible();
});

test("com movimento reduzido ou sem WebGL o menu continua inteiro", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = (() => null) as never; });
  await page.goto(`${G}/questoes`); const bar = page.getByTestId("menu-inferior"); await expect(bar).not.toHaveAttribute("data-vidro4d", ""); await expect(bar.locator(".ma-gota")).toBeVisible();
  await bar.getByRole("button", { name: "Mais opções" }).click(); await expect(page.getByRole("dialog", { name: "Mais opções" })).toBeVisible(); await page.screenshot({ path: "/tmp/semgl.png" });
});

test("o botão central suga a barra e abre o leque do Mentor; tocar fora fecha", async ({ page }) => {
  await page.goto(`${G}/questoes`); const leque = page.getByTestId("menu-leque"), bar = page.getByTestId("menu-inferior");
  await page.getByTestId("mentor-bolha").click(); await expect(bar).toHaveAttribute("data-radial", ""); await expect(leque.locator(".ma-op")).toHaveText(["Meu plano", "Voz", "Chat", "Prioridades", "Equipe"]);
  await expect(bar.getByRole("link", { name: "Início" })).toBeHidden(); await expect(leque.getByRole("button", { name: "Voz" })).toBeVisible(); await semSobra(page);
  // tudo dentro da tela, com alvo de toque confortável
  await page.waitForTimeout(700); for (const b of await leque.locator(".ma-op").evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: innerWidth - r.right, b: innerHeight - r.bottom, w: r.width }; }))) { expect(Math.min(b.l, b.r, b.b)).toBeGreaterThanOrEqual(0); expect(b.w).toBeGreaterThanOrEqual(48); }
  await page.mouse.click(195, 120); await expect(bar).not.toHaveAttribute("data-radial", ""); await expect(bar.getByRole("link", { name: "Início" })).toBeVisible();
});

test("no leque, deslizar o dedo até a opção e soltar abre essa área; Chat leva à conversa", async ({ page }) => {
  await page.goto(`${G}/questoes`); const leque = page.getByTestId("menu-leque"), meio = async (n: string) => { const r = (await leque.locator(".ma-op", { hasText: n }).boundingBox())!; return [r.x + r.width / 2, r.y + r.height / 2] as const; };
  await page.getByTestId("mentor-bolha").click(); await page.waitForTimeout(900);
  const de = await meio("Equipe"), ate = await meio("Prioridades"); await page.mouse.move(...de); await page.mouse.down(); await page.mouse.move(...ate, { steps: 10 }); await expect(leque.getByText("O que mais importa agora")).toBeVisible(); await page.mouse.up();
  await expect(page.getByTestId("mentor-painel")).toHaveAttribute("data-aba", "prioridades"); await page.keyboard.press("Escape"); await expect(page.getByTestId("mentor-painel")).toBeHidden();
  await page.getByTestId("mentor-bolha").click(); await leque.getByRole("link", { name: "Chat" }).click(); await expect(page).toHaveURL(new RegExp(`${G}/mentor`), { timeout: 30_000 });
});
