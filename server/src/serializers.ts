import type { Prisma } from '@prisma/client';

export const messageInclude = {
  author: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
  reactions: { select: { emoji: true, userId: true } },
  receipts: { select: { userId: true, readAt: true } }
} satisfies Prisma.MessageInclude;

type MessageWithRelations = Prisma.MessageGetPayload<{ include: typeof messageInclude }>;

export function serializeMessage(message: MessageWithRelations) {
  const reactionGroups = new Map<string, string[]>();
  for (const reaction of message.reactions) {
    reactionGroups.set(reaction.emoji, [...(reactionGroups.get(reaction.emoji) ?? []), reaction.userId]);
  }
  return {
    id: message.id,
    channelId: message.channelId,
    conversationId: message.conversationId,
    text: message.deletedAt ? '' : message.text,
    author: message.author,
    createdAt: message.createdAt.toISOString(),
    editedAt: message.editedAt?.toISOString() ?? null,
    deletedAt: message.deletedAt?.toISOString() ?? null,
    reactions: [...reactionGroups].map(([emoji, userIds]) => ({ emoji, userIds, count: userIds.length })),
    readBy: message.receipts.map((receipt) => receipt.userId)
  };
}
