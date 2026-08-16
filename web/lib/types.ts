export type User = {
  id: string;
  email?: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  isGuest?: boolean;
};

export type Channel = { id: string; name: string; description: string; workspaceId: string };
export type Member = User & { role: 'OWNER' | 'ADMIN' | 'MEMBER' };
export type Workspace = {
  id: string;
  name: string;
  slug: string;
  role: Member['role'];
  channels: Channel[];
  members: Member[];
};

export type Reaction = { emoji: string; userIds: string[]; count: number };
export type Message = {
  id: string;
  channelId: string | null;
  conversationId: string | null;
  text: string;
  author: User;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  reactions: Reaction[];
  readBy: string[];
  clientId?: string;
  sending?: boolean;
};
