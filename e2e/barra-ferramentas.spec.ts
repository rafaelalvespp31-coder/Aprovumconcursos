import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => { await page.addInitScript(() => localStorage.setItem("na:dica-ferramentas:v1", "1")); await page.goto("/dev/galeria/aula/x"); await expect(page.getByTestId("st-dock")).toBeVisible(); await page.waitForTimeout(1800); });
test("tocar em uma ferramenta liga e desliga só ela", async ({ page }) => {
  const pdf = page.getByTestId("st-pdf"); await pdf.click(); await expect(pdf).toHaveAttribute("aria-expanded", "true"); await expect(page.locator(".at-cartao.is-on")).toHaveCount(1);
});
test("deslizar e soltar escolhe a ferramenta de baixo do dedo, não a primeira", async ({ page }) => {
  const a = (await page.getByTestId("st-pdf").boundingBox())!, b = (await page.getByTestId("st-lousas").boundingBox())!, y = a.y + a.height / 2;
  await page.mouse.move(a.x + a.width / 2, y); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, y, { steps: 6 }); await page.mouse.up();
  await expect(page.getByTestId("st-pdf")).toHaveAttribute("aria-expanded", "false"); await expect(page.getByTestId("st-lousas")).toHaveClass(/is-on/);
});
test("deslizar para fora da barra não escolhe nada", async ({ page }) => {
  const a = (await page.getByTestId("st-pdf").boundingBox())!; await page.mouse.move(a.x + a.width / 2, a.y + 30); await page.mouse.down(); await page.mouse.move(a.x + a.width / 2 + 40, a.y + 330, { steps: 6 }); await page.mouse.up(); await expect(page.locator(".at-cartao.is-on")).toHaveCount(0);
});
test("cabe na tela e os alvos são confortáveis, aberta e encolhida", async ({ page }) => {
  for (const y of [0, 1300]) { await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(900); const r = await page.locator(".at-cartao,.at-mentor-b").evaluateAll((l) => l.map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.right, b.width, b.height]; })); for (const [l, d, w, h] of r) { expect(l).toBeGreaterThanOrEqual(0); expect(d).toBeLessThanOrEqual(page.viewportSize()!.width); expect(Math.min(w!, h!)).toBeGreaterThanOrEqual(44); } }
});
