/** The whole journey against the real local services: API, Postgres, sign-in, mailbox and the helper's own tool. */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { address, emailedCode, emailedLink, fillSignUp, listen, openWorkspace, otherThan, PASSWORD, signUp, sound } from "./people";

/** Runs tools/landfall.py the way the helper does. */
function helper(settings: string) {
  const dir = mkdtempSync(join(tmpdir(), "landfall-")), env = { ...process.env, ...Object.fromEntries(settings.split("\n").map(l => l.split("="))) };
  const run = (...a: string[]) => execFileSync("python3", ["../../tools/landfall.py", ...a], { env, encoding: "utf8" });
  const next = () => { const said = run("next", join(dir, "work.json")); return said.startsWith("Nothing") ? null : JSON.parse(readFileSync(join(dir, "work.json"), "utf8")); };
  const send = (id: string, body: object) => { writeFileSync(join(dir, "results.json"), JSON.stringify(body)); return run("send", id, join(dir, "results.json")); };
  return { run, next, send };
}
const stage = (page: Page, name: string) => page.getByRole("navigation", { name: "The six stages" }).getByRole("link", { name }).click();
const head = (page: Page, name: string | RegExp) => expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

test("a person decides, the helper works, and nothing goes live without a yes", async ({ page }) => {
  test.slow();
  const errors = listen(page);
  await page.goto("/"); // Answers given before signing up are kept.
  await page.getByLabel("What you know well (optional)").fill("Bookkeeping");
  await page.getByRole("button", { name: "Start a search" }).click();
  await signUp(page, "Dana", address("dana"), "");
  await expect(page.getByLabel("What you know well (optional)")).toHaveValue("Bookkeeping");
  await openWorkspace(page);
  expect(await page.evaluate(() => document.cookie)).toBe(""); // Page scripts can see no session.

  // A key for the helper, shown once.
  await page.getByRole("link", { name: "Connect one" }).click();
  await page.getByRole("button", { name: "Make a key" }).click();
  const settings = await page.getByLabel("Settings for the helper", { exact: true }).innerText(), h = helper(settings);
  expect(h.next()).toBeNull();
  await page.reload();
  await expect(page.getByText("Last used")).toBeVisible();
  await expect(page.getByText(settings.split("=").pop()!)).toHaveCount(0);

  // Weights change the order, and stay changed.
  await stage(page, "Evaluate");
  const first = page.locator(".rank li").first();
  await expect(first).toContainText("Club treasurer’s handover");
  const demand = page.getByRole("slider", { name: "Demand" });
  await demand.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  await expect(page.getByText("50", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Put the weights back" }).click();
  await expect(page.getByRole("button", { name: "Put the weights back" })).toHaveCount(0);

  // Choosing asks the helper for a plan.
  await first.getByRole("link").click();
  await page.getByRole("button", { name: "Choose this one" }).click();
  await page.getByRole("link", { name: "Open its plan" }).click();
  await head(page, "The plan for the Club treasurer’s handover"); // This one comes with its first plan.
  await page.getByRole("button", { name: "One would pay" }).click();
  await expect(page.getByText("1 asked, 1 would pay.")).toBeVisible();
  await page.getByRole("slider", { name: "Price a year" }).focus();
  await page.keyboard.press("ArrowLeft");
  await page.getByRole("button", { name: "Agree this price" }).click();
  await expect(page.getByRole("button", { name: "Price agreed" })).toBeDisabled();

  // The build. It starts by itself once a price is agreed, unless Settings says to ask.
  await stage(page, "Build");
  await head(page, "Nothing is built yet");
  await expect(page.getByText("The build is waiting for your helper.")).toBeVisible();
  const build = h.next();
  expect([build.run.stage, build.plan.price]).toEqual(["build", 144]);
  expect(() => h.send(build.run.id, { summary: "x", fixed: [], scores: [{ opening_id: build.run.opening_id, scores: build.openings[0].scores, why: build.openings[0].why, wrong: ["x"] }] })).toThrow(/wrong_stage/); // A build cannot change scores.
  h.send(build.run.id, { summary: "Two parts work.", build: { parts: [{ title: "Bank file import", state: "reused" }, { title: "Monthly check", state: "done" }, { title: "Handover book", state: "now" }], checks: [{ title: "Automatic tests", detail: "12 of 12 passed", state: "done" }], preview_url: "https://preview.example.com/" } });
  await page.reload();
  await head(page, "Two of three parts are in place");
  await page.getByRole("button", { name: "Put it live" }).click();
  await expect(page.getByText("You said yes")).toBeVisible();
  const live = h.next();
  expect(live.run.note).toContain("live");
  h.send(live.run.id, { summary: "It is live.", build: { parts: [{ title: "Bank file import", state: "reused" }], checks: [] } });

  // Improving it.
  await stage(page, "Optimize");
  await page.getByRole("button", { name: "Check for fixes" }).click();
  await expect(page.getByText("A check is waiting for your helper.")).toBeVisible();
  const look = h.next();
  h.send(look.run.id, { summary: "One problem.", fixes: [{ title: "People stop at the bank file", seen: "18 of 42 left here.", fix: "Add a short guide.", size: "small", risk: "low" }], steps: [{ title: "Signed up", people: 42 }, { title: "Added a bank file", people: 24 }] });
  await page.reload();
  await head(page, "One fix is ready for your yes");
  await page.getByRole("button", { name: "Agree and put live" }).click();
  await expect(page.getByText("Agreed. Your helper puts it live.")).toBeVisible();
  const fix = h.next();
  h.send(fix.run.id, { summary: "Done.", fixed: [fix.fixes[0].id] });
  await page.reload();
  await expect(page.getByText(/^Live since/)).toBeVisible();

  // Text from the web stays text.
  await stage(page, "Research");
  await page.getByRole("button", { name: "Search again" }).click();
  await expect(page.getByText("A search is waiting for your helper.")).toBeVisible();
  const search = h.next();
  h.send(search.run.id, { summary: "One new.", findings: [{ field: "fin", kind: "rival", claim: "<img src=x onerror=alert(1)> costs $5", source: "Example", url: "https://example.com/a", trust: 1, read_on: new Date().toISOString().slice(0, 10) }] });
  await page.reload();
  await expect(page.getByText("<img src=x onerror=alert(1)> costs $5")).toBeVisible();
  await page.locator(".find", { hasText: "onerror" }).getByRole("button", { name: "This is wrong" }).click();
  await expect(page.getByRole("button", { name: "Count it again" })).toBeVisible();

  // Everything has a name on it, and your own changes can be undone.
  await page.getByRole("link", { name: "History" }).click();
  await expect(page.getByText("Dana agreed to put Club treasurer’s handover live")).toBeVisible();
  await expect(page.getByText("Your helper put a fix live: People stop at the bank file")).toBeVisible();
  await page.getByRole("button", { name: /^Undo.*marked as wrong/ }).click();
  await expect(page.getByText("Dana took back the wrong mark")).toBeVisible();

  const [file] = await Promise.all([page.waitForEvent("download"), (async () => { await page.getByRole("link", { name: "Settings" }).click(); await page.getByRole("link", { name: "Download this workspace" }).click(); })()]);
  expect(JSON.parse(readFileSync((await file.path())!, "utf8")).findings).toHaveLength(25);

  // A key that is turned off stops working at once.
  await page.getByRole("button", { name: /^Turn off/ }).click();
  await expect(page.getByText("Key turned off.")).toBeVisible();
  expect(() => h.next()).toThrow();
  expect(errors).toEqual([]);
});

test("every page in the app fits and is accessible", async ({ page }) => {
  test.slow();
  const errors = listen(page);
  await signUp(page, "Ola", address("ola"));
  await page.setViewportSize({ width: 360, height: 800 });
  await head(page, "Tell it where to look");
  await sound(page, "onboarding");
  await openWorkspace(page);
  const look = async (when: string) => {
    for (const width of [1440, 700, 360]) {
      await page.setViewportSize({ width, height: 800 });
      for (const p of ["", "/research", "/identify", "/evaluate", "/strategize", "/build", "/optimize", "/history", "/settings"]) { await page.goto(`/app${p}`); await expect(page.locator("h1")).toBeVisible(); await sound(page, `/app${p} at ${width}, ${when}`); }
    }
  };
  await look("new");
  await page.goto("/app/evaluate");
  await page.locator(".rank a").first().click();
  await sound(page, "one opening");
  await page.getByRole("button", { name: "Choose this one" }).click();
  await expect(page.getByRole("link", { name: "Open its plan" })).toBeVisible();
  await look("chosen");
  expect(errors).toEqual([]);
});

test("invite a viewer who can read everything and change nothing", async ({ page, browser }) => {
  await signUp(page, "Dana", address("dana"));
  await openWorkspace(page);
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Name of this workspace").fill("North search");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByText("Saved.", { exact: true }).first()).toBeVisible();
  const viewer = address("vic");
  await page.getByLabel("Invite by email").fill(viewer);
  await page.getByLabel("Role", { exact: true }).selectOption("viewer");
  await page.getByRole("button", { name: "Send invite" }).click();
  await expect(page.getByText(`Invite emailed to ${viewer}.`)).toBeVisible();

  const other = await (await browser.newContext()).newPage();
  await signUp(other, "Vic", viewer, new URL(await emailedLink(viewer, /Join North search/)).pathname);
  await other.getByRole("button", { name: "Join the team" }).click();
  await expect(other.getByRole("heading", { name: "Where things stand" })).toBeVisible();
  for (const p of ["research", "identify", "evaluate", "strategize", "build", "optimize", "settings"]) {
    await other.goto(`/app/${p}`);
    await expect(other.locator("h1")).toBeVisible();
    await expect(other.getByRole("button", { name: /Search again|Look for|Score again|Choose this|wrong|Save|Send invite|Make a key|Carry on|Agree/ })).toHaveCount(0);
  }
  await expect(other.getByText("You are a viewer here.")).toBeVisible();
  await page.goto("/app/history");
  await expect(page.getByText("Vic joined as viewer")).toBeVisible();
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
  await page.goto("/app");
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
  const r = await page.request.get("/app", { headers: { "x-landfall-token": "forged" }, maxRedirects: 0 });
  expect(r.status()).toBe(307);
});
