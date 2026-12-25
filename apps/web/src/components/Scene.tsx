import type { ReactNode } from "react";
import { Water } from "./Water";
import { Mark } from "./ui";
import type { Tone } from "@/lib/options";

export function Scene({ children, tone = "healthy" }: { children: ReactNode; tone?: Tone }) {
  return (
    <>
      <Water tone={tone} person />
      <header className="nav"><Mark /></header>
      <main className="scenebox"><div className="card">{children}</div></main>
    </>
  );
}
