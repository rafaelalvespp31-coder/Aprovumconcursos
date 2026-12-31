import { expect, test, type Page } from "@playwright/test";

/** A placa de vídeo do teste é simulada e lenta: a maior parte roda com a esfera parada (a imagem dela); a viva tem o teste dela. */
const leve = (page: Page) => page.addInitScript(() => { localStorage.setItem("aprovum-leve-2", String(Date.now() + 9e8)); sessionStorage.setItem("aprovum-esfera-foto", "1"); });
const abrir = async (page: Page, q = "") => { await leve(page); await page.goto(`/dev/galeria/hero${q}`); await page.waitForTimeout(900); await page.getByTestId("inicio-esfera").click(); const d = page.getByTestId("mentor-experiencia"); await expect(d.getByRole("button", { name: "Dicas do Mentor" })).toBeVisible(); await page.waitForTimeout(1500); return d; };
const OITO = [["conversar", "Conversar com o Mentor", ""], ["plano", "Meu plano de estudos", "/meu-plano-de-estudo"], ["questoes", "Questões recomendadas", "/questoes"], ["revisao", "Revisão inteligente", "/revisoes"], ["desempenho", "Meu desempenho", "/desempenho"], ["planejamento", "Planejamento", "/meu-plano-de-estudo/cronograma"], ["objetivos", "Meus objetivos", "/desempenho"], ["dicas", "Dicas do Mentor", "/trilhas"]] as const;

test("a esfera solta uma roda com oito portas em volta dela, inteiros na tela e sem se cobrir", async ({ page }) => {
  const d = await abrir(page), v = page.viewportSize()!; await expect(d.locator(".mr-no")).toHaveCount(8);
  const q = await d.locator(".mr-no").evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom] as [number, number, number, number]; }));
  q.forEach(([l, t, r, b], i) => { expect(l).toBeGreaterThanOrEqual(0); expect(t).toBeGreaterThanOrEqual(0); expect(r).toBeLessThanOrEqual(v.width); expect(b).toBeLessThanOrEqual(v.height); q.slice(i + 1).forEach((o) => expect(r <= o[0] + 1 || o[2] <= l + 1 || b <= o[1] + 1 || o[3] <= t + 1).toBe(true)); });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
test("cada botão abre o recurso com dados reais, leva à tela do app e volta ao menu", async ({ page }) => {
  test.slow(); const erros: string[] = []; page.on("pageerror", (e) => erros.push(e.message)); const d = await abrir(page, "?mentor=completo");
  for (const [id, nome, href] of OITO.slice(1)) {
    await d.getByRole("button", { name: nome }).click(); const r = d.getByTestId("mx-recurso"); await expect(r).toHaveAttribute("data-recurso", id); await expect(r.locator(".mx-abrir")).toHaveAttribute("href", `/dev/galeria${href}`);
    if (id === "desempenho") await expect(r).toContainText("questões respondidas"); if (id === "plano") await expect(r).toContainText("Polícia Civil de Minas Gerais");
    await d.locator("[data-voltar]").click(); await expect(d.getByRole("button", { name: "Dicas do Mentor" })).toBeVisible(); await page.waitForTimeout(1500);
  }
  expect(erros).toEqual([]);
});
test("sem dados, os recursos dizem o que falta e não mostram número", async ({ page }) => {
  const d = await abrir(page, "?mentor=sem_dados"); await d.getByRole("button", { name: "Meu desempenho" }).click(); await expect(d.getByTestId("mx-recurso")).toContainText("Ainda não há respostas suas"); await expect(d.locator(".mx-fatos")).toHaveCount(0);
});
test("a conversa responde com os dados do aluno; Esc volta ao menu e, no menu, fecha", async ({ page }) => {
  const d = await abrir(page); await d.getByRole("button", { name: "Conversar com o Mentor" }).click(); const c = d.getByLabel("Sua pergunta para o Mentor");
  await c.fill("onde meu desempenho precisa melhorar?"); await page.keyboard.press("Enter"); const r = d.getByTestId("mx-resposta"); await expect(r).toHaveAttribute("data-intencao", "melhorar"); await expect(r).toContainText("41,7% de acerto em 12 respostas"); await expect(r.getByRole("link", { name: /Ver o desempenho completo/ })).toHaveAttribute("href", "/dev/galeria/desempenho");
  await c.fill("quais revisões estão vencidas?"); await page.keyboard.press("Enter"); await expect(d.getByTestId("mx-resposta").last()).toHaveAttribute("data-intencao", "revisoes");
  await c.fill("qual a pena do latrocínio?"); await page.keyboard.press("Enter"); await expect(d.getByTestId("mx-resposta").last().getByRole("button", { name: /Perguntar por voz/ })).toBeVisible();
  await page.keyboard.press("Escape"); await expect(d.getByTestId("menu-radial")).toBeVisible(); await page.keyboard.press("Escape"); await expect(d).toHaveCount(0); await expect(page.getByTestId("inicio-esfera")).toBeFocused();
});
test("tocar fora fecha o menu; tocar na esfera também", async ({ page }) => {
  let d = await abrir(page); await page.mouse.click(12, page.viewportSize()!.height - 8); await expect(d).toHaveCount(0);
  await page.getByTestId("inicio-esfera").click(); d = page.getByTestId("mentor-experiencia"); await expect(d.getByRole("button", { name: "Dicas do Mentor" })).toBeVisible(); await page.waitForTimeout(1500); await d.getByRole("button", { name: "Fechar o menu" }).click(); await expect(d).toHaveCount(0);
});
test("girar o dedo em volta da esfera escolhe a porta de baixo dele; soltar no meio não escolhe", async ({ page }) => {
  const d = await abrir(page), c = (await d.locator(".mr-roda").boundingBox())!, x = c.x + c.width / 2, y = c.y + c.height / 2, r = c.width * 0.37, em = (g: number) => [x + r * Math.sin((g * Math.PI) / 180), y - r * Math.cos((g * Math.PI) / 180)] as const;
  await page.mouse.move(...em(0)); await page.mouse.down(); for (let g = 15; g <= 90; g += 15) await page.mouse.move(...em(g)); await page.mouse.move(x, y, { steps: 4 }); await page.mouse.up(); await expect(d.getByTestId("menu-radial")).toBeVisible(); await page.waitForTimeout(700); await expect(d.getByTestId("mx-recurso")).toHaveCount(0);
  await page.mouse.move(...em(0)); await page.mouse.down(); for (let g = 15; g <= 180; g += 15) await page.mouse.move(...em(g)); await page.mouse.up(); await expect(d.getByTestId("mx-recurso")).toHaveAttribute("data-recurso", "desempenho");
});
test("as setas andam em volta da esfera", async ({ page }) => {
  const d = await abrir(page); await d.getByRole("button", { name: "Conversar com o Mentor" }).focus(); await page.keyboard.press("ArrowRight"); await expect(d.getByRole("button", { name: "Meu plano de estudos" })).toBeFocused(); await page.keyboard.press("ArrowLeft"); await page.keyboard.press("ArrowLeft"); await expect(d.getByRole("button", { name: "Dicas do Mentor" })).toBeFocused(); await page.keyboard.press("Enter"); await expect(d.getByTestId("mx-recurso")).toHaveAttribute("data-recurso", "dicas");
});
test("a esfera viva e o chão dela vão da página ao menu e voltam, sem erro", async ({ page }) => {
  test.slow(); const erros: string[] = []; page.on("pageerror", (e) => erros.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && /shader|webgl|GLSL|uniform/i.test(m.text())) erros.push(m.text()); });
  await page.addInitScript(() => { Object.defineProperty(navigator, "hardwareConcurrency", { value: 8 }); localStorage.setItem("aprovum-leve-2", "0"); }); await page.goto("/dev/galeria/hero"); await page.evaluate(() => document.documentElement.removeAttribute("data-leve")); await expect(page.locator(".hx-viva canvas.esfera-viva")).toBeAttached({ timeout: 20_000 });
  await page.getByTestId("inicio-esfera").click(); const d = page.getByTestId("mentor-experiencia"); await expect(d.locator("canvas.esfera-viva")).toBeAttached(); await expect(d.getByRole("button", { name: "Dicas do Mentor" })).toBeVisible({ timeout: 40_000 });
  await page.keyboard.press("Escape"); await expect(d).toHaveCount(0, { timeout: 40_000 }); await expect(page.locator(".hx-viva canvas.esfera-viva")).toBeAttached(); expect(erros).toEqual([]);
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
  let d = await abrir(page, "?mentor=sessao"); await d.getByRole("button", { name: "Meu plano de estudos" }).click(); await expect(d.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", /\/entrar\?next=/);
  d = await abrir(page, "?mentor=erro"); await d.getByRole("button", { name: "Revisão inteligente" }).click(); await expect(d.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
});
test("sem voz disponível, explica e deixa o texto", async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: () => Promise.resolve(new MediaStream()), addEventListener() {}, removeEventListener() {} } }); });
  await page.route("**/api/mentor/voz**", (r) => (r.request().method() === "POST" ? r.fulfill({ status: 403, json: { error: "O Mentor por voz faz parte dos planos pagos.", code: "plan_limit" } }) : r.fulfill({ json: { status: { available: false, reason: "plano", limit: 180, left: 0 } } })));
  await leve(page); await page.goto("/dev/galeria/hero"); await page.getByRole("button", { name: "Falar com o Mentor IA" }).click(); const d = page.getByTestId("mentor-experiencia");
  await expect(d.getByText("O Mentor por voz faz parte dos planos pagos.")).toBeVisible(); await expect(d.getByRole("link", { name: "Ver planos" })).toHaveAttribute("href", "/plano"); await expect(d.getByLabel("Sua pergunta para o Mentor")).toBeEditable();
});
test.describe("menos movimento", () => { test.use({ contextOptions: { reducedMotion: "reduce" } }); test("abre e responde sem animação", async ({ page }) => { const d = await abrir(page); await expect(page.locator(".mx-figura")).toBeAttached(); await d.getByRole("button", { name: "Dicas do Mentor" }).click(); await expect(d.getByTestId("mx-recurso")).toBeVisible(); }); });
test("sem WebGL, a imagem da esfera assume", async ({ page }) => {
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: unknown[]) { return t.startsWith("webgl") ? null : (g as (...x: unknown[]) => unknown).call(this, t, ...a); } as typeof g; });
  await abrir(page); await expect(page.locator(".mx-figura img")).toBeVisible();
});
test("nem o modo leve nem o pedido de menos movimento trocam a esfera viva por uma foto", async ({ page }) => {
  test.slow(); await page.emulateMedia({ reducedMotion: "reduce" }); await page.addInitScript(() => localStorage.setItem("aprovum-leve-2", String(Date.now() + 9e8))); await page.goto("/dev/galeria/hero"); await expect(page.locator("html[data-leve]")).toBeAttached(); await expect(page.locator(".hx-viva canvas.esfera-viva")).toBeAttached({ timeout: 30_000 });
});
test("a página não anda para o lado", async ({ page, isMobile }) => {
  test.skip(!isMobile, "gesto de toque"); await leve(page); await page.goto("/dev/galeria/hero"); await page.waitForTimeout(1200);
  // mesmo que algo passe da largura da tela, arrastar para o lado não move a página; para baixo, continua rolando
  await page.evaluate(() => { const d = document.createElement("div"); d.style.cssText = "position:absolute;top:0;left:0;width:300vw;height:10px"; document.body.append(d); });
  const c = await page.context().newCDPSession(page), arrastar = async (x: number, y: number, dx: number, dy: number) => { const t = (type: "touchStart" | "touchMove" | "touchEnd", k = 0) => c.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: x + dx * k, y: y + dy * k }] }); await t("touchStart"); for (let i = 1; i <= 12; i++) { await t("touchMove", i / 12); await page.waitForTimeout(16); } await t("touchEnd"); await page.waitForTimeout(500); return page.evaluate(() => [window.scrollX + window.visualViewport!.offsetLeft, window.scrollY] as const); };
  expect(await arrastar(330, 200, -250, 0)).toEqual([0, 0]); const [x, y] = await arrastar(195, 500, 0, -240); expect(x).toBe(0); expect(y).toBeGreaterThan(100);
});
test("o botão de falar com o Mentor chega inteiro e nenhum aviso fica por cima dele", async ({ page, isMobile }) => {
  await leve(page); await page.goto("/dev/galeria/hero"); const b = page.getByRole("button", { name: "Falar com o Mentor IA" }); await expect(b).toBeVisible(); await expect(b).toContainText("Conversa por voz"); await page.waitForTimeout(2500);
  const r = (await b.boundingBox())!; expect(r.height).toBeGreaterThanOrEqual(44); const w = page.viewportSize()!.width; expect(r.x).toBeGreaterThanOrEqual(0); expect(r.x + r.width).toBeLessThanOrEqual(w);
  if (isMobile) for (const a of await page.locator(".mentor-aviso").all()) { const q = await a.boundingBox(); if (q) expect(q.y + q.height <= r.y || q.y >= r.y + r.height).toBe(true); }
});
