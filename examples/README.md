# Examples

Copy-paste samples for [`react-supabase-presence`](https://github.com/devhabeeblateef/react-supabase-presence).

**[Live demo](https://react-supabase-presence-demo.vercel.app)** — occupancy board with connection state, roster, second tab, and network drop.

| File | What it shows |
| --- | --- |
| [`basic-roster.tsx`](./basic-roster.tsx) | Subscribe to a room and list present user ids |
| [`connection-banner.tsx`](./connection-banner.tsx) | Render `connecting` / `connected` / `reconnecting` in the UI |

Both assume a browser Supabase client and that Realtime Presence is enabled on the project.

```bash
npm install react-supabase-presence @supabase/supabase-js
```
