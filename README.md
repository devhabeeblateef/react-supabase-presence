# react-supabase-presence

React hook for Supabase Realtime Presence with an explicit connection state machine.

**[Live demo](https://react-supabase-presence-demo.vercel.app)** · [Examples](./examples)

[![npm](https://img.shields.io/npm/v/react-supabase-presence)](https://www.npmjs.com/package/react-supabase-presence)
[![demo](https://img.shields.io/badge/demo-live-c8f35a)](https://react-supabase-presence-demo.vercel.app)
[![license](https://img.shields.io/npm/l/react-supabase-presence)](./LICENSE)
[![types](https://img.shields.io/badge/types-TypeScript-3178C6)](./dist/index.d.ts)

Subscribe to a [Supabase Realtime Presence](https://supabase.com/docs/guides/realtime/presence) channel, announce the current user, and keep a live roster plus connection status (`connecting` → `connected` → `reconnecting`).

Extracted from production use in an event networking product.

## Features

- Tracks who is online on a named channel (`presence:{channelKey}`)
- Re-tracks after resubscribe and when the tab becomes visible again
- Returns a `Set` of presence keys and a monotonically increasing `version`
- Exposes an honest connection state machine for UI

## Install

```bash
npm install react-supabase-presence
```

Peer dependencies: `react` (^18 or ^19) and `@supabase/supabase-js` (^2.40). No production dependencies and no install scripts.

## Quick start

```tsx
import { createClient } from "@supabase/supabase-js";
import { useEventPresence } from "react-supabase-presence";

const supabase = createClient(
  "https://YOUR_PROJECT.supabase.co",
  "YOUR_ANON_KEY"
);

export function PresenceList({
  roomId,
  userId,
}: {
  roomId: string;
  userId: string;
}) {
  const { online, status, version } = useEventPresence(
    supabase,
    roomId,
    userId
  );

  if (status !== "connected") {
    return <p>{status}…</p>;
  }

  return (
    <section>
      <p>
        {online.size} online · v{version}
      </p>
      <ul>
        {[...online].map((id) => (
          <li key={id}>{id}</li>
        ))}
      </ul>
    </section>
  );
}
```

Pass `null` for `supabase`, `roomId` (`channelKey`), or `userId` (`selfId`) to skip subscribing. Status stays `"connecting"` until a subscription is opened and `SUBSCRIBED`.

Enable Presence on the Realtime channel in your [Supabase project](https://supabase.com/docs/guides/realtime/presence) before using this hook.

## API

### `useEventPresence(supabase, channelKey, selfId)`

```ts
function useEventPresence(
  supabase: SupabaseClient | null,
  channelKey: string | null,
  selfId: string | null
): EventPresence;
```

| Parameter     | Type                   | Description                                                                                          |
| ------------- | ---------------------- | ---------------------------------------------------------------------------------------------------- |
| `supabase`    | `SupabaseClient \| null` | Browser Supabase client. Pass `null` to skip the subscription.                                       |
| `channelKey`  | `string \| null`         | Stable room / event id. The Realtime channel name is `presence:${channelKey}`. Pass `null` to skip. |
| `selfId`      | `string \| null`         | Presence key for the current user. Must be stable for that user. Pass `null` to skip.               |

The hook announces `selfId` with `channel.track({ user_id, at })`, listens for `sync` / `join` / `leave`, and re-tracks when the document becomes visible again.

### `EventPresence`

| Field     | Type              | Description                                                                              |
| --------- | ----------------- | ---------------------------------------------------------------------------------------- |
| `online`  | `Set<string>`     | Presence keys currently live on the channel (includes yourself once tracked).            |
| `status`  | `PresenceStatus`  | Connection state: `"connecting"` \| `"connected"` \| `"reconnecting"`.                   |
| `version` | `number`          | Increments on every roster-affecting change (`join` / `leave` / `sync`). Start at `0`.   |

### `PresenceStatus`

```ts
type PresenceStatus = "connecting" | "connected" | "reconnecting";
```

## State machine

```mermaid
stateDiagram-v2
    [*] --> connecting
    connecting --> connected: SUBSCRIBED + track
    connected --> reconnecting: CHANNEL_ERROR / TIMED_OUT / CLOSED
    reconnecting --> connected: SUBSCRIBED + track
```

| State           | Meaning                                      | Transitions to `connected`     | Transitions to `reconnecting`              |
| --------------- | -------------------------------------------- | ------------------------------ | ------------------------------------------ |
| `connecting`    | Initial state; no successful subscribe yet   | `SUBSCRIBED`, then `track()`   | —                                          |
| `connected`     | Channel subscribed and self tracked          | —                              | `CHANNEL_ERROR`, `TIMED_OUT`, or `CLOSED`  |
| `reconnecting`  | Subscription dropped or failed               | `SUBSCRIBED`, then `track()`   | —                                          |

Visibility changes re-track presence but do not change `status`.

## Demo

**[Open the live demo](https://react-supabase-presence-demo.vercel.app)**

No URL or API key. The occupancy board is a live playground of `useEventPresence` and shows:

- Current connection state (`connecting` / `connected` / `reconnecting`)
- Who is present on the channel
- What happens when you open a second tab, close a tab, or simulate a network drop
- A short explanation of the state transitions

Open a second tab on the same page to see the roster move. Optionally point the board at your own Supabase project from the footer.

```bash
npm run demo
```

Copy-paste samples live in [`examples/`](./examples).

## Security

This package is a client hook only: it never runs install scripts, phones home, or adds transitive runtime dependencies. You pass in your own `SupabaseClient`.

See [SECURITY.md](./SECURITY.md) to report a vulnerability.

## License

[MIT](./LICENSE) © Habeeb Lateef
