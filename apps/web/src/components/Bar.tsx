"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./ui";

export function Bar() {
  const path = usePathname();
  return (
    <header className="bar"><Logo href="/app" /><nav aria-label="Account">{[["/app", "Today"], ["/app/history", "History"], ["/app/settings", "Settings"]].map(([href, n]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{n}</Link>)}</nav></header>
  );
}
