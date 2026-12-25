import { expect, test } from "@playwright/test";

const G = "/dev/galeria/trilhas";
test.describe("Meu Estudo (laminário)", () => {
  test("palco com dados reais, folhear pelo teclado e botão que segue a aula escolhida", async ({ page }) => {
    await page.goto(G);
    await expect(page.getByRole("heading", { level: 1, name: "Meu Estudo" })).toBeVisible();
    await expect(page.getByTestId("kpi-total")).toContainText("7");
    await expect(page.getByTestId("kpi-concluidas")).toContainText("2");
    const ir = page.getByTestId("palco-continuar");
    await expect(ir).toHaveAttribute("href", "/dev/galeria/aula");
    const fila = page.getByRole("slider", { name: "Folhear as aulas" });
    await expect(fila).toHaveAttribute("aria-valuetext", /Teoria do crime: fato típico, parte 8 de 12/);
    await fila.focus();
    for (let i = 0; i < 5; i++) { await page.keyboard.press("ArrowRight"); await page.waitForTimeout(450); }
    await expect(fila).toHaveAttribute("aria-valuetext", /Inquérito policial/);
    await expect(ir).toHaveAttribute("href", /\/trilhas\/.+000000000002$/);
  });

  test("busca, situação, abrir a pasta e voltar", async ({ page }) => {
    await page.goto(G);
    await expect(page.getByTestId("card-pasta")).toHaveCount(4);
    await page.getByRole("radio", { name: "Concluídas" }).click();
    await expect(page.getByTestId("card-pasta")).toHaveCount(1);
    await page.getByRole("radio", { name: "Todas" }).click();
    await page.getByRole("searchbox").fill("inquérito");
    await expect(page.getByTestId("card-pasta")).toHaveCount(1);
    await page.getByRole("button", { name: /^Abrir a pasta Processo Penal/ }).click();
    await expect(page.getByTestId("pasta-aberta")).toBeVisible();
    await expect(page).toHaveURL(/pasta=/);
    await expect(page.getByTestId("lista-aulas").getByRole("link")).toHaveCount(1);
    await page.getByRole("button", { name: "Todas as pastas" }).click();
    await expect(page.getByTestId("card-pasta")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test("organizar pelo menu, nova pasta acima do menu do app e falha que aparece na tela", async ({ page }) => {
    await page.goto(G);
    await page.getByRole("button", { name: "Ações da pasta Direito Penal" }).click();
    await page.getByRole("menuitem", { name: "Organizar aulas" }).click();
    await expect(page.getByRole("button", { name: /^Excluir estudo Teoria/ })).toBeVisible();
    await page.getByRole("button", { name: "Todas as pastas" }).click();
    await page.getByRole("button", { name: "Nova pasta" }).click();
    await page.getByLabel(/Nome da pasta/).fill("Direitos Humanos");
    await page.getByRole("button", { name: "Criar pasta" }).click();
    await expect(page.getByTestId("erro-pastas")).toBeVisible();
  });
});
