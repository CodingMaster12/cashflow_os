import type { CSSProperties } from "react";
import { Rail, Top } from "@/components/Shell";
import { getBusiness } from "@/lib/api";
import { STATE_COLOUR, toneOf } from "@/lib/options";

export default async function Layout({ children }: LayoutProps<"/app">) {
  const { me, biz } = await getBusiness(), tone = toneOf(biz.opening.amount, biz.over_reserve);
  return (
    <div className="shell bg-page" data-state={tone} style={{ "--st": STATE_COLOUR[tone] } as CSSProperties}>
      <a href="#main" className="sr-only focus:not-sr-only">Skip to content</a>
      <Rail />
      <div className="work w-full"><Top me={me} biz={biz} /><main id="main">{children}</main></div>
    </div>
  );
}
