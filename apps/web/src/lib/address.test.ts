import { expect, test } from "vitest";
import { mainAddress } from "./address";

const live = { SITE_URL: "https://books.example.com", VERCEL_ENV: "production" };
const at = (host: string | null, env: Partial<Record<string, string>> = live) => mainAddress(`https://${host}/login?next=%2Fapp`, host, env)?.href ?? null;

test("another address of the live site goes to the main one and keeps the page", () => {
  expect(at("books-abc123-team.vercel.app")).toBe("https://books.example.com/login?next=%2Fapp");
});

test("a path that looks like another site stays on ours", () => {
  expect(mainAddress("https://x.vercel.app//evil.example/a", "x.vercel.app", live)?.host).toBe("books.example.com");
});

test("the main address, previews and local runs are left alone", () => {
  expect(at("books.example.com")).toBeNull();
  expect(at("Books.Example.com")).toBeNull();
  expect(at("preview.vercel.app", { ...live, VERCEL_ENV: "preview" })).toBeNull();
  expect(at("localhost:3000", { SITE_URL: "http://localhost:3000" })).toBeNull();
  expect(at("a.vercel.app", { VERCEL_ENV: "production" })).toBeNull();
  expect(at(null)).toBeNull();
});
