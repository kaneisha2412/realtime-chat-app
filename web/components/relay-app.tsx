'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Hash, Search } from 'lucide-react';
import { io, type Socket } from 'socket.io-client';
import { AuthView } from './auth-view';
import { ChatPanel } from './chat-panel';
import { Modal } from './modal';
import { type Target, WorkspaceSidebar } from './workspace-sidebar';
import { api, API_URL } from '@/lib/api';
import type { Channel, Member, Message, User, Workspace } from '@/lib/types';

type Dialog = null | 'channel' | 'member' | 'search' | 'edit';

export function RelayApp() {
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspaceId, setWorkspaceId] = useState('');
  const [target, setTarget] = useState<Target | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadedTargetId, setLoadedTargetId] = useState('');
  const [online, setOnline] = useState<User[]>([]);
  const [typing, setTyping] = useState<Map<string, string>>(new Map());
  const [dialog, setDialog] = useState<Dialog>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [searchResults, setSearchResults] = useState<Message[]>([]);
  const [notice, setNotice] = useState('');
  const socketRef = useRef<Socket | null>(null);
  const targetRef = useRef<Target | null>(null);
  useEffect(() => { targetRef.current = target; }, [target]);

  const workspace = workspaces.find((item) => item.id === workspaceId) ?? workspaces[0];
  const onlineIds = useMemo(() => new Set(online.map((item) => item.id)), [online]);

  const loadWorkspaces = useCallback(async () => {
    const result = await api<{ workspaces: Workspace[] }>('/workspaces');
    setWorkspaces(result.workspaces);
    setWorkspaceId((current) => current || result.workspaces[0]?.id || '');
    setTarget((current) => current ?? (result.workspaces[0]?.channels[0] ? channelTarget(result.workspaces[0].channels[0]) : null));
  }, []);

  useEffect(() => {
    api<{ user: User }>('/auth/me').then(({ user: current }) => { setUser(current); return loadWorkspaces(); }).catch(() => setUser(null)).finally(() => setBooting(false));
  }, [loadWorkspaces]);

  useEffect(() => {
    if (!user) return;
    const socket = io(API_URL, { withCredentials: true });
    socketRef.current = socket;
    socket.on('presence:updated', setOnline);
    socket.on('message:new', (incoming: Message) => {
      const active = targetRef.current;
      if (!active || (active.type === 'channel' ? incoming.channelId !== active.id : incoming.conversationId !== active.id)) return;
      setMessages((current) => {
        const optimistic = incoming.clientId ? current.findIndex((message) => message.clientId === incoming.clientId) : -1;
        if (optimistic >= 0) { const next = [...current]; next[optimistic] = incoming; return next; }
        return current.some((message) => message.id === incoming.id) ? current : [...current, incoming];
      });
    });
    socket.on('message:updated', (updated: Message) => setMessages((current) => current.map((message) => message.id === updated.id ? updated : message)));
    socket.on('typing:updated', ({ user: actor, isTyping }: { user: User; isTyping: boolean }) => setTyping((current) => {
      const next = new Map(current); if (isTyping) next.set(actor.id, actor.displayName); else next.delete(actor.id); return next;
    }));
    socket.on('app:error', ({ message }: { message: string }) => setNotice(message));
    return () => { socket.disconnect(); socketRef.current = null; };
  }, [user]);

  useEffect(() => {
    if (!target || !user) return;
    const path = target.type === 'channel' ? `/channels/${target.id}/messages` : `/conversations/${target.id}/messages`;
    api<{ messages: Message[] }>(path).then((result) => { setMessages(result.messages); setLoadedTargetId(target.id); }).catch((error) => setNotice(error.message));
    socketRef.current?.emit(target.type === 'channel' ? 'channel:join' : 'conversation:join', target.type === 'channel' ? { channelId: target.id } : { conversationId: target.id });
  }, [target, user]);

  function authenticated(current: User) { setUser(current); setBooting(true); loadWorkspaces().finally(() => setBooting(false)); }
  function selectWorkspace(next: Workspace) { setWorkspaceId(next.id); if (next.channels[0]) setTarget(channelTarget(next.channels[0])); }

  async function directMessage(member: Member) {
    if (!workspace) return;
    try {
      const result = await api<{ conversation: { id: string } }>(`/workspaces/${workspace.id}/conversations`, { method: 'POST', body: JSON.stringify({ username: member.username }) });
      setTarget({ type: 'conversation', id: result.conversation.id, name: member.displayName, description: `Direct conversation with @${member.username}` });
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not open the conversation.'); }
  }

  function send(text: string) {
    if (!target || !user) return;
    const clientId = crypto.randomUUID();
    const optimistic: Message = { id: `local-${clientId}`, clientId, text, author: user, channelId: target.type === 'channel' ? target.id : null, conversationId: target.type === 'conversation' ? target.id : null, createdAt: new Date().toISOString(), editedAt: null, deletedAt: null, reactions: [], readBy: [user.id], sending: true };
    setMessages((current) => [...current, optimistic]);
    socketRef.current?.emit('message:send', { text, clientId, channelId: target.type === 'channel' ? target.id : undefined, conversationId: target.type === 'conversation' ? target.id : undefined });
  }

  function sendTyping(isTyping: boolean) {
    if (!target) return;
    socketRef.current?.emit(isTyping ? 'typing:start' : 'typing:stop', target.type === 'channel' ? { channelId: target.id } : { conversationId: target.id });
  }

  async function react(messageId: string, emoji: string) {
    const result = await api<{ message: Message }>(`/messages/${messageId}/reactions`, { method: 'POST', body: JSON.stringify({ emoji }) });
    setMessages((current) => current.map((item) => item.id === messageId ? result.message : item));
  }
  function startEdit(message: Message) { setEditing(message); setDialog('edit'); }
  async function remove(messageId: string) {
    if (!confirm('Delete this message?')) return;
    const result = await api<{ message: Message }>(`/messages/${messageId}`, { method: 'DELETE' });
    setMessages((current) => current.map((item) => item.id === messageId ? result.message : item));
  }

  async function logout() { await api('/auth/logout', { method: 'POST' }); socketRef.current?.disconnect(); setUser(null); setWorkspaces([]); setTarget(null); }

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setDialog('search'); } };
    window.addEventListener('keydown', shortcut); return () => window.removeEventListener('keydown', shortcut);
  }, []);

  if (booting) return <main className="splash"><div className="brand-mark">R</div><p>Opening your workspace…</p></main>;
  if (!user) return <AuthView onAuthenticated={authenticated} />;
  if (!workspace || !target) return <main className="splash"><div className="brand-mark">R</div><h1>Your workspace is ready for a channel.</h1></main>;

  return <div className="relay-shell">
    <WorkspaceSidebar user={user} workspace={workspace} workspaces={workspaces} active={target} onlineIds={onlineIds} onSelectWorkspace={selectWorkspace} onSelectChannel={(channel) => setTarget(channelTarget(channel))} onDirectMessage={directMessage} onSearch={() => setDialog('search')} onCreateChannel={() => setDialog('channel')} onAddMember={() => setDialog('member')} onLogout={logout} />
    <ChatPanel target={target} user={user} messages={messages} loading={loadedTargetId !== target.id} onlineIds={onlineIds} typingNames={[...typing.values()]} onSend={send} onTyping={sendTyping} onSearch={() => setDialog('search')} onReact={react} onEdit={startEdit} onDelete={remove} />
    {notice && <button className="toast" onClick={() => setNotice('')}>{notice}<span>×</span></button>}
    {dialog === 'channel' && <FormModal title="Create a channel" submitLabel="Create channel" onClose={() => setDialog(null)} onSubmit={async (form) => {
      const result = await api<{ channel: Channel }>(`/workspaces/${workspace.id}/channels`, { method: 'POST', body: JSON.stringify({ name: form.get('name'), description: form.get('description') }) });
      await loadWorkspaces(); setTarget(channelTarget(result.channel)); setDialog(null);
    }}><label>Channel name<input name="name" placeholder="customer-success" required /></label><label>Description<input name="description" placeholder="What belongs in this channel?" /></label></FormModal>}
    {dialog === 'member' && <FormModal title="Add a teammate" submitLabel="Add to workspace" onClose={() => setDialog(null)} onSubmit={async (form) => {
      await api(`/workspaces/${workspace.id}/members`, { method: 'POST', body: JSON.stringify({ username: form.get('username') }) }); await loadWorkspaces(); setDialog(null);
    }}><label>Relay username<input name="username" placeholder="maya" required /></label><p className="form-help">They need a Relay account before you can add them.</p></FormModal>}
    {dialog === 'edit' && editing && <FormModal title="Edit message" submitLabel="Save changes" onClose={() => setDialog(null)} onSubmit={async (form) => {
      const result = await api<{ message: Message }>(`/messages/${editing.id}`, { method: 'PATCH', body: JSON.stringify({ text: form.get('text') }) }); setMessages((current) => current.map((item) => item.id === editing.id ? result.message : item)); setDialog(null);
    }}><label>Message<textarea name="text" defaultValue={editing.text} rows={5} required /></label></FormModal>}
    {dialog === 'search' && <Modal title="Search conversations" onClose={() => setDialog(null)}><form className="search-form" onSubmit={async (event) => {
      event.preventDefault(); const query = new FormData(event.currentTarget).get('q'); const result = await api<{ messages: Message[] }>(`/workspaces/${workspace.id}/search?q=${encodeURIComponent(String(query))}`); setSearchResults(result.messages);
    }}><Search size={18} /><input name="q" autoFocus placeholder="Search messages…" minLength={2} /><button className="button primary">Search</button></form><div className="search-results">{searchResults.map((message) => <button key={message.id} onClick={() => {
      if (message.channelId) { const channel = workspace.channels.find((item) => item.id === message.channelId); if (channel) setTarget(channelTarget(channel)); } setDialog(null);
    }}><span><Hash size={14} />{message.author.displayName}</span><p>{message.text}</p></button>)}{searchResults.length === 0 && <p className="search-empty">Search across every channel and direct conversation you can access.</p>}</div></Modal>}
  </div>;
}

function channelTarget(channel: Channel): Target { return { type: 'channel', id: channel.id, name: channel.name, description: channel.description }; }

function FormModal({ title, submitLabel, children, onClose, onSubmit }: { title: string; submitLabel: string; children: React.ReactNode; onClose: () => void; onSubmit: (form: FormData) => Promise<void> }) {
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  return <Modal title={title} onClose={onClose}><form className="modal-form" action={async (form) => { setBusy(true); setError(''); try { await onSubmit(form); } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not save.'); } finally { setBusy(false); } }}>{children}{error && <p className="form-error">{error}</p>}<div className="modal-actions"><button type="button" className="button ghost" onClick={onClose}>Cancel</button><button className="button primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button></div></form></Modal>;
}
