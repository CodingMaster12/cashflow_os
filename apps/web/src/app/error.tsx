"use client";
export default function Failed({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="min-h-screen grid content-center justify-items-start gap-5 bg-red p-[var(--gut)]">
      <h1 className="text-5xl">That did not work.</h1>
      <p className="max-w-prose">Something failed on our side. Your saved records are not affected.{error.digest ? ` Reference ${error.digest}.` : ""}</p>
      <button className="btn" onClick={reset}>Try again</button>
    </main>
  );
}
