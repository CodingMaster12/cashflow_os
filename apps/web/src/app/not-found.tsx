import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen grid content-center justify-items-start gap-5 bg-amber p-[var(--gut)]">
      <h1 className="text-5xl">Nothing on this page.</h1>
      <p>The address may be mistyped, or the page moved.</p>
      <Link className="btn" href="/">Go home</Link>
    </main>
  );
}
