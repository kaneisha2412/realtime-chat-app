import Link from 'next/link';

export default function NotFound() {
  return <main className="splash"><div className="brand-mark">R</div><h1>That conversation wandered off.</h1><Link className="button primary" href="/">Return to Relay</Link></main>;
}
