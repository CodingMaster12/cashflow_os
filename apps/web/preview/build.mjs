/** Packs the landing page and demo into one HTML file. Run "npm run build" first, for the styles. */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { build } from "vite";

const here = import.meta.dirname, root = path.join(here, ".."), out = process.argv[2];
if (!out) throw new Error("Say where to write it: node preview/build.mjs out.html");
const next = path.join(here, "next.tsx");
const result = await build({
  configFile: false, root, logLevel: "error", publicDir: false,
  resolve: { alias: { "next/link": next, "next/navigation": next, "@": path.join(root, "src") } },
  define: { "process.env.NODE_ENV": '"production"' },
  build: { write: false, lib: { entry: path.join(here, "main.tsx"), formats: ["iife"], name: "CashFlow" } },
});
const js = [result].flat()[0].output[0].code.replaceAll("</script", "<\\/script");
const chunks = path.join(root, ".next/static/chunks"), font = n => `data:font/woff2;base64,${readFileSync(path.join(root, "public/fonts", n)).toString("base64")}`;
const css = readdirSync(chunks).filter(f => f.endsWith(".css")).map(f => readFileSync(path.join(chunks, f), "utf8")).join("\n").replace(/url\("?\/fonts\/([\w.]+)"?\)/g, (_, n) => `url(${font(n)})`);
if (css.includes("/fonts/")) throw new Error("A font was not packed.");
writeFileSync(out, `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>CashFlow OS working preview</title>
<meta name="claude:search" content="A clickable preview of CashFlow OS, a 13-week cash forecast app for Ontario trades businesses. Drag invoices between weeks, import a bank CSV, compare scenarios and see an audit log, all on made-up sample data. Bold flat green, amber and red with an animated halftone tradesperson standing in water that shows the cash level.">
<meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head>
<body><div id="root"></div><script>${js}</script></body></html>
`);
