import { expect, test } from "@playwright/test";

const URL = "/dev/galeria/materias-pagina";
test.describe("Matérias: a biblioteca", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  // o aviso de cookies cobre os botões no primeiro acesso; aqui ele já foi lido
  test.beforeEach(async ({ page }) => { await page.addInitScript(() => { localStorage.setItem("na:aviso-cookies:v1", "1"); }); });

  test("tocar num livro que está na fila traz e já abre", async ({ page }) => {
    await page.goto(URL); await page.locator(".bb-livro").nth(2).click(); await expect(page.getByTestId("livro-aberto")).toBeVisible(); await expect(page.getByTestId("livro-aberto")).toHaveAccessibleName("Direito Administrativo");
  });

  test("o livro abre no sumário, folheia pelos botões, fecha com Esc e devolve o foco", async ({ page }) => {
    await page.goto(URL); const abrir = page.getByTestId("abrir-livro"); await abrir.click(); const livro = page.getByTestId("livro-aberto"); await expect(livro).toBeVisible();
    await expect(livro.getByText("Página 1 de 2")).toBeVisible(); const primeiro = livro.getByRole("button", { name: /^Abrir aula:/ }).first(); await expect(primeiro).toBeVisible();
    // cada assunto continua sendo o formulário que abre a aula, com a matéria e o assunto
    await expect(livro.locator("[data-topo] form input[name=materia]").first()).toHaveValue("lingua_portuguesa"); await expect(livro.locator("[data-topo] form input[name=assunto]").first()).not.toHaveValue("");
    await expect(async () => { await livro.getByRole("button", { name: "Próxima página" }).click({ timeout: 1500 }); await expect(livro.getByText("Página 2 de 2")).toBeVisible({ timeout: 3000 }); }).toPass();
    await page.keyboard.press("Escape"); await expect(livro).toHaveCount(0); await expect(abrir).toBeFocused();
  });

  test("a busca acha o assunto e abre o livro na página dele, grifado", async ({ page }) => {
    await page.goto(URL); await page.getByRole("searchbox").fill("organizacoes"); await page.getByRole("button", { name: /Organizações criminosas/ }).click();
    const livro = page.getByTestId("livro-aberto"); await expect(livro.locator("[data-topo] [data-marcada]")).toContainText("Organizações criminosas"); await expect(livro).toHaveAccessibleName("Direito Penal");
  });

  test("filtros, setas da estante e chegada por um atalho com a matéria já buscada", async ({ page }) => {
    await page.goto(URL); const nome = page.locator(".bb-txt h2"), antes = await nome.textContent();
    await page.getByRole("button", { name: "Próxima matéria" }).click(); await expect(nome).not.toHaveText(antes!);
    await page.getByRole("button", { name: "Concluídas" }).click(); await expect(nome).toHaveText("Informática"); await expect(page.getByText("100% concluído").first()).toBeVisible();
    await page.goto(`${URL}?busca=${encodeURIComponent("Direito Constitucional")}`); await expect(nome).toHaveText("Direito Constitucional");
    await page.getByRole("searchbox").fill("xyzw"); await page.getByRole("button", { name: "Ver a estante inteira" }).click(); await expect(page.getByTestId("abrir-livro")).toBeVisible();
  });

  test("sem movimento o livro também abre e folheia", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto(URL); await page.getByTestId("abrir-livro").click(); const livro = page.getByTestId("livro-aberto");
    await livro.getByRole("button", { name: "Próxima página" }).click(); await expect(livro.getByText("Página 2 de 2")).toBeVisible(); await livro.getByRole("button", { name: "Fechar o livro" }).click(); await expect(livro).toHaveCount(0);
  });
});
