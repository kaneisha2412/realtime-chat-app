'use client';

import { CheckCheck, MoreHorizontal, Pencil, SmilePlus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Avatar } from './avatar';
import { formatMessageTime } from '@/lib/format';
import type { Message } from '@/lib/types';

const quickEmoji = ['👍', '❤️', '🎉', '👀'];

export function MessageRow({ message, currentUserId, online, onReact, onEdit, onDelete }: {
  message: Message; currentUserId: string; online: boolean;
  onReact: (messageId: string, emoji: string) => void; onEdit: (message: Message) => void; onDelete: (messageId: string) => void;
}) {
  const [menu, setMenu] = useState(false);
  const mine = message.author.id === currentUserId;
  return <article className={`message-row ${message.sending ? 'sending' : ''}`}>
    <Avatar name={message.author.displayName} online={online} />
    <div className="message-content">
      <div className="message-meta"><b>{message.author.displayName}</b><span>{formatMessageTime(message.createdAt)}</span>{message.editedAt && <small>edited</small>}{message.sending && <small>sending…</small>}</div>
      {message.deletedAt ? <p className="deleted-message">This message was deleted.</p> : <p>{message.text}</p>}
      {!message.deletedAt && message.reactions.length > 0 && <div className="reaction-row">{message.reactions.map((reaction) => <button key={reaction.emoji} className={reaction.userIds.includes(currentUserId) ? 'selected' : ''} onClick={() => onReact(message.id, reaction.emoji)}><span>{reaction.emoji}</span>{reaction.count}</button>)}</div>}
      {mine && message.readBy.length > 1 && <span className="read-status"><CheckCheck size={13} /> Read by {message.readBy.length - 1}</span>}
    </div>
    {!message.deletedAt && !message.sending && <div className="message-actions">
      <button onClick={() => setMenu(!menu)} aria-label="Message actions"><MoreHorizontal size={16} /></button>
      {menu && <div className="message-menu">
        <div className="quick-reactions">{quickEmoji.map((emoji) => <button key={emoji} onClick={() => { onReact(message.id, emoji); setMenu(false); }}>{emoji}</button>)}</div>
        {mine && <><button onClick={() => { onEdit(message); setMenu(false); }}><Pencil size={14} /> Edit</button><button className="danger" onClick={() => onDelete(message.id)}><Trash2 size={14} /> Delete</button></>}
        {!mine && <button onClick={() => setMenu(false)}><SmilePlus size={14} /> React</button>}
      </div>}
    </div>}
  </article>;
}
