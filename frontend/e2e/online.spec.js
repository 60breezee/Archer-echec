import { test, expect } from "@playwright/test";
import { MOBILE, clickMove, moveCount, newAccount, shot, signUp } from "./helpers";

async function startSearch(page) {
  await page.goto("/play");
  await page.getByRole("button", { name: /En ligne/ }).click();
  await page.getByRole("button", { name: "3 + 2" }).click();
  await page.getByRole("button", { name: "Trouver un adversaire" }).click();
  await expect(page.getByRole("status")).toContainText("Recherche d’un adversaire");
}

test("partie en ligne réelle entre deux navigateurs (WebSocket)", async ({ browser }) => {
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const mobile = await browser.newContext(MOBILE);
  const pageA = await desktop.newPage();
  const pageB = await mobile.newPage();
  const accountA = newAccount("onA");
  const accountB = newAccount("onB");

  await signUp(pageA, accountA);
  await signUp(pageB, accountB);

  await startSearch(pageA);
  await shot(pageA, "07-recherche-adversaire-desktop");
  await startSearch(pageB);
  await expect(pageA).toHaveURL(/\/game\//);
  await expect(pageB).toHaveURL(/\/game\//);
  expect(pageA.url()).toBe(pageB.url());
  // ELO masqué partout dans l’interface (toujours calculé côté serveur).
  await expect(pageA.locator("body")).not.toContainText(/ELO/);
  await expect(pageB.locator("body")).not.toContainText(/ELO/);

  // Qui a les blancs ? Le plateau est orienté du côté du joueur.
  const whiteBanner = pageA.locator(".player-banner").last();
  const aIsWhite = (await whiteBanner.locator(".player-banner__label").innerText()) === "Blancs";
  const white = aIsWhite ? pageA : pageB;
  const black = aIsWhite ? pageB : pageA;
  const whiteContext = aIsWhite ? desktop : mobile;
  const blackContext = aIsWhite ? mobile : desktop;

  await expect(white.locator(".game-status-panel__copy")).toHaveText("À toi de jouer.");
  await clickMove(white, "e2", "e4");
  await expect.poll(() => moveCount(black)).toBe(1);
  await clickMove(black, "e7", "e5");
  await expect.poll(() => moveCount(white)).toBe(2);

  // Les pendules tournent (cadence 3+2, incrément appliqué).
  const clock = white.locator(".player-banner.is-active .clock-pill");
  const before = await clock.innerText();
  await white.waitForTimeout(1500);
  expect(await clock.innerText()).not.toBe(before);

  // Chat dans les deux sens (desktop : panneau ; mobile : tiroir).
  const sendChat = async (page, text) => {
    const opener = page.getByRole("button", { name: /^Chat/ });
    if (await opener.isVisible().catch(() => false)) {
      await opener.click();
    }
    await page.getByRole("textbox", { name: "Message" }).fill(text);
    await page.getByRole("button", { name: "Envoyer" }).click();
  };
  await sendChat(pageA, "Bonne partie !");
  await sendChat(pageB, "Merci, à toi aussi");
  await expect(pageA.getByRole("log")).toContainText("Merci, à toi aussi");
  await expect(pageB.getByRole("log")).toContainText("Bonne partie !");
  await shot(pageB, "08-chat-mobile");
  await pageB.keyboard.press("Escape");
  await shot(pageA, "09-partie-en-ligne-desktop");

  // Reconnexion : les noirs perdent le réseau, les blancs le voient, puis retour.
  await blackContext.setOffline(true);
  await expect(white.locator(".presence-off")).toBeVisible({ timeout: 45000 });
  await expect(black.locator(".connection-banner")).toBeVisible({ timeout: 45000 });
  await shot(white, "10-adversaire-hors-ligne-" + (aIsWhite ? "desktop" : "mobile"));
  await shot(black, "11-reconnexion-" + (aIsWhite ? "mobile" : "desktop"));
  await clickMove(white, "g1", "f3");
  await blackContext.setOffline(false);
  await expect(black.locator(".connection-banner")).toBeHidden({ timeout: 45000 });
  await expect.poll(() => moveCount(black), { timeout: 20000 }).toBe(3);
  await expect(white.locator(".presence-off")).toBeHidden({ timeout: 20000 });

  await clickMove(black, "b8", "c6");
  await expect.poll(() => moveCount(white)).toBe(4);

  // Fin de partie : les noirs abandonnent, les deux écrans le voient, écran de résultat sans ELO.
  await black.getByRole("button", { name: "Abandonner" }).click();
  await black.getByRole("button", { name: "Confirmer l’abandon" }).click();
  await expect(white.locator(".game-status-panel__title")).toHaveText("Victoire des blancs");
  await expect(black.locator(".game-status-panel__title")).toHaveText("Victoire des blancs");
  await shot(pageA, "12-fin-en-ligne-desktop");
  await shot(pageB, "13-fin-en-ligne-mobile");

  await white.getByRole("button", { name: "Voir le résultat" }).click();
  await expect(white.getByRole("heading", { name: "Victoire des blancs" })).toBeVisible();
  await expect(white.locator("body")).not.toContainText(/ELO/);
  await shot(white, "14-resultat-" + (aIsWhite ? "desktop" : "mobile"));

  await whiteContext.close();
  await blackContext.close();
});
