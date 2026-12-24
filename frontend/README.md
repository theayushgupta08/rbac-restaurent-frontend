# Jeemno web app

See the [root README](../README.md) for setup and deployment.

| Route | Screen |
| --- | --- |
| `/` | Public site with a working demo |
| `/signup`, `/login`, `/join/[token]` | Accounts and staff invites |
| `/forgot`, `/reset/[token]` | Forgotten password |
| `/qr/[token]` | What a guest sees after scanning |
| `/app/[restaurantId]/…` | Overview, floor, kitchen, bills, menu, tables, team, settings |

- Colours, type and the torn-edge `ticket` style are defined in `app/globals.css`.
- Shared controls are in `components/ui.tsx`.
- `useLive` in `lib/hooks.ts` listens for changes. If the socket drops, pages
  refresh every 6 seconds until it is back.

```bash
npm run lint
npm run typecheck
npm run build
```
