# Legacy Expo client

This directory preserves the original v1 Expo client as an architecture comparison. Relay v2 uses
the production Next.js client in `../web` and the authenticated TypeScript API in `../server`.
The v1 client is intentionally excluded from the v2 workspace because its username-only session
model is not compatible with the secure v2 API.
