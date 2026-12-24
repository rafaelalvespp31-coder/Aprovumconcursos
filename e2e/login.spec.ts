import { expect, test } from "@playwright/test";

/**
 * Tela de login: controles reais (validação, mostrar senha, "Manter conectado",
 * links) e composição responsiva. Não testa login bem-sucedido (exige Supabase de
 * homologação — ver authenticated.spec.ts).
 */
test.describe("tela de login", () => {
  test("sessão única: aviso quando a conta entrou em outro aparelho", async ({ page }) => {
    await page.goto("/entrar?motivo=outro-aparelho");
    await expect(page.getByText(/acessada em outro aparelho/)).toBeVisible();
  });

  test("identidade visual: logo oficial, título e a cena (ou a imagem de reserva)", async ({ page }) => {
    await page.goto("/entrar");
    await expect(page.getByRole("img", { name: /APROVUM/ })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Que bom te ver\s*de novo\./i);
    await expect(page.locator(".lg")).toHaveClass(/lg-gl|lg-sem/, { timeout: 20_000 });
  });

  test("valida e-mail e senha no navegador antes de enviar", async ({ page }) => {
    await page.goto("/entrar");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page.getByText("Informe seu e-mail.")).toBeVisible();
    await expect(page.getByText("Informe a senha.")).toBeVisible();
    await expect(page.getByLabel("E-mail", { exact: true })).toBeFocused();
    await expect(page.getByLabel("E-mail", { exact: true })).toHaveAttribute("aria-invalid", "true");

    await page.getByLabel("E-mail", { exact: true }).fill("nao-e-email");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page.getByText("Informe um e-mail válido.")).toBeVisible();
    await expect(page).toHaveURL(/\/entrar/);
  });

  test("mostrar/ocultar senha e caixa 'Manter conectado'", async ({ page }) => {
    await page.goto("/entrar");
    const senha = page.getByLabel("Senha", { exact: true });
    await senha.fill("segredo123");
    await expect(senha).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Mostrar senha" }).click();
    await expect(senha).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Ocultar senha" }).click();
    await expect(senha).toHaveAttribute("type", "password");

    const manter = page.getByRole("checkbox", { name: "Manter conectado" });
    await expect(manter).toBeChecked();
    await page.getByText("Manter conectado").click();
    await expect(manter).not.toBeChecked();
  });

  test("recuperar senha pede o nome completo e o e-mail da conta", async ({ page }) => {
    await page.goto("/recuperar-senha");
    await expect(page.getByLabel("Nome completo")).toBeVisible();
    await expect(page.getByLabel("E-mail da conta")).toBeVisible();
    await expect(page.getByRole("button", { name: "Conferir e enviar o link" })).toBeVisible();
  });

  test("links levam à recuperação de senha e ao cadastro existentes", async ({ page }) => {
    await page.goto("/entrar");
    await expect(page.getByRole("link", { name: "Esqueci minha senha" })).toHaveAttribute("href", "/recuperar-senha");
    await expect(page.getByRole("link", { name: "Criar conta" })).toHaveAttribute("href", "/cadastro");
    await page.getByRole("link", { name: "Criar conta" }).click();
    await expect(page).toHaveURL(/\/cadastro/);
  });

  test("composição: celular com a marca no alto e o card abaixo; desktop com o card à direita", async ({ page }, info) => {
    await page.goto("/entrar");
    const card = await page.locator(".lg-card").boundingBox();
    const marca = await page.locator(".lg-logo").boundingBox();
    const vw = page.viewportSize()!.width;
    expect(card!.x).toBeGreaterThanOrEqual(0);
    expect(card!.x + card!.width).toBeLessThanOrEqual(vw);
    if (info.project.name === "mobile") expect(marca!.y).toBeLessThan(card!.y);
    else expect(card!.x).toBeGreaterThan(vw / 2);
  });
});
