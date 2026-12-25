/** The whole account journey against the real local services: API, Postgres, auth and mailbox. */
import { expect, test, type Page } from "@playwright/test";

const MAIL = "http://localhost:54324/api/v1", PASSWORD = "correct horse battery";
const address = (who: string) => `${who}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

async function emailedLink(to: string, subject: RegExp) {
  for (let i = 0; i < 40; i++) {
    const { messages } = await (await fetch(`${MAIL}/search?query=${encodeURIComponent(`to:${to}`)}`)).json();
    const m = messages.find((x: { Subject: string }) => subject.test(x.Subject));
    if (m) return /href="([^"]+)"/.exec((await (await fetch(`${MAIL}/message/${m.ID}`)).json()).HTML)![1].replaceAll("&amp;", "&");
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error(`No email to ${to}`);
}

async function signUp(page: Page, name: string, email: string, from = "/signup") {
  await page.goto(from);
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.goto(await emailedLink(email, /Confirm/));
  await page.getByRole("button", { name: "Confirm email" }).click();
}

async function setUp(page: Page, name: string) {
  await page.getByLabel("Business name").fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Cash across your business accounts").fill("24,000");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Your reserve").fill("8000");
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page.getByRole("heading", { name: "You have $16,000 above your reserve" })).toBeVisible();
}

test("sign up, set up, invite a viewer who cannot change anything", async ({ page, browser }) => {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await signUp(page, "Dana", address("dana"));
  await expect(page).toHaveURL(/onboarding/);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Enter your business name.")).toBeVisible();
  await setUp(page, "North Air");
  expect(await page.evaluate(() => document.cookie)).toBe(""); // Page scripts can see no session.

  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Reserve", { exact: true }).fill("30,000");
  await page.getByRole("button", { name: "Save reserve" }).click();
  const viewer = address("vic");
  await page.getByLabel("Their email").fill(viewer);
  await page.getByLabel("Role", { exact: true }).selectOption("viewer");
  await page.getByRole("button", { name: "Send invite" }).click();
  await expect(page.getByText(`Invite emailed to ${viewer}.`)).toBeVisible();

  const other = await (await browser.newContext()).newPage();
  await signUp(other, "Vic", viewer, new URL(await emailedLink(viewer, /Join North Air/)).pathname);
  await other.getByRole("button", { name: "Join the team" }).click();
  await expect(other.getByRole("heading", { name: "You are $6,000 under your reserve" })).toBeVisible();
  await other.getByRole("link", { name: "Settings" }).click();
  await expect(other.getByText("You are a viewer here.")).toBeVisible();
  await expect(other.getByRole("button", { name: /Save|Update|Send invite/ })).toHaveCount(0);

  await page.getByRole("link", { name: "Audit log", exact: true }).click();
  await expect(page.getByText("Dana changed the reserve from $8,000 to $30,000")).toBeVisible();
  await expect(page.getByText("Vic joined as viewer")).toBeVisible();
  expect(errors).toEqual([]);
});

test("reset a password; private pages need a login; links only go home", async ({ page }) => {
  await page.goto("/app/settings");
  await expect(page).toHaveURL(/login\?next=/);
  const email = address("rey");
  await signUp(page, "Rey", email, "/signup?next=//evil.example");
  await expect(page).toHaveURL(/localhost:\d+\/onboarding/);
  await page.getByRole("button", { name: "Log out" }).click();
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await page.goto(await emailedLink(email, /Reset/));
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("New password", { exact: true }).fill("a brand new password");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page).toHaveURL(/onboarding/);
  await page.getByRole("button", { name: "Log out" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("That email and password do not match.")).toBeVisible();
});
