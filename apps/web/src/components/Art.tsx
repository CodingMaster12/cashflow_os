"use client";
import { useEffect, useRef } from "react";
import type { Spot } from "@/art/engrave";

type Props = { scene: "dawn" | "lens" | "slip"; label: string; onLight?: (k: number, spot?: Spot) => void };

/** One engraved picture. The drawing code loads after the page is readable, and stops while off screen. */
export function Art({ scene, label, onLight }: Props) {
  const box = useRef<HTMLDivElement>(null), tell = useRef(onLight);
  useEffect(() => { tell.current = onLight; });
  useEffect(() => {
    const home = box.current!, canvas = document.createElement("canvas");
    let stop = () => {}, gone = false;
    canvas.ariaHidden = "true";
    home.append(canvas);
    Promise.all([import("@/art/engrave"), import("@/art/scenes")]).then(([{ engraving }, scenes]) => {
      if (gone) return;
      const s = engraving(canvas, scenes[scene], { moves: scene === "dawn" ? scenes.dawnMoves : undefined, follow: home.closest<HTMLElement>("[data-follow]") ?? canvas, onLight: (k, p) => tell.current?.(k, p) });
      stop = () => s?.stop();
    }).catch(() => canvas.classList.add("no-gl"));
    return () => { gone = true; stop(); canvas.remove(); };
  }, [scene]);
  return <div ref={box} className="art" role="img" aria-label={label} />;
}
