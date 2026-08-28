# react-supabase-presence

React hooks for Supabase Realtime Presence and ephemeral live chat, with an explicit connection state machine.

**[Live demo](https://react-supabase-presence-demo.vercel.app)** · [Examples](./examples)

[![npm](https://img.shields.io/npm/v/@devhabeeblateef/react-supabase-presence)](https://www.npmjs.com/package/@devhabeeblateef/react-supabase-presence)
[![demo](https://img.shields.io/badge/demo-live-c8f35a)](https://react-supabase-presence-demo.vercel.app)
[![license](https://img.shields.io/npm/l/@devhabeeblateef/react-supabase-presence)](./LICENSE)
[![types](https://img.shields.io/badge/types-TypeScript-3178C6)](./dist/index.d.ts)

Subscribe to a [Supabase Realtime Presence](https://supabase.com/docs/guides/realtime/presence) channel, announce the current user, and keep a live roster plus connection status (`connecting` → `connected` → `reconnecting`). Add [Broadcast](https://supabase.com/docs/guides/realtime/broadcast) live chat on the same room id with `useEventChat`.

Extracted from production use in an event networking product.

## Features

- Tracks who is online on a named channel (`presence:{channelKey}`)
- Re-tracks after resubscribe and when the tab becomes visible again
- Returns a `Set` of presence keys and a monotonically increasing `version`
- Ephemeral live chat on `chat:{channelKey}` via Realtime Broadcast
- Exposes an honest connection state machine for UI (`connecting` → `connected` → `reconnecting`)

| Hook | Channel | Transport | Returns |
| --- | --- | --- | --- |
| `useEventPresence` | `presence:{channelKey}` | Presence | `online`, `status`, `version` |
| `useEventChat` | `chat:{channelKey}` | Broadcast | `messages`, `status`, `send` |

The two hooks share a room id and the same status values. They subscribe on separate channel names so their lifecycles stay independent. Chat is in-memory only — not a Postgres table.

## Install

```bash
npm install @devhabeeblateef/react-supabase-presence
```

The unscoped name `react-supabase-presence` is deprecated. Use the scoped package above.

Peer dependencies: `react` (^18 or ^19) and `@supabase/supabase-js` (^2.40). No production dependencies and no install scripts.

Exports: `useEventPresence`, `useEventChat`, and the types `EventPresence`, `EventChat`, `ChatMessage`, `PresenceStatus`.

## Quick start

```tsx
import { createClient } from "@supabase/supabase-js";
import { useEventPresence } from "@devhabeeblateef/react-supabase-presence";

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

Enable Presence and Broadcast on the Realtime channel in your [Supabase project](https://supabase.com/docs/guides/realtime/presence) before using these hooks.

### Live chat

```tsx
import { createClient } from "@supabase/supabase-js";
import {
  useEventChat,
  useEventPresence,
} from "@devhabeeblateef/react-supabase-presence";

const supabase = createClient(
  "https://YOUR_PROJECT.supabase.co",
  "YOUR_ANON_KEY"
);

export function Room({
  roomId,
  userId,
}: {
  roomId: string;
  userId: string;
}) {
  const { online, status } = useEventPresence(supabase, roomId, userId);
  const { messages, send, status: chatStatus } = useEventChat(
    supabase,
    roomId,
    userId
  );

  return (
    <section>
      <p>
        {status} · {online.size} online
      </p>
      <ul>
        {messages.map((item) => (
          <li key={item.id}>
            <strong>{item.userId}</strong>: {item.text}
          </li>
        ))}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const input = form.elements.namedItem("text") as HTMLInputElement;
          void send(input.value);
          input.value = "";
        }}
      >
        <input name="text" maxLength={500} disabled={chatStatus !== "connected"} />
        <button type="submit" disabled={chatStatus !== "connected"}>
          Send
        </button>
      </form>
    </section>
  );
}
```

Chat is ephemeral: messages live in memory for the lifetime of the hook. They are not written to Postgres. A refresh or a new subscriber starts from an empty transcript.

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

### `useEventChat(supabase, channelKey, selfId)`

```ts
function useEventChat(
  supabase: SupabaseClient | null,
  channelKey: string | null,
  selfId: string | null
): EventChat;
```

| Parameter     | Type                   | Description                                                                                     |
| ------------- | ---------------------- | ----------------------------------------------------------------------------------------------- |
| `supabase`    | `SupabaseClient \| null` | Browser Supabase client. Pass `null` to skip the subscription.                                  |
| `channelKey`  | `string \| null`         | Stable room / event id. The Realtime channel name is `chat:${channelKey}`. Pass `null` to skip. |
| `selfId`      | `string \| null`         | Sender id for the current user. Must be stable for that user. Pass `null` to skip.              |

The hook listens for `message` broadcasts, echoes your own sends (`broadcast.self`), and keeps up to 100 trimmed messages (500 characters each). `send` no-ops when the text is empty or status is not `"connected"`.

### `EventChat`

| Field      | Type                         | Description                                                                              |
| ---------- | ---------------------------- | ---------------------------------------------------------------------------------------- |
| `messages` | `ChatMessage[]`              | In-memory transcript, newest last. Cleared when the room or user changes.                |
| `status`   | `PresenceStatus`             | Connection state: `"connecting"` \| `"connected"` \| `"reconnecting"`.                   |
| `send`     | `(text: string) => Promise<void>` | Broadcast a trimmed message. No-ops when empty or not connected.                    |

### `ChatMessage`

| Field    | Type     | Description                                      |
| -------- | -------- | ------------------------------------------------ |
| `id`     | `string` | Client-generated id (duplicate broadcasts ignored) |
| `userId` | `string` | Presence key of the sender                       |
| `text`   | `string` | Trimmed body                                     |
| `at`     | `number` | Sender `Date.now()` when the message was created |

## State machine

```mermaid
stateDiagram-v2
    [*] --> connecting
    connecting --> connected: SUBSCRIBED
    connected --> reconnecting: CHANNEL_ERROR / TIMED_OUT / CLOSED
    reconnecting --> connected: SUBSCRIBED
```

| State           | Meaning                                      | To `connected` | To `reconnecting` |
| --------------- | -------------------------------------------- | -------------- | ----------------- |
| `connecting`    | Initial state; no successful subscribe yet   | `SUBSCRIBED`   | —                 |
| `connected`     | Channel subscribed (presence also `track()`s) | —             | `CHANNEL_ERROR`, `TIMED_OUT`, or `CLOSED` |
| `reconnecting`  | Subscription dropped or failed               | `SUBSCRIBED`   | —                 |

Presence calls `track()` after `SUBSCRIBED`. Chat does not. Visibility changes re-track presence but do not change `status`.

## Demo

**[Open the live demo](https://react-supabase-presence-demo.vercel.app)**

No URL or API key. The occupancy board is a live playground of `useEventPresence` and `useEventChat` and shows:

- Current connection state (`connecting` / `connected` / `reconnecting`)
- Who is present on the channel
- Live chat across tabs (ephemeral Broadcast, not a table)
- What happens when you open a second tab, close a tab, or simulate a network drop
- A short explanation of the state transitions

Open a second tab on the same page to see the roster move and to chat. Optionally point the board at your own Supabase project from the footer.

```bash
npm run demo
```

Copy-paste samples live in [`examples/`](./examples).

## Security

This package is client hooks only: it never runs install scripts, phones home, or adds transitive runtime dependencies. You pass in your own `SupabaseClient`.

See [SECURITY.md](./SECURITY.md) to report a vulnerability.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the demo, issues, and coding standards.

## License

[MIT](./LICENSE) © Habeeb Lateef
