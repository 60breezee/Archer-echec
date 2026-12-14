import { test, expect } from "@playwright/test";
import { MOBILE, clickMove, moveCount, newAccount, shot, signUp } from "./helpers";

test("inscription, déconnexion puis connexion", async ({ page }) => {
  const account = newAccount("auth");
  await signUp(page, account);
  await shot(page, "01-accueil-connecte-desktop");

  await page.getByRole("button", { name: "Déconnexion" }).first().click();
  await page.goto("/");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Mot de passe").fill("mauvais-mot-de-passe");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("alert")).toContainText("Identifiants invalides");

  await page.getByLabel("Mot de passe").fill(account.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("button", { name: "Déconnexion" }).first()).toBeVisible();
  await expect(page.getByText(account.username).first()).toBeVisible();
});

test("partie locale sans compte : coups puis abandon (défaut corrigé)", async ({ browser }) => {
  const context = await browser.newContext(MOBILE);
  const page = await context.newPage();
  await page.goto("/play");
  await shot(page, "02-modes-mobile");
  await page.getByRole("button", { name: "Lancer la partie" }).click();
  await expect(page).toHaveURL(/\/game\//);

  await clickMove(page, "e2", "e4");
  await expect.poll(() => moveCount(page)).toBe(1);
  await clickMove(page, "e7", "e5");
  await expect.poll(() => moveCount(page)).toBe(2);

  await page.getByRole("button", { name: /Abandon \(blancs\)/ }).click();
  await page.getByRole("button", { name: /Confirmer l’abandon des blancs/ }).click();
  await expect(page.locator(".game-status-panel__title")).toHaveText("Victoire des noirs");
  await shot(page, "03-local-abandon-mobile");
  await context.close();
});

test("route inconnue : page 404 propre", async ({ page }) => {
  await page.goto("/nimporte-quoi");
  await expect(page.getByRole("heading", { name: "Cette page n’existe pas" })).toBeVisible();
  await page.goto("/game/000000000000000000000000");
  await expect(page.getByRole("alert")).toContainText("Partie introuvable");
});
