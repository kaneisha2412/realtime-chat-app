'use client';

import { useState } from 'react';
import { ArrowRight, MessageCircleMore, Radio, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import type { User } from '@/lib/types';

export function AuthView({ onAuthenticated }: { onAuthenticated: (user: User) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(formData: FormData) {
    setLoading(true); setError('');
    const payload = Object.fromEntries(formData.entries());
    try {
      const result = await api<{ user: User }>(`/auth/${mode}`, { method: 'POST', body: JSON.stringify(payload) });
      onAuthenticated(result.user);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not continue.');
    } finally { setLoading(false); }
  }

  async function exploreAsGuest() {
    setLoading(true); setError('');
    try {
      const result = await api<{ user: User }>('/auth/guest', { method: 'POST' });
      onAuthenticated(result.user);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not open the guest workspace.');
    } finally { setLoading(false); }
  }

  return <main className="auth-layout">
    <section className="auth-story">
      <div className="auth-brand"><span className="brand-mark">R</span><span>Relay</span></div>
      <div className="story-copy">
        <span className="eyebrow"><Radio size={14} /> Live collaboration, without the noise</span>
        <h1>Make space for<br /><em>better work.</em></h1>
        <p>Channels, direct conversations and decisions—kept beautifully in sync for the whole team.</p>
        <div className="feature-grid">
          <div><MessageCircleMore /><span><b>Real-time by default</b><small>Optimistic messages, presence and typing</small></span></div>
          <div><Search /><span><b>Find the decision</b><small>Workspace-wide conversation search</small></span></div>
          <div><ShieldCheck /><span><b>Built for trust</b><small>Secure sessions and role-based access</small></span></div>
        </div>
      </div>
      <p className="story-foot">Production portfolio build · Next.js · TypeScript · PostgreSQL · Socket.io</p>
    </section>
    <section className="auth-panel">
      <form action={submit} className="auth-card">
        <div className="auth-heading"><span className="mobile-brand"><span className="brand-mark">R</span>Relay</span><h2>{mode === 'login' ? 'Welcome back' : 'Create your workspace'}</h2><p>{mode === 'login' ? 'Pick up where your team left off.' : 'Your team’s calmer place to collaborate.'}</p></div>
        {mode === 'register' && <div className="form-row"><label>Display name<input name="displayName" placeholder="Kaneisha Chibber" autoComplete="name" required /></label><label>Username<input name="username" placeholder="kaneisha" autoComplete="username" required /></label></div>}
        <label>Email address<input type="email" name="email" placeholder="you@company.com" autoComplete="email" required /></label>
        <label>Password<input type="password" name="password" placeholder="At least 8 characters" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={8} required /></label>
        {error && <p className="form-error">{error}</p>}
        <button className="button primary wide" disabled={loading}>{loading ? 'Opening Relay…' : mode === 'login' ? 'Sign in to Relay' : 'Create account'}<ArrowRight size={17} /></button>
        {mode === 'login' && <button type="button" className="guest-access" onClick={exploreAsGuest} disabled={loading}><Sparkles size={15} /> Explore a private 24-hour guest workspace</button>}
        <p className="auth-switch">{mode === 'login' ? 'New to Relay?' : 'Already have an account?'} <button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>{mode === 'login' ? 'Create an account' : 'Sign in'}</button></p>
      </form>
    </section>
  </main>;
}
