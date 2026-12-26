/** Sign-up and mailbox helpers shared by the account tests. */
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

const MAIL = "http://localhost:54324/api/v1";
export const PASSWORD = "correct horse battery";
export const address = (who: string) => `${who}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

async function emailed(to: string, subject: RegExp, find: RegExp) {
  for (let i = 0; i < 40; i++) {
    const { messages } = await (await fetch(`${MAIL}/search?query=${encodeURIComponent(`to:${to}`)}`)).json();
    const m = messages.find((x: { Subject: string }) => subject.test(x.Subject)); // Newest first.
    if (m) {
      const { HTML, Text } = await (await fetch(`${MAIL}/message/${m.ID}`)).json();
      return find.exec(HTML || Text)![1].replaceAll("&amp;", "&");
    }
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error(`No email to ${to}`);
}
export const emailedLink = (to: string, subject: RegExp) => emailed(to, subject, /href="([^"]+)"/);
export const emailedCode = (to: string, subject: RegExp) => emailed(to, subject, /\b(\d{6})\b/);
export const otherThan = (code: string) => (code === "000000" ? "111111" : "000000");

export async function fillSignUp(page: Page, name: string, email: string, from = "/signup") {
  if (from) await page.goto(from);
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
}

export async function signUp(page: Page, name: string, email: string, from?: string) {
  await fillSignUp(page, name, email, from);
  await page.getByLabel("6-digit code").fill(await emailedCode(email, /Verify/));
  await page.getByRole("button", { name: "Confirm email" }).click();
}

export async function openWorkspace(page: Page) {
  await expect(page).toHaveURL(/onboarding/);
  await page.getByRole("button", { name: "Open my workspace" }).click();
  await expect(page.getByRole("heading", { name: "Two things need you" })).toBeVisible();
}

/** Collects anything the browser complains about, content-security refusals included. */
export function listen(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  return errors;
}

/** Nothing may stick out sideways, and no known accessibility fault may be present. */
export async function sound(page: Page, name: string) {
  await expect(page).toHaveTitle(/Landfall/); // It can arrive a moment after the page.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} scrolls sideways`).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map(v => [v.id, v.nodes.slice(0, 3).map(n => n.html.slice(0, 160))]), name).toEqual([]);
}
