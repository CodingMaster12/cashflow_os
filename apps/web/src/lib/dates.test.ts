import { expect, it } from "vitest";
import { todayIn } from "./dates";

it("gives the date in the business's own time zone", () => {
  const lateEvening = new Date("2026-12-26T02:46:00Z");
  expect(todayIn("America/Toronto", lateEvening)).toBe("2026-12-25");
  expect(todayIn("UTC", lateEvening)).toBe("2026-12-26");
  expect(todayIn("America/St_Johns", new Date("2026-12-26T03:45:00Z"))).toBe("2026-12-26");
  expect(todayIn("America/Toronto", new Date("2026-12-26T03:45:00Z"))).toBe("2026-12-25");
});
