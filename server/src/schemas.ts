import { z } from 'zod';

export const credentialsSchema = z.object({
  email: z.email().transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(72)
});

export const registerSchema = credentialsSchema.extend({
  username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/).transform((v) => v.toLowerCase()),
  displayName: z.string().trim().min(2).max(50)
});

export const workspaceSchema = z.object({
  name: z.string().trim().min(2).max(60)
});

export const channelSchema = z.object({
  name: z.string().trim().min(2).max(40).regex(/^[a-zA-Z0-9_-]+$/).transform((v) => v.toLowerCase()),
  description: z.string().trim().max(160).default('')
});

export const messageSchema = z.object({
  text: z.string().trim().min(1).max(4000),
  clientId: z.string().max(80).optional()
});

export const socketMessageSchema = messageSchema.extend({
  channelId: z.string().optional(),
  conversationId: z.string().optional()
}).refine((value) => Boolean(value.channelId) !== Boolean(value.conversationId), {
  message: 'Choose exactly one message destination.'
});

export const editMessageSchema = z.object({ text: z.string().trim().min(1).max(4000) });
export const reactionSchema = z.object({ emoji: z.string().trim().min(1).max(12) });
export const directMessageSchema = z.object({ username: z.string().trim().min(3).max(24) });

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}
