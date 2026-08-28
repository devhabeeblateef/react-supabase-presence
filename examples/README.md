# Examples

Copy-paste samples for [`@devhabeeblateef/react-supabase-presence`](https://github.com/devhabeeblateef/react-supabase-presence).

**[Live demo](https://react-supabase-presence-demo.vercel.app)** — occupancy board with connection state, roster, live chat, second tab, and network drop.

| File | What it shows |
| --- | --- |
| [`basic-roster.tsx`](./basic-roster.tsx) | Subscribe to a room and list present user ids |
| [`connection-banner.tsx`](./connection-banner.tsx) | Render `connecting` / `connected` / `reconnecting` in the UI |
| [`live-chat.tsx`](./live-chat.tsx) | Presence roster plus ephemeral Broadcast chat |

Samples assume a browser Supabase client with Realtime Presence and Broadcast enabled on the project.

```bash
npm install @devhabeeblateef/react-supabase-presence @supabase/supabase-js
```
