'use client';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="splash"><div className="brand-mark">R</div><h1>Relay hit a snag.</h1><button className="button primary" onClick={reset}>Try again</button></main>;
}
