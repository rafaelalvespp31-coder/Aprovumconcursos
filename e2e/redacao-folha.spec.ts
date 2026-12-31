import { expect, test, type Page } from "@playwright/test";

const U = "/dev/galeria/redacao-escrever";
const TEXTO = "A segurança pública é dever do Estado e responsabilidade de todos. ".repeat(8).trim() + "\nPortanto, cabe ao poder público agir.";
const abrir = async (page: Page, q = "") => { await page.goto(U + q); await expect(page.getByTestId("redacao-texto")).toBeAttached({ timeout: 30000 }); await page.keyboard.press("Shift"); await expect(page.getByTestId("redacao-barra")).toBeVisible({ timeout: 20000 }); };
test.beforeEach(async ({ page }) => { await page.addInitScript(() => localStorage.setItem("na:aviso-cookies:v1", "1")); });

test("a abertura termina na folha de verdade, de frente e pronta para escrever; a segunda é curta", async ({ page }) => {
  await abrir(page); const f = page.locator(".fr-folha"); expect(await f.evaluate((e) => [(e as HTMLElement).style.transform, (e as HTMLElement).style.clipPath])).toEqual(["", ""]); await expect(page.locator("html[data-abrindo]")).toHaveCount(0);
  await page.getByTestId("redacao-texto").fill("Oi"); await expect(page.getByTestId("redacao-contagem")).toContainText("1 palavra"); await page.reload(); await expect(page.getByTestId("redacao-barra")).toBeVisible({ timeout: 15000 });
});
test("aparelho travado: a trava de segurança encerra a abertura e a folha fica reta", async ({ page }) => {
  await page.addInitScript(() => { const s = window.setTimeout.bind(window); window.setTimeout = ((f: TimerHandler, ms?: number, ...a: unknown[]) => s(f, ms === 9000 ? 700 : ms, ...a)) as typeof window.setTimeout; });
  await page.goto(U); await expect(page.getByTestId("redacao-barra")).toBeVisible({ timeout: 20000 }); await page.waitForTimeout(1200); expect(await page.locator(".fr-folha").evaluate((e) => [(e as HTMLElement).style.transform, (e as HTMLElement).style.clipPath])).toEqual(["", ""]); await expect(page.locator("html[data-abrindo]")).toHaveCount(0);
});
test("escrever, linha atual, 30 linhas, contagem, desfazer, salvar e reencontrar o texto depois de recarregar", async ({ page }) => {
  await abrir(page); const t = page.getByTestId("redacao-texto"); await t.click(); await t.fill(TEXTO); await expect(page.locator(".fr-pauta li")).toHaveCount(30); await expect(page.locator(".fr-pauta li").first()).toHaveText("01");
  // a última linha visual do texto é a linha marcada
  const l = await t.evaluate((e: HTMLTextAreaElement) => { const h = e.style.height; e.style.height = "0px"; const n = Math.round(e.scrollHeight / 34); e.style.height = h; return n; }); await expect(page.locator(".fr-pauta li[data-aqui]")).toHaveText(String(l).padStart(2, "0"));
  await expect(page.getByTestId("redacao-contagem")).toContainText(`${TEXTO.split(/\s+/).length} palavras`); await expect(page.getByTestId("redacao-salvar")).toHaveText("Salvo", { timeout: 8000 });
  await t.press("End"); await t.pressSequentially(" Fim"); await page.getByRole("button", { name: "Desfazer" }).click(); await expect(t).toHaveValue(TEXTO); await page.getByRole("button", { name: "Refazer" }).click(); await expect(t).toHaveValue(`${TEXTO} Fim`); await page.getByTestId("redacao-salvar").click(); await expect(page.getByTestId("redacao-salvar")).toHaveText("Salvo");
  await page.goto(U); await expect(page.getByTestId("redacao-texto")).toHaveValue(`${TEXTO} Fim`, { timeout: 20000 });
});
test("o cursor nunca fica atrás da barra e a página não anda de lado", async ({ page }) => {
  await abrir(page); const t = page.getByTestId("redacao-texto"); await t.click(); await t.fill("linha\n".repeat(45)); await page.waitForTimeout(400); expect(await page.locator(".fr-pauta li").count()).toBeGreaterThan(44);
  const [m, b] = await page.evaluate(() => [document.querySelector(".fr-pauta li[data-aqui]")!.getBoundingClientRect().bottom, document.querySelector(".fd")!.getBoundingClientRect().top]); expect(m).toBeLessThanOrEqual(b!); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
test("anexar usa o seletor nativo, mostra o arquivo e remover devolve o texto do aluno", async ({ page }) => {
  await abrir(page); const t = page.getByTestId("redacao-texto"); await t.fill("Meu texto de antes."); const [fc] = await Promise.all([page.waitForEvent("filechooser"), page.getByTestId("redacao-anexar").click()]); await fc.setFiles({ name: "redacao.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
  const p = page.getByTestId("redacao-painel-anexo"); await expect(p).toContainText("redacao.pdf"); await expect(p).toContainText("O texto já está na folha"); await expect(t).toHaveValue("Texto lido do arquivo de exemplo."); await p.getByRole("button", { name: /Remover/ }).click(); await expect(t).toHaveValue("Meu texto de antes."); await expect(p).toBeHidden();
});
test("proposta e critérios ficam no painel; limite de linhas marca o excesso; Esc devolve o foco", async ({ page }) => {
  await abrir(page); await page.getByTestId("redacao-abrir-proposta").click(); const p = page.getByTestId("redacao-painel-proposta"); await p.getByTestId("redacao-tema").fill("Segurança nas fronteiras"); await p.getByTestId("redacao-limite").fill("20"); await page.keyboard.press("Escape"); await expect(p).toBeHidden(); await expect(page.getByTestId("redacao-quadro")).toContainText("Segurança nas fronteiras"); await expect(page.getByTestId("redacao-quadro")).toContainText("20 linhas"); await expect(page.locator(".fr-pauta li[data-fora]")).toHaveCount(10);
});
test("enviar valida o mínimo e manda exatamente o texto da folha", async ({ page }) => {
  await abrir(page); await page.getByTestId("redacao-enviar").click(); await expect(page.locator(".fd-aviso")).toContainText("60 palavras"); await page.getByTestId("redacao-texto").fill(TEXTO); const w = await page.evaluate(() => innerWidth); await page.getByTestId("redacao-enviar").click(); await page.waitForTimeout(800); expect(await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth])).toEqual([w, w]); await expect.poll(() => page.evaluate(() => (JSON.parse(sessionStorage.getItem("galeria-redacao-enviado") ?? "{}") as { body?: string }).body)).toBe(TEXTO);
});
test("acompanhamento mostra a etapa real; o resultado mostra a nota real", async ({ page }) => {
  await page.goto(`${U}?etapa=3`); await expect(page.getByTestId("redacao-processando")).toContainText("Etapa 3 de 6"); await expect(page.locator(".ac-etapas li[data-e=feita]")).toHaveCount(2);
  await page.goto("/dev/galeria/redacao"); const n = page.getByTestId("redacao-nota"); await expect(n).toHaveAttribute("aria-label", "Nota 640 de 1000"); await page.waitForTimeout(3500);
  const vistos = await n.evaluate((e) => [...e.querySelectorAll(".nt-d")].map((d) => { const r = d.getBoundingClientRect(), m = r.top + r.height / 2; return [...d.querySelectorAll("i")].find((i) => { const q = i.getBoundingClientRect(); return q.top <= m && q.bottom > m; })?.textContent; }).join("")); expect(vistos).toBe("640");
});
