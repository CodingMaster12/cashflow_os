/** The whole account journey against the real local services: API, Postgres, auth and mailbox. */
import { expect, test, type Page } from "@playwright/test";

const MAIL = "http://localhost:54324/api/v1", PASSWORD = "correct horse battery";
const address = (who: string) => `${who}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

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
const emailedLink = (to: string, subject: RegExp) => emailed(to, subject, /href="([^"]+)"/);
const emailedCode = (to: string, subject: RegExp) => emailed(to, subject, /\b(\d{6})\b/);
const otherThan = (code: string) => (code === "000000" ? "111111" : "000000");

async function fillSignUp(page: Page, name: string, email: string, from = "/signup") {
  await page.goto(from);
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
}

async function signUp(page: Page, name: string, email: string, from?: string) {
  await fillSignUp(page, name, email, from);
  await page.getByLabel("6-digit code").fill(await emailedCode(email, /Verify/));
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

test("reset a password; private pages need a login; links only go home", async ({ page, browser }) => {
  await page.goto("/app/settings");
  await expect(page).toHaveURL(/login\?next=/);
  const email = address("rey");
  await signUp(page, "Rey", email, "/signup?next=//evil.example");
  await expect(page).toHaveURL(/localhost:\d+\/onboarding/);

  const other = await (await browser.newContext()).newPage();
  await other.goto("/login");
  await other.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(other.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await other.getByLabel("Email").fill(email);
  await other.getByRole("button", { name: "Email me a code" }).click();
  await other.getByRole("button", { name: "Save password" }).click();
  await expect(other.getByText("Enter the 6 digits from the email.")).toBeVisible();
  const code = await emailedCode(email, /Reset/);
  await other.getByLabel("New password", { exact: true }).fill("a brand new password");
  await other.getByLabel("6-digit code").fill(otherThan(code));
  await other.getByRole("button", { name: "Save password" }).click();
  await expect(other.getByText("That code is wrong or has expired.")).toBeVisible();
  await other.getByLabel("6-digit code").fill(code);
  await other.getByRole("button", { name: "Save password" }).click();
  await expect(other).toHaveURL(/onboarding/);

  await page.goto("/onboarding"); // The first browser is logged out by the reset.
  await expect(page).toHaveURL(/login/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("That email and password do not match.")).toBeVisible();
});

test("no way in without the code, and log out means out", async ({ page, context }) => {
  const email = address("sky");
  await fillSignUp(page, "Sky", email);
  await page.goto("/app/overview");
  await expect(page).toHaveURL(/login/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.getByRole("button", { name: "Send a new code" }).click();
  await expect(page.getByText("Sent again.")).toBeVisible();
  const code = await emailedCode(email, /Verify/);
  await page.getByLabel("6-digit code").fill(`${code.slice(0, 3)} ${code.slice(3)}`);
  await page.getByRole("button", { name: "Confirm email" }).click();
  await expect(page).toHaveURL(/onboarding/);

  const saved = await context.cookies();
  expect(saved.filter(c => c.name.includes("session")).every(c => c.httpOnly && c.secure)).toBe(true);
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/login/);
  await context.addCookies(saved); // A copied cookie is dead too.
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/login/);
  // A made-up token header is thrown away before any page sees it.
  const r = await page.request.get("/app/overview", { headers: { "x-cashflow-token": "forged" }, maxRedirects: 0 });
  expect(r.status()).toBe(307);
});
