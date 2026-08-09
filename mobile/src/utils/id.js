/**
 * Short client-side id used to pair an optimistic bubble with the server's
 * broadcast of the same message. It never needs to be globally unique — only
 * unique within one client session — so a counter plus randomness is plenty.
 */
let counter = 0;

export function createClientId() {
  counter += 1;
  return `c${Date.now().toString(36)}-${counter}-${Math.random().toString(36).slice(2, 8)}`;
}
