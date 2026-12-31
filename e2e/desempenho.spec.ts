import { expect, test } from "@playwright/test";

const G = "/dev/galeria";
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { localStorage.setItem("na:aviso-cookies:v1", "1"); }); await page.goto(`${G}/desempenho`); await expect(page.getByTestId("dp-palco")).toHaveAttribute("data-gl", /sim|nao/, { timeout: 30000 }); });

test("cada chave troca o número, a frase e a lista com os dados reais", async ({ page }) => {
  const n = page.getByTestId("dp-numero"); await expect(n).toHaveText("50%: 20 de 40 questões certas"); await page.getByRole("radio", { name: "Todas as tentativas" }).click(); await expect(n).toHaveText(/50%: 30 de 60 tentativas certas/);
  await page.getByRole("radio", { name: "Ritmo" }).click(); await expect(n).toHaveText("282: 282 respostas em 30 dias"); await page.getByRole("button", { name: "Próximo" }).click(); await expect(n).toHaveText(/de setembro$/); await page.getByRole("radio", { name: "7 dias" }).click(); await expect(n).toHaveText(/respostas em 7 dias/);
  await page.getByRole("radio", { name: "Conteúdo" }).click(); await expect(page.getByRole("heading", { name: "Por matéria" })).toBeVisible(); await expect(page.getByRole("link", { name: "Praticar" })).toHaveAttribute("href", /\/questoes\?materia=/); await page.getByRole("radio", { name: "Assuntos" }).click(); await expect(page.getByRole("link", { name: /Abrir questões/ }).first()).toHaveAttribute("href", /\/questoes\?assunto=/);
  await page.getByRole("radio", { name: "Prova" }).click(); await page.getByRole("radio", { name: "Bancas" }).click(); await expect(page.getByRole("heading", { name: "Por estilo de banca" })).toBeVisible(); await expect(page.getByRole("link", { name: "Praticar" })).toHaveCount(0);
});
test("chave por teclado e por arrasto; barras pelo dedo; a página rola e não anda de lado", async ({ page, isMobile }) => {
  await page.getByRole("radio", { name: "Agora" }).focus(); await page.keyboard.press("ArrowRight"); await expect(page.getByRole("radio", { name: "Ritmo" })).toBeChecked(); await expect(page.getByRole("radio", { name: "Ritmo" })).toBeFocused(); await page.waitForTimeout(1500);
  const a = (await page.getByRole("radio", { name: "Ritmo" }).boundingBox())!, b = (await page.getByRole("radio", { name: "Prova" }).boundingBox())!; await page.mouse.move(a.x + a.width / 2, a.y + 20); await page.mouse.down(); await page.mouse.move(b.x - 30, b.y + 20, { steps: 6 }); await page.mouse.move(b.x + b.width / 2, b.y + 20, { steps: 3 }); await page.mouse.up(); await expect(page.getByRole("radio", { name: "Prova" })).toBeChecked();
  await page.getByRole("radio", { name: "Ritmo" }).click(); await page.waitForTimeout(1500); const p = (await page.getByTestId("dp-palco").boundingBox())!; await page.mouse.click(p.x + p.width / 2, p.y + p.height * 0.7); await expect(page.getByTestId("dp-numero")).toHaveText(/ de (setembro|outubro)$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  if (isMobile) { const c = await page.context().newCDPSession(page); await c.send("Input.synthesizeScrollGesture", { x: 200, y: 420, yDistance: -260, speed: 1500 }); expect(await page.evaluate(() => scrollY)).toBeGreaterThan(120); }
});
test("erros: mostra três, abre todos e troca entre a corrigir e corrigidos", async ({ page }) => {
  const s = page.getByRole("region", { name: "Erros recorrentes" }); await expect(s.getByRole("listitem")).toHaveCount(3); await s.getByRole("button", { name: /Ver os/ }).click(); await expect(s.getByRole("listitem")).toHaveCount(10); await expect(s.getByRole("link", { name: "Refazer as erradas" })).toHaveAttribute("href", /situacao=erradas/);
  await s.getByRole("radio", { name: /Corrigidos/ }).click(); await expect(s.getByText(/Nenhum erro corrigido ainda/)).toBeVisible();
});
