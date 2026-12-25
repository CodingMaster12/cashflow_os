/** Every demo screen, using only the browser. No API, database or account is involved. */
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const SCREENS = ["overview", "forecast", "transactions", "cash-items", "scenarios", "insights", "imports", "settings", "audit-log"];
function listen(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  return errors;
}
const figure = (page: Page, name: string) => page.locator(".figs div", { hasText: name }).locator("dd").first();

for (const width of [1440, 768, 360]) test(`every screen fits and logs no errors at ${width}px`, async ({ page }) => {
  const errors = listen(page);
  await page.setViewportSize({ width, height: 800 });
  for (const s of SCREENS) {
    await page.goto(`/demo/${s}`);
    await expect(page.locator("main h2").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${s} scrolls sideways`).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
});

for (const half of [SCREENS.slice(0, 5), SCREENS.slice(5)]) test(`no accessibility faults in ${half.join(", ")}`, async ({ page }) => {
  for (const s of half) {
    await page.goto(`/demo/${s}`);
    await expect(page.locator("main h2").first()).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map(v => [v.id, v.nodes.slice(0, 3).map(n => n.html.slice(0, 140))]), s).toEqual([]);
  }
});

test("moving an invoice changes the forecast, survives a reload and is logged", async ({ page }) => {
  await page.goto("/demo/overview");
  await expect(figure(page, "Lowest point")).toHaveText("$11,090");
  const tag = page.getByRole("slider", { name: /Furnace install/ });
  await tag.focus();
  for (let i = 0; i < 9; i++) await page.keyboard.press("ArrowRight");
  await expect(tag).toHaveAttribute("aria-valuenow", "12");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(/runs out of cash|dips under/);
  await expect(page.getByText(/^Moved Furnace install/)).toBeVisible(); // Saved once, after the last press.
  await page.reload();
  await expect(tag).toHaveAttribute("aria-valuenow", "12");
  await page.getByRole("link", { name: "Audit log", exact: true }).click();
  await expect(page.getByText(/moved Furnace install/)).toHaveCount(1);
});

test("dragging with a mouse works and undo puts it back", async ({ page }) => {
  const errors = listen(page);
  await page.goto("/demo/overview");
  const tag = page.getByRole("slider", { name: /Furnace install/ }), before = await tag.getAttribute("aria-valuenow"), b = (await tag.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + 420, b.y + 10, { steps: 8 });
  await page.mouse.up();
  await expect(tag).not.toHaveAttribute("aria-valuenow", before!);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(tag).toHaveAttribute("aria-valuenow", before!);
  await expect(figure(page, "Lowest point")).toHaveText("$11,090");
  expect(errors).toEqual([]);
});

test("import the sample file, then the same file again brings in nothing new", async ({ page }) => {
  await page.goto("/demo/imports");
  await page.getByRole("button", { name: "Try the sample file" }).click();
  await expect(page.getByText("6 rows will import.")).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download rejected" }).click()]);
  expect(readFileSync(await file.path(), "utf8")).toContain("No amount");
  await page.getByRole("button", { name: "Import 6 rows" }).click();
  await expect(page.getByText("6 rows are in.")).toBeVisible();
  await page.getByRole("button", { name: "Try the sample file" }).click();
  await expect(page.getByText("0 rows will import.")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Remove sample-chequing.csv" }).click();
  await page.getByRole("button", { name: "Yes, remove 6 rows" }).click();
  await expect(page.getByRole("button", { name: "Remove sample-chequing.csv" })).toHaveCount(0);
  await page.locator("input[type=file]").setInputFiles({ name: "x.csv", mimeType: "text/csv", buffer: Buffer.from("%PDF-1.7") });
  await expect(page.getByText("This is not a CSV file.")).toBeVisible();
});

test("add a bill, record a payment, and see neither counted twice", async ({ page }) => {
  await page.goto("/demo/cash-items");
  await page.getByRole("button", { name: "Add an item" }).click();
  await page.getByLabel("What is it?").selectOption("bill");
  await page.getByRole("button", { name: "Add it" }).click();
  await expect(page.getByText("Give it a name.")).toBeVisible();
  await page.getByLabel("Name", { exact: true }).fill("New ladder");
  await page.getByLabel("Amount", { exact: true }).fill("1,000");
  await page.getByRole("button", { name: "Add it" }).click();
  await page.getByRole("link", { name: "Overview" }).click();
  await expect(figure(page, "Lowest point")).toHaveText("$10,090");
  await page.getByRole("link", { name: "Cash items" }).click();
  await page.getByRole("button", { name: "Paid it New ladder" }).click();
  await page.getByRole("button", { name: "Record it" }).click();
  await page.getByRole("link", { name: "Overview" }).click();
  await expect(figure(page, "Cash today")).toHaveText("$23,000");
  await expect(figure(page, "Lowest point")).toHaveText("$10,090");
  await page.getByRole("link", { name: "Cash items" }).click();
  await page.getByRole("button", { name: /Paid or cancelled/ }).click();
  await page.getByRole("button", { name: "New ladder", exact: true }).click();
  await page.getByRole("button", { name: /Take back/ }).click();
  await page.getByRole("link", { name: "Overview" }).click();
  await expect(figure(page, "Cash today")).toHaveText("$24,000");
});

test("a scenario never changes the base forecast", async ({ page }) => {
  await page.goto("/demo/scenarios");
  const base = page.getByRole("row", { name: /Base forecast/ }), was = await base.innerText();
  await page.getByRole("slider", { name: /Invoices are paid/ }).fill("60");
  await expect(page.getByText("60 days late")).toBeVisible();
  expect(await base.innerText()).toBe(was);
  await page.getByRole("button", { name: "Save this version" }).click();
  await expect(page.getByText(/Version 1,/)).toBeVisible();
});

test("the landing page leads into the demo", async ({ page }) => {
  const errors = listen(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Open the demo" }).click();
  await expect(page).toHaveURL(/demo\/overview/);
  expect((await page.goto("/demo/nothing"))!.status()).toBe(404);
  expect(errors.filter(e => !e.includes("404"))).toEqual([]);
});
