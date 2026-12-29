import { expect, test, type Page } from "@playwright/test";

const abrir = async (page: Page, q = "") => { await page.goto(`/dev/galeria/hero${q}`); await page.waitForTimeout(900); await page.getByTestId("inicio-esfera").click(); const d = page.getByTestId("mentor-experiencia"); await expect(d.getByRole("heading", { name: "Olá! Sou seu Mentor Aprovum." })).toBeVisible(); await page.waitForTimeout(1300); return d; };

test("tocar na esfera abre a experiência; as linhas mostram os dados do aluno", async ({ page }) => {
  const d = await abrir(page);
  await expect(d).toBeFocused();
  for (const [nome, linha] of [["Conversar com meu mentor", "Por texto ou por voz"], ["Analisar meu desempenho", "Roubo pede reforço: 41,7%"], ["Organizar meus estudos", "Falta escolher o concurso"], ["Descobrir meu próximo passo", ""]] as const) await expect(d.getByRole("button", { name: new RegExp(nome) })).toContainText(linha);
  await expect(page.locator("canvas.esfera-viva, .mx-figura").first()).toBeAttached();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
test("a ação vira a pergunta e a resposta traz links reais", async ({ page }) => {
  const d = await abrir(page); await d.getByRole("button", { name: /Analisar meu desempenho/ }).click();
  const r = d.getByTestId("mx-resposta"); await expect(r).toHaveAttribute("data-intencao", "melhorar"); await expect(r).toContainText("41,7% de acerto em 12 respostas"); await expect(r.getByRole("link", { name: /Ver o desempenho completo/ })).toHaveAttribute("href", "/dev/galeria/desempenho");
  await d.getByLabel("Sua pergunta para o Mentor").fill("quais revisões estão vencidas?"); await page.keyboard.press("Enter"); await expect(d.getByTestId("mx-resposta").last()).toHaveAttribute("data-intencao", "revisoes");
  await d.getByLabel("Sua pergunta para o Mentor").fill("qual a pena do latrocínio?"); await page.keyboard.press("Enter"); await expect(d.getByTestId("mx-resposta").last().getByRole("button", { name: /Perguntar por voz/ })).toBeVisible();
  await d.getByRole("button", { name: "Voltar ao começo" }).click(); await expect(d.getByRole("button", { name: /Conversar com meu mentor/ })).toBeVisible();
});
test("fecha com Esc no meio da abertura, devolve o foco e a rolagem, e abre de novo", async ({ page }) => {
  test.slow(); // a placa de vídeo do teste é simulada: a esfera desenha a dois quadros por segundo
  await page.goto("/dev/galeria/hero"); await page.waitForTimeout(900); const b = page.getByTestId("inicio-esfera"), inertes = () => page.evaluate(() => document.querySelectorAll("[inert]").length), antes = await inertes();
  for (const espera of [150, 500, 1500]) { await b.click(); await expect(page.getByTestId("mentor-experiencia")).toBeAttached(); await page.waitForTimeout(espera); await page.keyboard.press("Escape"); await expect(page.getByTestId("mentor-experiencia")).toHaveCount(0, { timeout: 25_000 }); await expect(b).toBeFocused(); }
  expect(await inertes()).toBe(antes); expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("");
  await page.evaluate(() => window.scrollTo(0, 400)); await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
});
test("o Tab não sai da experiência", async ({ page }) => {
  await abrir(page); for (let i = 0; i < 12; i++) { await page.keyboard.press("Tab"); expect(await page.evaluate(() => !!document.activeElement?.closest(".mx"))).toBe(true); }
});
test("sessão expirada e falha de leitura dizem o que fazer", async ({ page }) => {
  let d = await abrir(page, "?mentor=sessao"); await expect(d.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", /\/entrar\?next=/);
  d = await abrir(page, "?mentor=erro"); await expect(d.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
});
test("sem voz disponível, explica e deixa o texto", async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: () => Promise.resolve(new MediaStream()), addEventListener() {}, removeEventListener() {} } }); });
  await page.route("**/api/mentor/voz**", (r) => (r.request().method() === "POST" ? r.fulfill({ status: 403, json: { error: "O Mentor por voz faz parte dos planos pagos.", code: "plan_limit" } }) : r.fulfill({ json: { status: { available: false, reason: "plano", limit: 180, left: 0 } } })));
  await page.goto("/dev/galeria/hero"); await page.getByRole("button", { name: "Falar com o Mentor IA" }).click(); const d = page.getByTestId("mentor-experiencia");
  await expect(d.getByText("O Mentor por voz faz parte dos planos pagos.")).toBeVisible(); await expect(d.getByRole("link", { name: "Ver planos" })).toHaveAttribute("href", "/plano"); await expect(d.getByLabel("Sua pergunta para o Mentor")).toBeEditable();
});
test.describe("menos movimento", () => { test.use({ contextOptions: { reducedMotion: "reduce" } }); test("abre e responde sem animação", async ({ page }) => { const d = await abrir(page); await expect(page.locator(".mx-figura")).toBeAttached(); await d.getByRole("button", { name: /próximo passo/ }).click(); await expect(d.getByTestId("mx-resposta")).toBeVisible(); }); });
test("sem WebGL, a imagem da esfera assume", async ({ page }) => {
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: unknown[]) { return t.startsWith("webgl") ? null : (g as (...x: unknown[]) => unknown).call(this, t, ...a); } as typeof g; });
  await abrir(page); await expect(page.locator(".mx-figura img")).toBeVisible();
});
