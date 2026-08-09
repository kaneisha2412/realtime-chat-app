'use strict';

const { z } = require('zod');

const config = require('../config/env');
const AppError = require('../utils/AppError');

/**
 * Validation lives in one place so the REST route and the socket handler cannot
 * drift apart on what counts as a valid message.
 */

const usernameSchema = z
  .string({ required_error: 'username is required', invalid_type_error: 'username must be a string' })
  .trim()
  .min(1, 'username cannot be empty')
  .max(config.usernameMaxLength, `username must be at most ${config.usernameMaxLength} characters`);

const messageTextSchema = z
  .string({ required_error: 'text is required', invalid_type_error: 'text must be a string' })
  .trim()
  .min(1, 'message cannot be empty')
  .max(config.messageMaxLength, `message must be at most ${config.messageMaxLength} characters`);

// Echoed back on `message:new` so a client can match the broadcast to its own
// optimistic bubble instead of rendering the message twice.
const clientIdSchema = z.string().trim().max(64).optional();

const createMessageSchema = z.object({
  username: usernameSchema,
  text: messageTextSchema,
  clientId: clientIdSchema,
});

// Socket messages take the username from the joined session, not from the payload.
const socketMessageSchema = z.object({
  text: messageTextSchema,
  clientId: clientIdSchema,
});

const joinSchema = z.object({ username: usernameSchema });

const historyQuerySchema = z.object({
  limit: z.coerce
    .number()
    .int()
    .positive()
    .max(config.historyMaxPageSize)
    .optional()
    .default(config.historyPageSize),
  before: z.coerce.number().int().positive().optional(),
});

/**
 * Runs a zod schema and converts any failure into an AppError, so callers get a
 * consistent `{ code, message }` regardless of which layer they sit in.
 */
function parseOrThrow(schema, payload) {
  const result = schema.safeParse(payload ?? {});
  if (result.success) return result.data;

  const message = result.error.issues.map((issue) => issue.message).join('; ');
  throw AppError.validation(message);
}

module.exports = {
  createMessageSchema,
  socketMessageSchema,
  joinSchema,
  historyQuerySchema,
  parseOrThrow,
};
