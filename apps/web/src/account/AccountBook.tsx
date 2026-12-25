"use client";
import { unstable_rethrow, useRouter } from "next/navigation";
import { startTransition, useEffect, useMemo, useOptimistic, useRef, useState, type ReactNode } from "react";
import { saveChange, undoChange, type Saved } from "@/app/actions/book";
import { money, signed, STATUS } from "@/book/bits";
import { apply, type Command, Refused, say } from "@/book/commands";
import { type Book, BookProvider, type Done } from "@/book/context";
import { Shell } from "@/book/Shell";
import type { Business } from "@/lib/api";
import { type RawBook, toData } from "./data";
import { farFor } from "./far";

const LOST = "We could not save that. Check your connection, reload the page and try again.";
/** Changes to thousands of rows are not guessed at. The screen waits for the server's answer. */
const guessable = (c: Command) => c.do !== "import" && c.do !== "import.remove";

/**
 * A real business. The server holds the truth and works out the forecast. While a change is on its way, the
 * screens show our best guess of it, and drop the guess the moment the real answer lands or is refused.
 */
export function AccountBook({ biz, book, activity, top, children }: { biz: Business; book: RawBook; activity: Book["activity"]; top: ReactNode; children: ReactNode }) {
  const router = useRouter(), today = book.today, saved = useMemo(() => toData(book, biz), [book, biz]), far = useMemo(() => farFor(biz.id), [biz.id]);
  const [data, guess] = useOptimistic(saved, (d, c: Command) => { try { return apply(d, c, today); } catch { return d; } });
  const [toast, setToast] = useState<(NonNullable<Book["toast"]> & { change?: string }) | null>(null), seen = useRef(0);
  const notify = (t: Omit<NonNullable<typeof toast>, "id">) => setToast(was => ({ ...t, id: (was?.id ?? 0) + 1 + Math.random() }));

  // Someone else may have changed things while this tab was in the background, and "today" moves on.
  useEffect(() => { seen.current = Date.now(); }, [book]);
  useEffect(() => {
    const back = () => { if (document.visibilityState === "visible" && Date.now() - seen.current > 60000) { seen.current = Date.now(); startTransition(() => router.refresh()); } };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [router]);

  const send = (ask: () => Promise<Saved>, c?: Command) => new Promise<Saved>(resolve => startTransition(async () => {
    if (c && guessable(c)) guess(c);
    let r: Saved;
    try { r = await ask(); } catch (e) { resolve({ ok: false, error: LOST }); unstable_rethrow(e); r = { ok: false, error: LOST }; }
    resolve(r);
  }));
  const run = async (c: Command, quiet?: boolean): Promise<Done> => {
    let text = "", r: Saved;
    try { text = say(data, c, { money, signed, status: STATUS }); if (guessable(c)) apply(data, c, today); r = await send(() => saveChange(biz.id, c), c); }
    catch (e) { if (!(e instanceof Refused)) throw e; r = { ok: false, error: e.message }; }
    if (r.ok) notify({ text: c.do === "import" && r.accepted !== undefined ? `imported ${r.accepted} ${r.accepted === 1 ? "row" : "rows"} from ${c.batch.filename}` : text, undo: c.do !== "import.remove", change: r.change });
    else if (!quiet) notify({ text: r.error, undo: false, bad: true });
    return r;
  };
  const undo = async () => {
    if (!toast?.change || toast.busy) return;
    setToast({ ...toast, busy: true });
    const { change } = toast, r = await send(() => undoChange(biz.id, change));
    notify(r.ok ? { text: "Undone", undo: false } : { text: r.error, undo: false, bad: true });
  };
  const hush = (id: number) => setToast(t => (t?.id === id && !t.busy ? null : t));
  return <BookProvider value={{ data, today, base: "/app", canEdit: biz.role !== "viewer", sample: false, activity, run, toast, undo: () => void undo(), hush, far }}><Shell top={top}>{children}</Shell></BookProvider>;
}
