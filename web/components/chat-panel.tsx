'use client';

import { Hash, Info, Search, Users } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Composer } from './composer';
import { MessageRow } from './message-row';
import { groupDay } from '@/lib/format';
import type { Message, User } from '@/lib/types';
import type { Target } from './workspace-sidebar';

export function ChatPanel({ target, user, messages, loading, onlineIds, typingNames, onSend, onTyping, onSearch, onReact, onEdit, onDelete }: {
  target: Target; user: User; messages: Message[]; loading: boolean; onlineIds: Set<string>; typingNames: string[];
  onSend: (text: string) => void; onTyping: (typing: boolean) => void; onSearch: () => void;
  onReact: (messageId: string, emoji: string) => void; onEdit: (message: Message) => void; onDelete: (messageId: string) => void;
}) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length, target.id]);
  let day = '';
  return <main className="chat-panel">
    <header className="chat-header">
      <div className="channel-title"><span>{target.type === 'channel' ? <Hash size={20} /> : <Users size={20} />}</span><div><h1>{target.name}</h1><p>{target.description}</p></div></div>
      <div className="chat-header-actions"><button onClick={onSearch}><Search size={18} /><span>Search</span></button><button aria-label="Conversation details"><Info size={19} /></button></div>
    </header>
    <section className="message-list" aria-live="polite">
      {loading ? <div className="message-skeletons">{[1,2,3,4].map((item) => <div key={item}><i /><span /></div>)}</div> : messages.length === 0 ? <div className="empty-channel"><span>{target.type === 'channel' ? <Hash size={25} /> : <Users size={25} />}</span><h2>This is the start of {target.name}.</h2><p>Send the first message and give the conversation somewhere to go.</p></div> : messages.map((message) => {
        const nextDay = groupDay(message.createdAt); const divider = nextDay !== day; day = nextDay;
        return <div key={message.id}>{divider && <div className="day-divider"><span>{nextDay}</span></div>}<MessageRow message={message} currentUserId={user.id} online={onlineIds.has(message.author.id)} onReact={onReact} onEdit={onEdit} onDelete={onDelete} /></div>;
      })}
      <div ref={end} />
    </section>
    <div className="typing-line">{typingNames.length > 0 ? `${typingNames.join(', ')} ${typingNames.length === 1 ? 'is' : 'are'} typing…` : '\u00a0'}</div>
    <Composer destination={target.type === 'channel' ? `#${target.name}` : target.name} onSend={onSend} onTyping={onTyping} />
  </main>;
}
