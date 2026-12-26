"use client";
export default function Failed({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="page alone" data-tint="blush"><h1 className="h">That did <b>not work.</b></h1>
      <p className="lead">Something failed on our side. Your saved work is not affected.{error.digest ? ` Reference ${error.digest}.` : ""}</p><button className="btn" onClick={reset}>Try again</button></main>
  );
}
