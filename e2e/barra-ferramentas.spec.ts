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
  for (const y of [0, 1300]) { await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(900); const r = await page.locator(".at-cartao,.at-mentor-b,.es-anel-v button").evaluateAll((l) => l.filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.right, b.width, b.height]; })); for (const [l, d, w, h] of r) { expect(l).toBeGreaterThanOrEqual(0); expect(d).toBeLessThanOrEqual(page.viewportSize()!.width); expect(Math.min(w!, h!)).toBeGreaterThanOrEqual(44); } }
});
const selecionar = () => { const p = [...document.querySelectorAll(".ap-md p")].find((x) => (x.textContent ?? "").length > 60)!; scrollTo({ top: p.getBoundingClientRect().top + scrollY - 320, behavior: "instant" }); const n = document.createTreeWalker(p, NodeFilter.SHOW_TEXT).nextNode()!, r = document.createRange(); r.setStart(n, 0); r.setEnd(n, 30); const s = getSelection()!; s.removeAllRanges(); s.addRange(r); };
test("com um trecho selecionado, o marca-texto cria o post-it e volta para a barra", async ({ page }) => {
  await page.evaluate(() => { localStorage.setItem("na:aviso-cookies:v1", "1"); localStorage.setItem("aprovum-nivel", "cinematico"); }); await page.reload(); await page.getByTestId("comecar-aula").click(); await expect(page.locator(".ap-secao").first()).toBeVisible(); await page.waitForTimeout(700);
  await page.evaluate(selecionar); await expect(page.getByTestId("st-dock")).toHaveAttribute("data-trecho", ""); await page.getByTestId("st-postit").click(); await expect(page.locator(".ej-palco")).toBeAttached(); await expect(page.locator(".at-badge")).toHaveText("1"); await expect(page.locator(".st-nota")).toBeVisible();
  await expect(page.locator(".ej-palco")).toHaveCount(0, { timeout: 15_000 }); await expect(page.locator('[data-obj="marcar"]')).toBeVisible(); await expect(page.locator("html[data-marcando]")).toHaveCount(0);
});
test("a lupa percorre o trecho e a explicação aparece; no nível leve não há voo", async ({ page }) => {
  await page.evaluate(() => { localStorage.setItem("na:aviso-cookies:v1", "1"); localStorage.setItem("aprovum-nivel", "performance"); }); await page.reload(); await page.getByTestId("comecar-aula").click(); await expect(page.locator(".ap-secao").first()).toBeVisible(); await page.evaluate(selecionar); await page.waitForTimeout(300); await page.getByTestId("st-explicar").click(); await expect(page.getByTestId("explicar-resposta")).toBeVisible(); await expect(page.locator(".ej-palco")).toHaveCount(0);
});
