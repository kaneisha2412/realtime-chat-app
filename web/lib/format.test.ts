import { describe, expect, it } from 'vitest';
import { initials } from './format';

describe('initials', () => {
  it('uses at most two words', () => expect(initials('Kaneisha Balichi Chibber')).toBe('KB'));
  it('handles a single name', () => expect(initials('Maya')).toBe('M'));
});
