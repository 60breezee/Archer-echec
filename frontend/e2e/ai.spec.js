import { test, expect } from "@playwright/test";
import { clickMove, moveCount, newAccount, shot, signUp } from "./helpers";

test("partie contre l’IA avec de vrais coups Stockfish", async ({ page }) => {
  await signUp(page, newAccount("ia"));
  await page.goto("/play");
  await page.getByRole("button", { name: /Contre l’IA/ }).click();
  await page.getByRole("slider").fill("3");
  await shot(page, "04-config-ia-desktop");
  await page.getByRole("button", { name: "Lancer la partie" }).click();
  await expect(page).toHaveURL(/\/game\//);

  await clickMove(page, "e2", "e4");
  await expect.poll(() => moveCount(page), { timeout: 20000 }).toBe(2);
  await clickMove(page, "g1", "f3");
  await expect.poll(() => moveCount(page), { timeout: 20000 }).toBe(4);
  await clickMove(page, "f1", "c4");
  await expect.poll(() => moveCount(page), { timeout: 20000 }).toBe(6);
  await shot(page, "05-partie-ia-desktop");

  // On ne peut pas jouer les pièces de l’IA.
  await page.locator('[data-square="d7"]').click();
  await expect(page.locator('[data-square="d5"]')).not.toHaveAttribute("style", /radial-gradient/);

  await page.getByRole("button", { name: "Abandonner" }).click();
  await page.getByRole("button", { name: "Confirmer l’abandon" }).click();
  await expect(page.locator(".game-status-panel__title")).toHaveText("Victoire des noirs");
  await page.getByRole("button", { name: "Voir le résultat" }).click();
  await expect(page.getByRole("heading", { name: "Victoire des noirs" })).toBeVisible();
  await shot(page, "06-resultat-ia-desktop");
});
