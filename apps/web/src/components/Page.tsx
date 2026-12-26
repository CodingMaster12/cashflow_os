import { ViewTransition, type ReactNode } from "react";

/** One page inside the app. Moving between stages wipes from one to the next. */
export const Page = ({ tint, children }: { tint: "blush" | "butter" | "aqua" | "lilac" | "sky" | "mint" | "white"; children: ReactNode }) => (
  <ViewTransition enter="page-in" exit="page-out" default="none"><main id="main" className="page" data-tint={tint}>{children}</main></ViewTransition>
);
