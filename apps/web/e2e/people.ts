/** Sign-up and mailbox helpers shared by the account tests. */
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
  await page.goto(from);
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

export async function setUp(page: Page, name: string, asOf?: string) {
  await page.getByLabel("Business name").fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Cash across your business accounts").fill("24,000");
  if (asOf) await page.locator("input[name=as_of]").fill(asOf);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Your reserve").fill("8000");
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page.getByRole("heading", { name: "You have $16,000 above your reserve" })).toBeVisible();
}
