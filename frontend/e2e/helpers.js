import { expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

export const SHOTS = process.env.SHOTS_DIR || "e2e/screenshots";
fs.mkdirSync(SHOTS, { recursive: true });

export const MOBILE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };

export async function shot(page, name) {
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: false });
}

let counter = 0;
export function newAccount(prefix = "e2e") {
  counter += 1;
  const id = (prefix + Date.now().toString(36) + counter).slice(0, 20);
  return { username: id, email: id + "@exemple.test", password: "motdepasse-e2e-1" };
}

export async function signUp(page, account) {
  await page.goto("/");
  await page.getByRole("button", { name: "Inscription" }).click();
  await page.getByLabel("Nom d’utilisateur").fill(account.username);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Mot de passe").fill(account.password);
  const [response] = await Promise.all([
    page.waitForResponse((res) => res.url().includes("/auth/register")),
    page.getByRole("button", { name: "Créer mon compte" }).click()
  ]);
  expect(response.status()).toBe(201);
  await expect(page.getByRole("button", { name: "Créer mon compte" })).toBeHidden();
}

export function square(page, name) {
  return page.locator('[data-square="' + name + '"]');
}

export async function clickMove(page, from, to) {
  await square(page, from).click();
  await square(page, to).click();
}

export async function moveCount(page) {
  const text = await page.locator(".game-status-grid article").nth(1).locator("strong").innerText();
  return Number(text);
}
