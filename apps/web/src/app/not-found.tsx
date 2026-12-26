import Link from "next/link";

export default function NotFound() {
  return <main id="main" className="page alone" data-tint="aqua"><h1 className="h">Open water. <b>Nothing here.</b></h1><p className="lead">The address may be mistyped, or the page moved.</p><Link className="btn" href="/">Go home</Link></main>;
}
