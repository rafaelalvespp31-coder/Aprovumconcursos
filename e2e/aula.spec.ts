import { expect, test, type Page } from "@playwright/test";

const URL = "/dev/galeria/aula", paginas = (p: Page) => p.getByRole("navigation", { name: "Páginas da aula" });
const semSobra = async (p: Page) => expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const abrir = async (p: Page) => { await p.addInitScript(() => { localStorage.setItem("na:dica-ferramentas:v1", "1"); localStorage.setItem("na:aviso-cookies:v1", "1"); }); await p.goto(URL); };
const comecar = async (p: Page) => { await abrir(p); await p.getByTestId("comecar-aula").click(); await expect(p.getByText("Módulo 1 de 3", { exact: true })).toBeVisible(); };
/** cada módulo com exemplo pede o "Pensei — ver a resposta" antes de avançar */
const concluir = async (p: Page, n: number) => { const b = p.getByTestId("na-pratica").getByRole("button", { name: /Pensei/ }); while (await b.count()) await b.first().click(); await p.getByTestId(`concluir-modulo-${n}`).click(); };
const teoria = async (p: Page) => { await comecar(p); for (const n of [1, 2, 3]) { await concluir(p, n); if (n < 3) await expect(p.getByText(`Módulo ${n + 1} de 3`, { exact: true })).toBeVisible(); } await expect(p.getByRole("heading", { name: "Nível Fácil", level: 2 })).toBeVisible(); };

test("abertura: capa, percurso e placar com dados reais; nada sobra na largura e o console fica limpo", async ({ page }) => {
  const erros: string[] = []; page.on("pageerror", (e) => erros.push(e.message)); await abrir(page);
  await expect(page.getByRole("region", { name: "Capa" }).getByRole("heading", { level: 1 })).toHaveText("Anulação, revogação e convalidação"); await expect(page.getByRole("region", { name: "Capa" }).getByText("FGV")).toBeVisible();
  const s = page.getByRole("navigation", { name: "Sumário da aula" }); await expect(s.getByRole("button", { name: /Conceito e texto legal/ })).toBeVisible(); await expect(s.getByRole("button", { name: /Nível Difícil/ })).toHaveAttribute("aria-disabled", "true");
  await expect(paginas(page).getByRole("button")).toHaveCount(6); await expect(page.getByText("módulos concluídos")).toBeVisible(); await expect(page.getByTestId("estudo-relogio")).toHaveCount(1); await semSobra(page); expect(erros).toEqual([]);
});
test("módulos: o seguinte só abre depois do atual; estado por texto, progresso guardado e aula reaberta no mesmo ponto", async ({ page }) => {
  await comecar(page); const m2 = paginas(page).getByRole("button", { name: /Módulo 2/ }); await expect(m2).toHaveAttribute("aria-disabled", "true"); await expect(m2).toContainText("Bloqueado"); await m2.dispatchEvent("click"); await expect(page.getByTestId("trava-modulo")).toContainText("Conclua o Módulo 1");
  await page.getByTestId("concluir-modulo-1").dispatchEvent("click"); await expect(page.getByTestId("trava-exemplos")).toBeVisible(); await concluir(page, 1); await expect(page.getByText("Módulo 2 de 3", { exact: true })).toBeVisible();
  await expect(paginas(page).getByRole("button", { name: /Módulo 1/ })).toHaveAttribute("data-concluida", "1"); await expect(m2).toHaveAttribute("aria-current", "page"); await semSobra(page);
  await page.reload(); await expect(page.getByText("Módulo 2 de 3", { exact: true })).toBeVisible(); await expect(paginas(page).getByRole("button", { name: /Módulo 1/ })).toContainText("Concluído");
});
test("ao rolar, a barra ganha o anel de progresso; o índice leva à parte escolhida", async ({ page }) => {
  await abrir(page); const a = page.getByTestId("faixa-aula").getByRole("button"); await expect(a).toBeHidden(); await comecar(page);
  await page.evaluate(() => { const h = [...document.querySelectorAll("h3")].find((x) => x.textContent === "Texto legal")!; scrollTo({ top: h.getBoundingClientRect().top + scrollY - 160, behavior: "instant" }); }); await expect(a).toBeVisible(); await expect(a).toHaveAccessibleName(/Texto legal, parte 2 de 2/);
  await a.click(); const d = page.getByRole("dialog", { name: "Índice do módulo" }); await d.getByRole("button", { name: /Introdução/ }).click(); await expect(d).toBeHidden(); await expect(page.getByRole("heading", { name: "Introdução", level: 3 })).toBeInViewport();
});
test("na prática: situação, resolução e entendi; o que foi feito fica guardado", async ({ page }) => {
  await comecar(page); const c = page.getByTestId("na-pratica").first(), etapa = c.getByRole("listitem").filter({ has: page.locator("xpath=self::*[@aria-current='step']") }); await expect(etapa).toContainText("Situação"); await c.getByRole("button", { name: /Pensei/ }).click(); await expect(etapa).toContainText("Resolução"); await c.getByRole("button", { name: "Entendi" }).click(); await expect(c.getByText("Boa! Você aplicou o tema.")).toBeVisible();
  await page.reload(); await expect(page.getByTestId("na-pratica").first().getByText("Boa! Você aplicou o tema.")).toBeVisible();
});
test("categorias e componentes: lei, quadro, flashcards; sem aviso interno de verificação para o aluno", async ({ page }) => {
  await comecar(page); await expect(page.locator(".ap-lei")).toContainText("Art. 53"); await expect(page.locator('.ap-secao[data-fam="lei"]')).toContainText("Lei seca"); await concluir(page, 1); await expect(page.getByRole("region", { name: "Tabela" })).toBeVisible(); await expect(page.getByTestId("casos")).toContainText("Caso 1 de 2");
  await concluir(page, 2); await expect(page.getByTestId("flashcards")).toBeVisible(); await expect(page.locator('.ap-secao[data-fam="juris"]')).toContainText("Jurisprudência"); await expect(page.getByText(/pendente de verifica|não verificad/i)).toHaveCount(0); await semSobra(page);
});
test("ferramentas da parte: revisar, esclarecer, anotar, e a anotação leva de volta ao trecho", async ({ page }) => {
  await comecar(page); const b = page.getByRole("toolbar", { name: "Ações da seção Introdução" }); await b.getByRole("button", { name: "Revisar depois" }).click(); await expect(b.getByRole("button", { name: "Marcado para revisar" })).toHaveAttribute("aria-pressed", "true");
  await b.getByRole("button", { name: "Esclarecer" }).click(); await page.getByRole("textbox", { name: "O que não ficou claro?" }).fill("O que é efeito ex tunc?"); await page.getByRole("button", { name: "Pedir explicação" }).click(); await expect(page.getByText(/Resposta de demonstração da galeria/)).toBeVisible();
  await b.getByRole("button", { name: "Anotar" }).click(); await page.getByRole("textbox", { name: "Sua anotação" }).fill("Ilegal anula."); await page.getByRole("button", { name: "Salvar anotação" }).click(); await expect(b.getByRole("button", { name: "Notas (1)" })).toBeVisible();
  await page.evaluate(() => scrollTo(0, 0)); await page.getByRole("button", { name: /Minhas anotações/ }).click(); await page.getByRole("dialog", { name: "Minhas anotações" }).getByRole("button", { name: /Introdução/ }).first().click(); await expect(page.getByRole("heading", { name: "Introdução", level: 3 })).toBeInViewport();
});
test("depois da teoria vêm as questões: acerto comentado, nível aprovado e o seguinte liberado", async ({ page }) => {
  test.slow(); await teoria(page); const q = page.getByRole("article", { name: "Questão 1" }); await q.getByText("anular a licença, por ilegalidade", { exact: false }).click(); await q.getByRole("button", { name: "Responder", exact: true }).click(); await expect(q.getByTestId("gabarito-comentado")).toBeVisible(); await expect(page.getByTestId("nivel-facil").getByText(/Nível fácil aprovado com 100%/)).toBeVisible();
  await page.getByTestId("proximo-nivel").click(); await expect(page.getByTestId("nivel-medio")).toContainText("Liberado"); await paginas(page).getByRole("button", { name: /Início/ }).click(); await expect(page.getByText("3/3")).toBeVisible();
});
test("ajustes de leitura: letra e nível de efeitos valem na hora e ao voltar", async ({ page }) => {
  await comecar(page); const corpo = page.locator(".ap-md").first(), px = () => corpo.evaluate((e) => parseFloat(getComputedStyle(e).fontSize)), antes = await px(); await page.getByRole("button", { name: "Ajustes de leitura" }).click(); const d = page.getByRole("dialog", { name: "Ajustes de leitura" });
  await d.getByRole("button", { name: "Letra bem maior" }).click(); expect(await px()).toBeGreaterThan(antes); await d.getByRole("button", { name: /^Leve/ }).click(); await expect(page.locator("html")).toHaveAttribute("data-nivel", "performance"); await d.getByRole("button", { name: "Fechar ajustes" }).click(); await semSobra(page);
  await page.reload(); await expect(page.locator("html")).toHaveAttribute("data-nivel", "performance"); await expect(page.locator("html")).toHaveAttribute("data-letra", "enorme");
});
test.describe("menos movimento", () => { test.use({ contextOptions: { reducedMotion: "reduce" } }); test("troca de página é direta e tudo continua legível", async ({ page }) => { await comecar(page); await expect(page.locator("html")).toHaveAttribute("data-nivel", "performance"); await concluir(page, 1); await expect(page.getByText("Módulo 2 de 3", { exact: true })).toBeVisible(); expect(await page.locator(".ap-folha").evaluate((e) => getComputedStyle(e).opacity)).toBe("1"); }); });
for (const w of [360, 768, 1280, 1920]) test(`largura ${w}: nada sobra nem é coberto pelo menu`, async ({ page, isMobile }) => { test.skip(isMobile, "um projeto basta"); await page.setViewportSize({ width: w, height: 900 }); await comecar(page); await semSobra(page); await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(400); const b = (await page.getByText("Próxima aula").boundingBox())!, m = await page.locator(".ma").first().boundingBox(); if (m && m.height) expect(b.y + b.height).toBeLessThanOrEqual(m.y); });
test("revisão e fontes: referências, conteúdo e mapa mental; o menu do celular continua com a árvore da aula", async ({ page, isMobile }) => {
  await abrir(page); await paginas(page).getByRole("button", { name: /Revisão e fontes/ }).click(); await expect(page.getByRole("cell", { name: /STF, Súmula 473/ })).toBeVisible(); await expect(page.locator("section#pdf")).toBeVisible(); await semSobra(page);
  if (isMobile) { await page.evaluate(() => scrollTo(0, 0)); await page.getByRole("button", { name: "Abrir menu" }).click(); await expect(page.getByRole("navigation", { name: "Aulas deste estudo" }).filter({ visible: true })).toHaveCount(1); }
});
test("mesa de leitura: a placa lista as partes, cada parte é uma folha com objeto 3D que gira, e 'A seguir' leva à próxima", async ({ page }) => {
  const falhas: string[] = []; page.on("response", (r) => { if (r.url().includes("/estudo/partes/") && !r.ok()) falhas.push(r.url()); }); await page.addInitScript(() => { localStorage.setItem("aprovum-nivel", "equilibrado"); localStorage.setItem("aprovum-leve-2", "0"); }); await comecar(page);
  const partes = page.getByRole("list", { name: /Partes deste módulo/ }); if (await partes.isVisible()) { await expect(partes.getByRole("button")).toHaveCount(2); await partes.getByRole("button", { name: /Texto legal/ }).click(); await expect(page.getByRole("heading", { name: "Texto legal", level: 3 })).toBeInViewport(); }
  const o = page.locator(".es-obj3").first(), f = () => o.evaluate((e) => getComputedStyle(e).getPropertyValue("--f").trim()); await o.evaluate((e) => scrollTo({ top: e.getBoundingClientRect().top + scrollY - innerHeight * 0.8, behavior: "instant" })); await page.waitForTimeout(250); const a = await f();
  await page.evaluate(() => scrollBy({ top: innerHeight * 0.4, behavior: "instant" })); await expect.poll(f).not.toBe(a);
  await page.getByRole("button", { name: /A seguir\s*1\.2 Texto legal/ }).click(); await expect(page.getByRole("heading", { name: "Texto legal", level: 3 })).toBeInViewport(); await semSobra(page); expect(falhas).toEqual([]);
});
test("fecho do módulo: mostra o exemplo que falta, leva até ele e libera o avanço", async ({ page }) => {
  await comecar(page); const fecho = page.getByRole("region", { name: "Fim do módulo" }); await expect(fecho.getByRole("heading")).toHaveText("Falta pouco para fechar"); await fecho.getByRole("button", { name: "Introdução" }).click(); const b = page.getByTestId("na-pratica").getByRole("button", { name: /Pensei/ }).first(); await expect(b).toBeInViewport(); await b.click(); await expect(fecho.getByRole("heading")).toHaveText("Fim do Módulo 1");
  await fecho.getByRole("button", { name: "Página anterior" }).click(); await expect(page.getByTestId("comecar-aula")).toBeVisible();
});
test("lendo no celular, o menu se recolhe ao descer e volta ao subir e ao sair do módulo", async ({ page, isMobile }) => {
  test.skip(!isMobile, "só existe no celular"); await comecar(page); const ini = page.getByTestId("menu-inferior").getByRole("link", { name: "Início" }); await expect(ini).toBeVisible();
  const rolar = async (d: number) => { for (let i = 0; i < 6; i++) { await page.evaluate((v) => scrollBy({ top: v, behavior: "instant" }), d / 6); await page.waitForTimeout(40); } };
  await rolar(900); await expect(ini).toBeHidden(); await page.getByTestId("mentor-bolha").click(); await expect(page.getByTestId("menu-leque").getByRole("button", { name: "Voz" })).toBeVisible(); await page.keyboard.press("Escape"); await rolar(-240); await expect(ini).toBeVisible();
  await rolar(700); await expect(ini).toBeHidden(); await paginas(page).getByRole("button", { name: /Início/ }).evaluate((e: HTMLElement) => e.click()); await expect(ini).toBeVisible();
});
