# Live occupancy + chat demo

Vite + React app for [`@devhabeeblateef/react-supabase-presence`](https://github.com/devhabeeblateef/react-supabase-presence).

**Live:** [react-supabase-presence-demo.vercel.app](https://react-supabase-presence-demo.vercel.app)

```bash
# from the repo root
npm run demo
```

The board aliases the local hooks in `../src` and opens immediately. Tabs share presence and live chat over `BroadcastChannel` so you can try a second tab, close a tab, chat, and a network drop with no keys.

Optional:

- `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` talk to a real project instead.
- `VITE_NPM_PACKAGE` / `VITE_GITHUB_REPO` override which package and repo the stats strip reads (defaults to `@devhabeeblateef/react-supabase-presence`).
- `VITE_STAT_*` injects npm/GitHub stats (otherwise they are fetched live).
