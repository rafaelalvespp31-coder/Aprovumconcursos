import { expect, test } from "@playwright/test";

const G = "/dev/galeria";

test.describe("Menu de vidro (Atalhos)", () => {
  test.beforeEach(async ({ page }) => {
    // o aviso de cookies é fixo no rodapé e cobriria o botão
    await page.addInitScript(() => { try { localStorage.setItem("na:aviso-cookies:v1", "1"); } catch { /* ok */ } });
    await page.goto(`${G}/questoes`);
    await page.waitForLoadState("networkidle");
  });

  test("círculo vira painel, painel vira cápsula, e volta", async ({ page }) => {
    const vidro = page.getByTestId("menu-vidro");
    await vidro.getByRole("button", { name: "Atalhos" }).click();
    await expect(vidro).toHaveAttribute("data-estado", "painel");
    await vidro.getByRole("menuitem", { name: "Redação" }).click();
    await expect(vidro.getByRole("toolbar", { name: "Redação" })).toBeVisible();
    await expect(vidro.getByRole("link", { name: "Escrever redação" })).toHaveAttribute("href", `${G}/redacao/escrever`);
    await vidro.getByRole("button", { name: "Voltar" }).click();
    await expect(vidro).toHaveAttribute("data-estado", "painel");
    await page.mouse.click(5, 200);
    await expect(vidro).toHaveAttribute("data-estado", "circulo");
  });

  test("teclado: foco acompanha o vidro e Esc devolve ao botão", async ({ page }) => {
    const vidro = page.getByTestId("menu-vidro");
    const botao = vidro.getByRole("button", { name: "Atalhos" });
    await botao.focus();
    await page.keyboard.press("Enter");
    await expect(vidro.getByRole("menuitem", { name: "Estudar" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(vidro.getByRole("button", { name: "Voltar" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(botao).toBeFocused();
  });

  test("não aparece na aula nem na esfera", async ({ page }) => {
    for (const p of ["aula", "painel"]) {
      await page.goto(`${G}/${p}`);
      await expect(page.getByTestId("menu-vidro")).toHaveCount(0);
    }
  });
});
