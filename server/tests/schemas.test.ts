import { describe, expect, it } from 'vitest';
import { channelSchema, registerSchema, slugify, socketMessageSchema } from '../src/schemas.js';

describe('request contracts', () => {
  it('normalizes account identifiers', () => {
    const result = registerSchema.parse({ email: 'KANEISHA@EXAMPLE.COM', username: 'Kaneisha_24', displayName: ' Kaneisha ', password: 'CorrectHorse7!' });
    expect(result.email).toBe('kaneisha@example.com');
    expect(result.username).toBe('kaneisha_24');
    expect(result.displayName).toBe('Kaneisha');
  });

  it('requires exactly one realtime destination', () => {
    expect(socketMessageSchema.safeParse({ text: 'hello', channelId: 'channel-1' }).success).toBe(true);
    expect(socketMessageSchema.safeParse({ text: 'hello' }).success).toBe(false);
    expect(socketMessageSchema.safeParse({ text: 'hello', channelId: 'a', conversationId: 'b' }).success).toBe(false);
  });

  it('rejects unsafe channel names', () => {
    expect(channelSchema.safeParse({ name: '../general' }).success).toBe(false);
  });
});

describe('slugify', () => {
  it('creates URL-safe workspace slugs', () => expect(slugify('  Relay Studio & Labs  ')).toBe('relay-studio-labs'));
});
