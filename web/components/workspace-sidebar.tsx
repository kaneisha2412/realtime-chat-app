'use client';

import { ChevronDown, Hash, LogOut, Plus, Search, Settings, UserPlus } from 'lucide-react';
import { Avatar } from './avatar';
import type { Channel, Member, User, Workspace } from '@/lib/types';

export type Target = { type: 'channel' | 'conversation'; id: string; name: string; description: string };

export function WorkspaceSidebar({
  user, workspace, workspaces, active, onlineIds, onSelectWorkspace, onSelectChannel, onDirectMessage,
  onSearch, onCreateChannel, onAddMember, onLogout
}: {
  user: User; workspace: Workspace; workspaces: Workspace[]; active: Target; onlineIds: Set<string>;
  onSelectWorkspace: (workspace: Workspace) => void; onSelectChannel: (channel: Channel) => void;
  onDirectMessage: (member: Member) => void; onSearch: () => void; onCreateChannel: () => void;
  onAddMember: () => void; onLogout: () => void;
}) {
  return <aside className="workspace-sidebar">
    <div className="workspace-switcher">
      <span className="workspace-icon">{workspace.name[0]?.toUpperCase()}</span>
      <select aria-label="Workspace" value={workspace.id} onChange={(event) => {
        const next = workspaces.find((item) => item.id === event.target.value); if (next) onSelectWorkspace(next);
      }}>{workspaces.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      <ChevronDown size={15} />
    </div>
    <button className="sidebar-search" onClick={onSearch}><Search size={16} /><span>Search conversations</span><kbd>⌘ K</kbd></button>
    <nav className="sidebar-nav">
      <div className="nav-section">
        <div className="section-heading"><span>Channels</span>{workspace.role !== 'MEMBER' && <button onClick={onCreateChannel} aria-label="Create channel"><Plus size={16} /></button>}</div>
        {workspace.channels.map((channel) => <button key={channel.id} className={active.type === 'channel' && active.id === channel.id ? 'active' : ''} onClick={() => onSelectChannel(channel)}><Hash size={16} /><span>{channel.name}</span></button>)}
      </div>
      <div className="nav-section direct-section">
        <div className="section-heading"><span>Direct messages</span>{workspace.role !== 'MEMBER' && <button onClick={onAddMember} aria-label="Add member"><UserPlus size={15} /></button>}</div>
        {workspace.members.filter((member) => member.id !== user.id).map((member) => <button key={member.id} className={active.type === 'conversation' && active.name === member.displayName ? 'active' : ''} onClick={() => onDirectMessage(member)}><Avatar name={member.displayName} size="sm" online={onlineIds.has(member.id)} /><span>{member.displayName}</span></button>)}
      </div>
    </nav>
    <div className="sidebar-footer">
      <div className="user-card"><Avatar name={user.displayName} online /><span><b>{user.displayName}</b><small>@{user.username}</small></span></div>
      <button className="icon-button" aria-label="Settings"><Settings size={17} /></button>
      <button className="icon-button" onClick={onLogout} aria-label="Log out"><LogOut size={17} /></button>
    </div>
  </aside>;
}
