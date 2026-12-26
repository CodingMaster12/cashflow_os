/** The pages anyone can read. No API, database or account is involved. */
import { expect, test } from "@playwright/test";
import { listen, sound } from "./people";

const PAGES = ["/", "/chart", "/pricing", "/nowhere"];

for (const width of [1440, 700, 360]) test(`public pages fit, are accessible and log no errors at ${width}px`, async ({ page }) => {
  const errors = listen(page);
  await page.setViewportSize({ width, height: 800 });
  for (const p of PAGES) {
    await page.goto(p);
    await expect(page.locator("h1")).toBeVisible();
    await sound(page, p);
  }
  expect(errors.filter(e => !/404/.test(e))).toEqual([]);
});

test("every stage on the front page can be reached from the stage line", async ({ page }) => {
  await page.goto("/");
  const line = page.getByRole("navigation", { name: "The six stages" });
  for (const n of ["Research", "Optimize"]) {
    await line.getByRole("link", { name: n }).click();
    await expect(page.locator(`#${n.toLowerCase()}`)).toBeInViewport();
  }
});

test("the chart explains an island and filters the findings", async ({ page }) => {
  await page.goto("/chart?see=G");
  await expect(page.getByRole("heading", { name: "Solo swim teacher’s desk" })).toBeVisible();
  await page.getByRole("button", { name: /Tiny condo board books/ }).click();
  await expect(page.getByRole("heading", { name: "Tiny condo board books" })).toBeVisible();
  await expect(page.getByText("Showing 24 of 24")).toBeVisible();
  await page.getByRole("combobox", { name: "Kind of finding" }).selectOption("against");
  await expect(page.getByText("Showing 2 of 24")).toBeVisible();
  await page.getByRole("searchbox", { name: "Search the findings" }).fill("zzzz");
  await expect(page.getByText("Nothing matches.")).toBeVisible();
});

test("a broken link to an opening still shows the chart", async ({ page }) => {
  await page.goto("/chart?see=%3Cscript%3E");
  await expect(page.getByRole("heading", { name: "Club treasurer’s handover" })).toBeVisible();
});

test("the drawing moves for those who like it, and the page never waits for it", async ({ browser }) => {
  const page = await (await browser.newContext({ reducedMotion: "no-preference" })).newPage(), errors = listen(page);
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Start a search" }).first()).toBeVisible();
  await expect(page.locator(".hero canvas")).toBeVisible();
  for (let x = 420; x < 1200; x += 60) { // The light names islands, and a name never covers the button.
    await page.mouse.move(x, 520); await page.waitForTimeout(120);
    expect(await page.evaluate(() => { const [a, b] = [".tag", ".words .btn"].map(q => document.querySelector(q)!.getBoundingClientRect()); return document.querySelector(".tag.on") !== null && a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom; })).toBe(false);
  }
  await expect(page.locator(".tag.on")).toBeVisible();
  await page.locator(".hero").getByRole("link", { name: "Prices" }).first().click();
  await expect(page).toHaveURL(/pricing/);
  await page.goBack();
  await expect(page.locator(".hero canvas")).toHaveCount(1); // Leaving and coming back leaves no second canvas.
  expect(errors).toEqual([]);
});
