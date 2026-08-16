import { randomBytes } from 'node:crypto';

import { Router, type Router as ExpressRouter } from 'express';
import { rateLimit } from 'express-rate-limit';

import {
  clearSessionCookie,
  createSessionToken,
  hashPassword,
  requireAuth,
  sessionCookie,
  verifyPassword
} from './auth.js';
import { db } from './db.js';
import { AppError } from './errors.js';
import { requireChannelMember, requireConversationMember, requireWorkspaceMember } from './permissions.js';
import { emitToChannel, emitToConversation } from './realtime.js';
import {
  channelSchema,
  credentialsSchema,
  directMessageSchema,
  editMessageSchema,
  messageSchema,
  reactionSchema,
  registerSchema,
  slugify,
  workspaceSchema
} from './schemas.js';
import { messageInclude, serializeMessage } from './serializers.js';

export const router: ExpressRouter = Router();

const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 40, standardHeaders: 'draft-8' });
const guestLimiter = rateLimit({ windowMs: 60 * 60_000, limit: 10, standardHeaders: 'draft-8' });
const GUEST_LIFETIME_MS = 24 * 60 * 60_000;

function publicUser(user: { id: string; email: string; username: string; displayName: string; avatarUrl: string | null; isGuest: boolean }) {
  return { id: user.id, email: user.email, username: user.username, displayName: user.displayName, avatarUrl: user.avatarUrl, isGuest: user.isGuest };
}

router.get('/health', async (_request, response) => {
  await db.$queryRaw`SELECT 1`;
  response.json({ status: 'ok', service: 'relay-api', timestamp: new Date().toISOString() });
});

router.post('/auth/register', authLimiter, async (request, response) => {
  const input = registerSchema.parse(request.body);
  const exists = await db.user.findFirst({ where: { OR: [{ email: input.email }, { username: input.username }] } });
  if (exists) throw new AppError('That email or username is already in use.', 409, 'ACCOUNT_EXISTS');

  const passwordHash = await hashPassword(input.password);
  const profile = { email: input.email, username: input.username, displayName: input.displayName };
  const baseSlug = slugify(`${input.displayName}-space`) || 'workspace';
  const slug = `${baseSlug}-${randomBytes(3).toString('hex')}`;
  const user = await db.$transaction(async (transaction) => {
    const created = await transaction.user.create({ data: { ...profile, passwordHash } });
    await transaction.workspace.create({
      data: {
        name: `${input.displayName}'s workspace`,
        slug,
        memberships: { create: { userId: created.id, role: 'OWNER' } },
        channels: {
          create: [
            { name: 'general', description: 'Company-wide announcements and conversation' },
            { name: 'random', description: 'Ideas, links and everything in between' }
          ]
        }
      }
    });
    return created;
  });
  const token = await createSessionToken(user.id);
  response.setHeader('Set-Cookie', sessionCookie(token));
  response.status(201).json({ user: publicUser(user) });
});

router.post('/auth/login', authLimiter, async (request, response) => {
  const input = credentialsSchema.parse(request.body);
  const user = await db.user.findUnique({ where: { email: input.email } });
  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw new AppError('Email or password is incorrect.', 401, 'INVALID_CREDENTIALS');
  }
  const token = await createSessionToken(user.id);
  response.setHeader('Set-Cookie', sessionCookie(token));
  response.json({ user: publicUser(user) });
});

router.post('/auth/guest', guestLimiter, async (_request, response) => {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + GUEST_LIFETIME_MS);
  const suffix = randomBytes(6).toString('hex');
  const passwordHash = await hashPassword(randomBytes(32).toString('hex'));

  const user = await db.$transaction(async (transaction) => {
    await transaction.workspace.deleteMany({
      where: { isGuest: true, guestExpiresAt: { lte: now } }
    });
    await transaction.user.deleteMany({
      where: { isGuest: true, guestExpiresAt: { lte: now } }
    });

    const guest = await transaction.user.create({
      data: {
        email: `guest+${suffix}@relay.demo`,
        username: `guest_${suffix}`,
        displayName: 'Portfolio Guest',
        passwordHash,
        isGuest: true,
        guestExpiresAt: expiresAt
      }
    });
    const workspace = await transaction.workspace.create({
      data: {
        name: 'Relay Product Studio',
        slug: `guest-studio-${suffix}`,
        isGuest: true,
        guestExpiresAt: expiresAt,
        memberships: { create: { userId: guest.id, role: 'OWNER' } },
        channels: {
          create: [
            { name: 'general', description: 'Team announcements and conversation' },
            { name: 'product', description: 'Product decisions, research and releases' },
            { name: 'engineering', description: 'Architecture, incidents and code review' }
          ]
        }
      },
      include: { channels: true }
    });
    const general = workspace.channels.find((channel) => channel.name === 'general');
    if (general) {
      await transaction.message.createMany({
        data: [
          { authorId: guest.id, channelId: general.id, text: 'Welcome to your private Relay demo workspace.' },
          { authorId: guest.id, channelId: general.id, text: 'Try sending, editing, reacting to and searching messages—this workspace expires in 24 hours.' }
        ]
      });
    }
    return guest;
  });

  const token = await createSessionToken(user.id, '24h');
  response.setHeader('Set-Cookie', sessionCookie(token, 24 * 60 * 60));
  response.status(201).json({ user: publicUser(user), expiresAt });
});

router.post('/auth/logout', (_request, response) => {
  response.setHeader('Set-Cookie', clearSessionCookie());
  response.status(204).end();
});

router.get('/auth/me', requireAuth, (request, response) => response.json({ user: request.user }));

router.use(requireAuth);

router.get('/workspaces', async (request, response) => {
  const memberships = await db.workspaceMembership.findMany({
    where: { userId: request.user!.id },
    orderBy: { joinedAt: 'asc' },
    include: {
      workspace: {
        include: {
          channels: { orderBy: { createdAt: 'asc' } },
          memberships: {
            include: { user: { select: { id: true, username: true, displayName: true, avatarUrl: true } } },
            orderBy: { joinedAt: 'asc' }
          }
        }
      }
    }
  });
  response.json({
    workspaces: memberships.map(({ role, workspace }) => ({
      ...workspace,
      role,
      members: workspace.memberships.map((member) => ({ ...member.user, role: member.role }))
    }))
  });
});

router.post('/workspaces', async (request, response) => {
  if (request.user!.isGuest) throw new AppError('Guest accounts use one private workspace.', 403, 'GUEST_RESTRICTED');
  const input = workspaceSchema.parse(request.body);
  const workspace = await db.workspace.create({
    data: {
      name: input.name,
      slug: `${slugify(input.name)}-${randomBytes(3).toString('hex')}`,
      memberships: { create: { userId: request.user!.id, role: 'OWNER' } },
      channels: { create: { name: 'general', description: 'The home for your team' } }
    },
    include: { channels: true }
  });
  response.status(201).json({ workspace });
});

router.post('/workspaces/:workspaceId/members', async (request, response) => {
  if (request.user!.isGuest) throw new AppError('Guest accounts cannot add members.', 403, 'GUEST_RESTRICTED');
  const membership = await requireWorkspaceMember(request.user!.id, request.params.workspaceId!);
  if (membership.role === 'MEMBER') throw new AppError('Only workspace admins can add members.', 403, 'FORBIDDEN');
  const { username } = directMessageSchema.parse(request.body);
  const user = await db.user.findUnique({ where: { username: username.toLowerCase() } });
  if (!user) throw new AppError('No user has that username.', 404, 'NOT_FOUND');
  if (user.isGuest) throw new AppError('Guest accounts cannot be added to workspaces.', 403, 'GUEST_RESTRICTED');
  await db.workspaceMembership.upsert({
    where: { workspaceId_userId: { workspaceId: membership.workspaceId, userId: user.id } },
    update: {},
    create: { workspaceId: membership.workspaceId, userId: user.id }
  });
  response.status(201).json({ member: publicUser(user) });
});

router.post('/workspaces/:workspaceId/channels', async (request, response) => {
  const membership = await requireWorkspaceMember(request.user!.id, request.params.workspaceId!);
  if (membership.role === 'MEMBER') throw new AppError('Only workspace admins can create channels.', 403, 'FORBIDDEN');
  const input = channelSchema.parse(request.body);
  const channel = await db.channel.create({ data: { ...input, workspaceId: membership.workspaceId } });
  response.status(201).json({ channel });
});

router.get('/channels/:channelId/messages', async (request, response) => {
  await requireChannelMember(request.user!.id, request.params.channelId!);
  const before = typeof request.query.before === 'string' ? new Date(request.query.before) : undefined;
  const messages = await db.message.findMany({
    where: { channelId: request.params.channelId, ...(before ? { createdAt: { lt: before } } : {}) },
    include: messageInclude,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 51
  });
  const hasMore = messages.length > 50;
  response.json({ messages: messages.slice(0, 50).reverse().map(serializeMessage), hasMore });
});

router.post('/channels/:channelId/messages', async (request, response) => {
  await requireChannelMember(request.user!.id, request.params.channelId!);
  const input = messageSchema.parse(request.body);
  const message = await db.message.create({
    data: { text: input.text, channelId: request.params.channelId, authorId: request.user!.id },
    include: messageInclude
  });
  const payload = { ...serializeMessage(message), clientId: input.clientId };
  emitToChannel(request.params.channelId!, 'message:new', payload);
  response.status(201).json({ message: payload });
});

router.patch('/messages/:messageId', async (request, response) => {
  const input = editMessageSchema.parse(request.body);
  const existing = await db.message.findUnique({ where: { id: request.params.messageId } });
  if (!existing || existing.deletedAt) throw new AppError('Message not found.', 404, 'NOT_FOUND');
  if (existing.authorId !== request.user!.id) throw new AppError('You can only edit your messages.', 403, 'FORBIDDEN');
  const message = await db.message.update({
    where: { id: existing.id }, data: { text: input.text, editedAt: new Date() }, include: messageInclude
  });
  const payload = serializeMessage(message);
  if (message.channelId) emitToChannel(message.channelId, 'message:updated', payload);
  if (message.conversationId) emitToConversation(message.conversationId, 'message:updated', payload);
  response.json({ message: payload });
});

router.delete('/messages/:messageId', async (request, response) => {
  const existing = await db.message.findUnique({ where: { id: request.params.messageId } });
  if (!existing || existing.deletedAt) throw new AppError('Message not found.', 404, 'NOT_FOUND');
  if (existing.authorId !== request.user!.id) throw new AppError('You can only delete your messages.', 403, 'FORBIDDEN');
  const message = await db.message.update({ where: { id: existing.id }, data: { text: '', deletedAt: new Date() }, include: messageInclude });
  const payload = serializeMessage(message);
  if (message.channelId) emitToChannel(message.channelId, 'message:updated', payload);
  if (message.conversationId) emitToConversation(message.conversationId, 'message:updated', payload);
  response.json({ message: payload });
});

router.post('/messages/:messageId/reactions', async (request, response) => {
  const { emoji } = reactionSchema.parse(request.body);
  const message = await db.message.findUnique({ where: { id: request.params.messageId } });
  if (!message || message.deletedAt) throw new AppError('Message not found.', 404, 'NOT_FOUND');
  if (message.channelId) await requireChannelMember(request.user!.id, message.channelId);
  if (message.conversationId) await requireConversationMember(request.user!.id, message.conversationId);
  const key = { messageId_userId_emoji: { messageId: message.id, userId: request.user!.id, emoji } };
  const existing = await db.reaction.findUnique({ where: key });
  if (existing) await db.reaction.delete({ where: key });
  else await db.reaction.create({ data: { messageId: message.id, userId: request.user!.id, emoji } });
  const updated = await db.message.findUniqueOrThrow({ where: { id: message.id }, include: messageInclude });
  const payload = serializeMessage(updated);
  if (message.channelId) emitToChannel(message.channelId, 'message:updated', payload);
  if (message.conversationId) emitToConversation(message.conversationId, 'message:updated', payload);
  response.json({ message: payload });
});

router.post('/messages/:messageId/read', async (request, response) => {
  const message = await db.message.findUnique({ where: { id: request.params.messageId } });
  if (!message) throw new AppError('Message not found.', 404, 'NOT_FOUND');
  if (message.channelId) await requireChannelMember(request.user!.id, message.channelId);
  if (message.conversationId) await requireConversationMember(request.user!.id, message.conversationId);
  await db.readReceipt.upsert({
    where: { messageId_userId: { messageId: message.id, userId: request.user!.id } },
    create: { messageId: message.id, userId: request.user!.id },
    update: { readAt: new Date() }
  });
  response.status(204).end();
});

router.get('/workspaces/:workspaceId/search', async (request, response) => {
  await requireWorkspaceMember(request.user!.id, request.params.workspaceId!);
  const query = typeof request.query.q === 'string' ? request.query.q.trim() : '';
  if (query.length < 2) return response.json({ messages: [] });
  const messages = await db.message.findMany({
    where: {
      deletedAt: null,
      text: { contains: query, mode: 'insensitive' },
      OR: [
        { channel: { workspaceId: request.params.workspaceId } },
        { conversation: { workspaceId: request.params.workspaceId, participants: { some: { userId: request.user!.id } } } }
      ]
    },
    include: messageInclude,
    orderBy: { createdAt: 'desc' },
    take: 30
  });
  response.json({ messages: messages.map(serializeMessage) });
});

router.get('/workspaces/:workspaceId/conversations', async (request, response) => {
  await requireWorkspaceMember(request.user!.id, request.params.workspaceId!);
  const conversations = await db.conversation.findMany({
    where: { workspaceId: request.params.workspaceId, participants: { some: { userId: request.user!.id } } },
    include: { participants: { include: { user: { select: { id: true, username: true, displayName: true, avatarUrl: true } } } } },
    orderBy: { updatedAt: 'desc' }
  });
  response.json({ conversations: conversations.map((item) => ({ ...item, participants: item.participants.map((p) => p.user) })) });
});

router.post('/workspaces/:workspaceId/conversations', async (request, response) => {
  if (request.user!.isGuest) throw new AppError('Guest accounts cannot start direct messages.', 403, 'GUEST_RESTRICTED');
  await requireWorkspaceMember(request.user!.id, request.params.workspaceId!);
  const { username } = directMessageSchema.parse(request.body);
  const other = await db.user.findUnique({ where: { username: username.toLowerCase() } });
  if (!other) throw new AppError('No user has that username.', 404, 'NOT_FOUND');
  await requireWorkspaceMember(other.id, request.params.workspaceId!);
  const existing = await db.conversation.findFirst({
    where: {
      workspaceId: request.params.workspaceId,
      AND: [
        { participants: { some: { userId: request.user!.id } } },
        { participants: { some: { userId: other.id } } }
      ]
    },
    include: { participants: true }
  });
  const conversation = existing?.participants.length === 2 ? existing : await db.conversation.create({
    data: {
      workspaceId: request.params.workspaceId!,
      participants: { create: [{ userId: request.user!.id }, { userId: other.id }] }
    },
    include: { participants: true }
  });
  response.status(201).json({ conversation });
});

router.get('/conversations/:conversationId/messages', async (request, response) => {
  await requireConversationMember(request.user!.id, request.params.conversationId!);
  const messages = await db.message.findMany({
    where: { conversationId: request.params.conversationId }, include: messageInclude,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 50
  });
  response.json({ messages: messages.reverse().map(serializeMessage), hasMore: false });
});

router.post('/conversations/:conversationId/messages', async (request, response) => {
  await requireConversationMember(request.user!.id, request.params.conversationId!);
  const input = messageSchema.parse(request.body);
  const message = await db.message.create({
    data: { text: input.text, conversationId: request.params.conversationId, authorId: request.user!.id }, include: messageInclude
  });
  const payload = { ...serializeMessage(message), clientId: input.clientId };
  emitToConversation(request.params.conversationId!, 'message:new', payload);
  response.status(201).json({ message: payload });
});
