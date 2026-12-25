import { createRoot } from "react-dom/client";
import { DemoShell } from "@/demo/Shell";
import { Audit } from "@/demo/screens/Audit";
import { CashItems } from "@/demo/screens/CashItems";
import { Forecast } from "@/demo/screens/Forecast";
import { Imports } from "@/demo/screens/Imports";
import { Insights } from "@/demo/screens/Insights";
import { Overview } from "@/demo/screens/Overview";
import { Scenarios } from "@/demo/screens/Scenarios";
import { Settings } from "@/demo/screens/Settings";
import { Transactions } from "@/demo/screens/Transactions";
import { Landing } from "@/landing/Landing";
import { usePathname } from "./next";

const SCREENS: Record<string, () => React.ReactNode> = { overview: Overview, forecast: Forecast, transactions: Transactions, "cash-items": CashItems, scenarios: Scenarios, insights: Insights, imports: Imports, settings: Settings, "audit-log": Audit };
function App() {
  const path = usePathname(), Screen = SCREENS[path.slice(6)];
  return Screen ? <DemoShell accounts={false}><Screen key={path} /></DemoShell> : <Landing accounts={false} />;
}
// The host page blocks downloads and printing, so say so instead of doing nothing.
document.addEventListener("click", e => {
  const b = (e.target as Element).closest("button");
  if (!b || !/^(Export CSV|Download|Print or save|Get a blank|\d+ rejected, download)/.test(b.textContent ?? "")) return;
  e.stopPropagation();
  const note = document.createElement("div");
  note.className = "toast"; note.role = "status"; note.textContent = "Files and printing are off in this preview. They work on the real site.";
  document.body.append(note); setTimeout(() => note.remove(), 4000);
}, true);
createRoot(document.getElementById("root")!).render(<App />);
