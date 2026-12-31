import { expect, test, type Page } from "@playwright/test";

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
/** passa a caneta do começo de `a` ao fim de `b`, com o dedo no celular e com o mouse no computador; devolve quantas marcas havia antes de soltar */
const riscar = async (page: Page, toque: boolean, a: string, b: string) => {
  const p = await page.evaluate(([a, b]) => { const P = [...document.querySelectorAll(".ap-md p")].find((x) => (x.textContent ?? "").length > 60)!, at = (t: string) => { const w = document.createTreeWalker(P, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode as Text, i = n.data.indexOf(t); if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + t.length); return r.getBoundingClientRect(); } } throw new Error(t); }; const i = at(a), f = at(b); return [i.left + 3, i.top + i.height / 2, f.right - 3, f.top + f.height / 2]; }, [a, b]) as [number, number, number, number], [x0, y0, x1, y1] = p;
  const c = toque ? await page.context().newCDPSession(page) : null, t = (type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) => c!.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  if (c) await t("touchStart", x0, y0); else { await page.mouse.move(x0, y0); await page.mouse.down(); }
  for (let i = 1; i <= 10; i++) { const x = x0 + ((x1 - x0) * i) / 10, y = y0 + ((y1 - y0) * i) / 10; if (c) await t("touchMove", x, y); else await page.mouse.move(x, y); await page.waitForTimeout(25); }
  await expect(page.locator(".cn-folha .ej-tinta").first()).toBeAttached(); const antes = await page.locator(".st-nota").count(); if (c) await t("touchEnd"); else await page.mouse.up(); return antes;
};
const marcados = (page: Page) => page.evaluate(() => [...(CSS as unknown as { highlights: Map<string, Set<Range>> }).highlights.values()].flatMap((h) => [...h].map((r) => r.toString())));
test("caneta ligada: passar pinta, soltar marca exatamente o trecho, e ela continua ligada até ser guardada", async ({ page, isMobile }) => {
  await page.evaluate(() => localStorage.setItem("na:aviso-cookies:v1", "1")); await page.reload(); await page.getByTestId("comecar-aula").click(); await expect(page.locator(".ap-secao").first()).toBeVisible(); await page.waitForTimeout(700); await page.evaluate(() => { const p = [...document.querySelectorAll(".ap-md p")].find((x) => (x.textContent ?? "").length > 60)!; scrollTo({ top: p.getBoundingClientRect().top + scrollY - 320, behavior: "instant" }); }); await page.waitForTimeout(500);
  const caneta = page.getByTestId("st-postit"); await caneta.click(); await expect(caneta).toHaveClass(/is-on/); await expect(page.getByTestId("st-dica")).toBeVisible();
  expect(await riscar(page, isMobile, "nasceu", "conveniente")).toBe(0); await expect(page.locator(".at-badge")).toHaveText("1"); await expect.poll(() => marcados(page)).toEqual(["nasceu com defeito; outras vezes era válido, mas deixou de ser conveniente"]);
  await expect(caneta).toHaveClass(/is-on/); await riscar(page, isMobile, "banca", "banca"); await expect(page.locator(".at-badge")).toHaveText("2"); await expect.poll(() => marcados(page)).toContain("banca");
  if (isMobile) { const y = await page.evaluate(() => scrollY), c = await page.context().newCDPSession(page); await c.send("Input.synthesizeScrollGesture", { x: 200, y: 560, yDistance: -200, speed: 2400 }); expect(await page.evaluate(() => scrollY)).toBeGreaterThan(y + 80); await expect(page.locator(".at-badge")).toHaveText("2"); }
  await page.getByRole("button", { name: "Guardar caneta" }).click(); await expect(caneta).not.toHaveClass(/is-on/); await expect(page.locator("html[data-caneta]")).toHaveCount(0); await expect(page.locator(".cn-folha, .cn-pena")).toHaveCount(0);
});
