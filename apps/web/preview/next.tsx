/** Stand-ins for the few Next.js pieces the landing page and demo use, so they can run as one file. */
import { useSyncExternalStore, type AnchorHTMLAttributes } from "react";

const names = ["overview", "forecast", "transactions", "cash-items", "scenarios", "insights", "imports", "settings", "audit-log"];
// "settings" is a reserved name on the host page, so every screen gets a prefix.
const fromHash = () => { const k = location.hash.slice(6); return location.hash.startsWith("#demo-") && names.includes(k) ? `/demo/${k}` : "/"; };
let url = fromHash();
const heard = new Set<() => void>();
export function go(to: string) {
  url = to;
  history.replaceState(null, "", to.startsWith("/demo/") ? `#demo-${to.slice(6).split("?")[0]}` : "#site");
  heard.forEach(f => f());
  scrollTo(0, 0);
}
const useUrl = () => useSyncExternalStore(f => { heard.add(f); return () => { heard.delete(f); }; }, () => url);
export const usePathname = () => useUrl().split("?")[0];
export const useSearchParams = () => new URLSearchParams(useUrl().split("?")[1]);
export default function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a href={href} {...rest} onClick={e => { onClick?.(e); e.preventDefault(); go(href); }} />;
}
export const useLinkStatus = () => ({ pending: false });
