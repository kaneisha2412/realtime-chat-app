'use client';

import { AtSign, Paperclip, SendHorizontal, Smile } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export function Composer({ destination, onSend, onTyping }: { destination: string; onSend: (text: string) => void; onTyping: (typing: boolean) => void }) {
  const [text, setText] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function change(value: string) {
    setText(value); onTyping(Boolean(value.trim()));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => onTyping(false), 1400);
  }
  function submit() { if (!text.trim()) return; onSend(text.trim()); setText(''); onTyping(false); }
  return <div className="composer">
    <textarea value={text} onChange={(event) => change(event.target.value)} onKeyDown={(event) => {
      if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submit(); }
    }} placeholder={`Message ${destination}`} rows={1} aria-label={`Message ${destination}`} />
    <div className="composer-tools"><div><button aria-label="Attach a file"><Paperclip size={18} /></button><button aria-label="Mention someone"><AtSign size={18} /></button><button aria-label="Choose emoji"><Smile size={18} /></button></div><span><kbd>↵</kbd> to send</span><button className="send-button" onClick={submit} disabled={!text.trim()} aria-label="Send message"><SendHorizontal size={17} /></button></div>
  </div>;
}
