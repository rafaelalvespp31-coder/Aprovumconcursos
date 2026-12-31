import { expect, test } from "@playwright/test";

test.describe("Início: cards Concursos e Matérias", () => {
  test.beforeEach(async ({ page }) => { await page.addInitScript(() => { localStorage.setItem("na:aviso-cookies:v1", "1"); localStorage.setItem("aprovum-leve-2", "0"); sessionStorage.setItem("aprovum-esfera-foto", "1"); }); });

  test("o toque abre a página certa e o quadro final está sempre lá", async ({ page }) => {
    await page.goto("/dev/galeria/hero"); const c = page.locator("#acessos").getByRole("link", { name: "Concursos", exact: true }), m = page.locator("#acessos").getByRole("link", { name: "Matérias", exact: true });
    await expect(c).toHaveAttribute("href", "/concursos"); await expect(m).toHaveAttribute("href", "/materias");
    await expect(async () => { await m.scrollIntoViewIfNeeded({ timeout: 1500 }); }).toPass();
    await expect.poll(() => page.locator(".cc img").evaluateAll((xs) => xs.every((x) => (x as HTMLImageElement).naturalWidth > 0))).toBe(true);
  });

  test("arrastar mexe na cena sem abrir a página", async ({ page }) => {
    await page.goto("/dev/galeria/hero"); const card = page.locator(".cc").first(); await expect(async () => { await card.scrollIntoViewIfNeeded({ timeout: 1500 }); }).toPass();
    await page.waitForTimeout(900); const b = (await card.boundingBox())!, y = b.y + b.height * 0.4; await page.mouse.move(b.x + b.width * 0.8, y); await page.mouse.down(); await page.mouse.move(b.x + b.width * 0.5, y, { steps: 5 }); await page.mouse.move(b.x + b.width * 0.2, y, { steps: 5 }); await page.mouse.up();
    await page.waitForTimeout(500); expect(page.url()).toContain("/dev/galeria/hero");
  });
});
