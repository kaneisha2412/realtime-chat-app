import { db } from './db.js';
import { AppError } from './errors.js';

export async function requireWorkspaceMember(userId: string, workspaceId: string) {
  const membership = await db.workspaceMembership.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } }
  });
  if (!membership) throw new AppError('Workspace not found.', 404, 'NOT_FOUND');
  return membership;
}

export async function requireChannelMember(userId: string, channelId: string) {
  const channel = await db.channel.findUnique({ where: { id: channelId } });
  if (!channel) throw new AppError('Channel not found.', 404, 'NOT_FOUND');
  await requireWorkspaceMember(userId, channel.workspaceId);
  return channel;
}

export async function requireConversationMember(userId: string, conversationId: string) {
  const participant = await db.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId } }
  });
  if (!participant) throw new AppError('Conversation not found.', 404, 'NOT_FOUND');
  return participant;
}
