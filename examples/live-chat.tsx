import { useState, type FormEvent } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  useEventChat,
  useEventPresence,
} from "@devhabeeblateef/react-supabase-presence";

const supabase = createClient(
  "https://YOUR_PROJECT.supabase.co",
  "YOUR_ANON_KEY"
);

/**
 * Presence roster plus ephemeral live chat on the same room id.
 * Chat uses Realtime Broadcast (`chat:{roomId}`), not a Postgres table.
 * Enable Presence and Broadcast on the Realtime channel first.
 */
export function LiveChat({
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
  const [draft, setDraft] = useState("");
  const ready = chatStatus === "connected";

  function submit(event: FormEvent) {
    event.preventDefault();
    const text = draft;
    setDraft("");
    void send(text);
  }

  return (
    <section>
      <p>
        {status} · {online.size} online · chat {chatStatus}
      </p>
      <ul>
        {messages.map((item) => (
          <li key={item.id}>
            <strong>{item.userId === userId ? "you" : item.userId}</strong>
            {": "}
            {item.text}
          </li>
        ))}
      </ul>
      <form onSubmit={submit}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={500}
          disabled={!ready}
          placeholder={ready ? "Message" : "Connecting…"}
        />
        <button type="submit" disabled={!ready}>
          Send
        </button>
      </form>
    </section>
  );
}
