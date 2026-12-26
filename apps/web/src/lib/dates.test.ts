import { expect, it } from "vitest";
import { showDay, showMoment } from "./dates";

it("shows a stored day as that day, wherever the reader is", () => {
  expect(showDay("2026-12-26")).toBe("Dec 26, 2026");
  expect(showDay("2026-12-26T23:59:00Z")).toBe("Dec 26, 2026");
});
it("shows a moment in the reader's own time", () => {
  expect(showMoment("2026-12-26T02:46:00Z", "America/Toronto")).toMatch(/Dec 25/);
  expect(showMoment("2026-12-26T02:46:00Z", "UTC")).toMatch(/Dec 26/);
});
