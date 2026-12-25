/** A real business saving its forecast, against the real local API and Postgres. */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { address, emailedLink, setUp, signUp } from "./people";

const SCREENS = ["overview", "forecast", "transactions", "cash-items", "scenarios", "insights", "imports", "settings", "audit-log"];
const day = (n: number) => new Date(Date.now() + n * 864e5).toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
const figure = (page: Page, name: string) => page.locator(".figs div", { hasText: name }).locator("dd").first();
const go = (page: Page, name: string) => page.locator(".rail").getByRole("link", { name, exact: true }).click();
const toast = (page: Page, text: string | RegExp) => expect(page.locator(".toast")).toContainText(text);
function listen(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  return errors;
}
async function addItem(page: Page, kind: string, name: string, amount: string, date: string, repeat?: string) {
  await page.getByRole("button", { name: "Add an item" }).first().click();
  await page.getByLabel("What is it?").selectOption(kind);
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.locator("dialog input[name=amount]").fill(amount);
  await page.getByLabel("Cash moves on").fill(date);
  if (repeat) await page.getByLabel("Repeats").selectOption(repeat);
  await page.getByRole("button", { name: "Add it" }).click();
  await expect(page.locator("dialog")).toHaveCount(0);
}
const file = (rows: string[]) => ({ name: "bank.csv", mimeType: "text/csv", buffer: Buffer.from(["Date,Description,Amount", ...rows].join("\n")) });
const ROWS = [`${day(-6)},FUEL CARD 0417,-100.00`, `${day(-5)},FUEL CARD 0418,-50.00`, `${day(-4)},E-TRANSFER 7731,2500.00`, `${day(-3)},BANK FEE,`];

test("invoices, a bank file, a payment and a scenario are saved, undone and logged", async ({ page, browser }) => {
  test.slow();
  const errors = listen(page);
  await signUp(page, "Dana", address("dana"));
  await setUp(page, "North Air", day(-20));
  await expect(page.getByRole("heading", { name: "Build your 13 weeks" })).toBeVisible();

  await go(page, "Cash items");
  await addItem(page, "invoice", "Furnace install", "2,500", day(8));
  await toast(page, "Added Furnace install");
  await addItem(page, "payroll", "Payroll", "1,000", day(3), "biweekly");
  await go(page, "Overview");
  await expect(page.getByRole("heading", { name: "You stay above your reserve for 13 weeks" })).toBeVisible();
  await expect(figure(page, "Cash today")).toHaveText("$24,000");
  const end = await figure(page, "End of week 13").innerText();

  // Move it with the keyboard, reload to prove it was saved, and undo from the notice.
  const tag = page.getByRole("slider", { name: /Furnace install/ }), was = Number(await tag.getAttribute("aria-valuenow"));
  await tag.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await toast(page, "Moved Furnace install");
  await page.reload();
  await expect(tag).toHaveAttribute("aria-valuenow", String(was + 2));
  await tag.focus();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Undo" }).click();
  await toast(page, "Undone");
  await expect(tag).toHaveAttribute("aria-valuenow", String(was + 2));

  // A bank file: one row has no amount, and the same file again adds nothing.
  await go(page, "Imports");
  await page.locator("input[type=file]").setInputFiles(file(ROWS));
  await expect(page.getByText("3 rows will import.")).toBeVisible();
  await page.getByRole("button", { name: "Import 3 rows" }).click();
  await expect(page.getByText("3 rows are in.")).toBeVisible();
  await page.locator("input[type=file]").setInputFiles(file(ROWS));
  await expect(page.getByText("0 rows will import.")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await go(page, "Overview");
  await expect(figure(page, "Cash today")).toHaveText("$26,350");

  // File one row with a rule, and its twin follows.
  await go(page, "Transactions");
  await expect(page.getByText("3 rows, +$2,350 net")).toBeVisible();
  await page.getByRole("button", { name: "FUEL CARD 0417" }).click();
  await page.locator("dialog").getByLabel("Category", { exact: true }).selectOption({ label: "Fuel and vehicle" });
  await page.getByLabel("Do this for matching rows from now on").check();
  await page.locator("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByLabel("Category for FUEL CARD 0418").locator("option:checked")).toHaveText("Fuel and vehicle");
  await page.getByLabel("Search").fill("transfer");
  await expect(page.getByText("1 row, +$2,500 net")).toBeVisible();

  // Match the transfer to the invoice: the money is counted once.
  await go(page, "Cash items");
  await page.getByRole("button", { name: "Got paid Furnace install" }).click();
  await page.getByLabel("Which bank row was it?").selectOption({ label: await page.locator("dialog option", { hasText: "E-TRANSFER 7731" }).innerText() });
  await page.getByRole("button", { name: "Record it" }).click();
  await toast(page, "Recorded $2,500 received for Furnace install");
  await go(page, "Overview");
  await expect(figure(page, "End of week 13")).toHaveText(`$${(Number(end.replace(/[$,]/g, "")) - 150).toLocaleString("en-CA")}`);

  // A file with a matched row stays until the payment is taken back.
  await go(page, "Imports");
  await page.getByRole("button", { name: "Remove bank.csv" }).click();
  await page.getByRole("button", { name: "Yes, remove 3 rows" }).click();
  await toast(page, "Take that payment back first");
  await go(page, "Cash items");
  await page.getByRole("button", { name: /Paid or cancelled/ }).click();
  await page.getByRole("button", { name: "Furnace install", exact: true }).click();
  await page.getByRole("button", { name: /Take back/ }).click();
  await toast(page, "Took back the $2,500 payment");
  await go(page, "Imports");
  await page.getByRole("button", { name: "Remove bank.csv" }).click();
  await page.getByRole("button", { name: "Yes, remove 3 rows" }).click();
  await expect(page.getByText("None yet.")).toBeVisible();

  // A scenario changes its own row only.
  await go(page, "Scenarios");
  await page.getByRole("button", { name: "Make one" }).click();
  const base = page.getByRole("row", { name: /Base forecast/ }), before = await base.innerText();
  await page.getByRole("slider", { name: /Payroll/ }).fill("50");
  await page.getByRole("button", { name: "Save this version" }).click();
  await expect(page.getByText(/Version 1,/)).toBeVisible();
  await page.reload();
  await expect(page.getByText("+50%")).toBeVisible();
  expect(await base.innerText()).toBe(before);

  await go(page, "Insights");
  await page.getByLabel("What did you decide this week?").fill("Called the bakery.");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.locator("main li", { hasText: "Called the bakery." })).toBeVisible();

  await go(page, "Audit log");
  for (const said of [/Dana added Furnace install, \$2,500 in on/, /Dana moved Furnace install from/, /Dana imported 3 rows from bank.csv/, /Dana made a rule: “FUEL CARD” goes to Fuel and vehicle/, /Dana filed 1 matching row/, /Dana recorded \$2,500 for Furnace install/, /Dana took back the \$2,500 payment/, /Dana removed bank.csv and its rows/, /Dana saved version 1 of/, /Dana saved a review note/])
    await expect(page.getByText(said).first()).toBeVisible();

  // Every screen, with data in it, fits a phone and passes the accessibility checks.
  await page.setViewportSize({ width: 360, height: 800 });
  for (const s of SCREENS) {
    await page.goto(`/app/${s}`);
    await expect(page.locator("main h2").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${s} scrolls sideways`).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map(v => [v.id, v.nodes.slice(0, 3).map(n => n.html.slice(0, 140))]), s).toEqual([]);
  }

  // A viewer sees all of it and has nothing to press.
  const viewer = address("vic");
  await page.goto("/app/settings");
  await page.getByLabel("Their email").fill(viewer);
  await page.getByLabel("Role", { exact: true }).selectOption("viewer");
  await page.getByRole("button", { name: "Send invite" }).click();
  const other = await (await browser.newContext()).newPage(), theirs = listen(other);
  await signUp(other, "Vic", viewer, new URL(await emailedLink(viewer, /Join North Air/)).pathname);
  await other.getByRole("button", { name: "Join the team" }).click();
  await expect(figure(other, "Cash today")).toHaveText("$24,000");
  for (const s of SCREENS) {
    await other.goto(`/app/${s}`);
    await expect(other.locator("main h2").first()).toBeVisible();
    await expect(other.locator("main").getByRole("button", { name: /^(Add|New|Save|Hide|Turn|Remove|Delete|Got paid|Paid it|Import|Update|Send|Choose)/ }), s).toHaveCount(0);
    await expect(other.locator("main").getByRole("slider", { disabled: false }), s).toHaveCount(0);
  }
  await other.goto("/app/cash-items");
  await other.getByRole("button", { name: "Furnace install", exact: true }).click();
  await expect(other.getByLabel("Name", { exact: true })).toBeDisabled();
  expect([...errors, ...theirs]).toEqual([]);
});

test("a second tab on another business cannot misdirect a change, and a refusal says why", async ({ page, context }) => {
  await signUp(page, "Rey", address("rey"));
  await setUp(page, "First Co");
  await go(page, "Cash items");
  const tab = await context.newPage();
  await tab.goto("/onboarding");
  await setUp(tab, "Second Co");
  await addItem(page, "bill", "New ladder", "900", day(4)); // This tab still shows First Co.
  await tab.reload();
  await expect(tab.getByRole("heading", { name: "Build your 13 weeks" })).toBeVisible();
  await tab.getByLabel("Business").selectOption({ label: "First Co" });
  await expect(tab.getByRole("heading", { name: "You stay above your reserve for 13 weeks" })).toBeVisible();

  // The other tab deletes nothing, but edits first: undo in this one is refused in plain words.
  await go(tab, "Cash items");
  await page.reload();
  await page.getByRole("button", { name: "New ladder", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("Tall ladder");
  await page.getByRole("button", { name: "Save changes" }).click();
  await toast(page, "Changed New ladder");
  await tab.getByRole("button", { name: "New ladder", exact: true }).click();
  await tab.getByLabel("Name", { exact: true }).fill("Short ladder");
  await tab.getByRole("button", { name: "Save changes" }).click();
  await toast(tab, "Changed New ladder");
  await page.getByRole("button", { name: "Undo" }).click();
  await toast(page, "Someone has changed this since");
  await expect(page.getByRole("button", { name: "Short ladder", exact: true })).toBeVisible();

  // Nothing about another business comes back, whatever is asked for.
  const r = await page.request.get("/app/records?what=book&biz=11111111-1111-4111-8111-111111111111");
  expect(r.status()).toBe(404);
  expect((await page.request.get("/app/records?what=matches&biz=11111111-1111-4111-8111-111111111111&id=../book")).status()).toBe(400);
});
