import { createClient } from "@supabase/supabase-js";
import { useEventPresence } from "@devhabeeblateef/react-supabase-presence";

const supabase = createClient(
  "https://YOUR_PROJECT.supabase.co",
  "YOUR_ANON_KEY"
);

/**
 * Minimal roster: subscribe to a room and list everyone currently present.
 * `online` is a Set of presence keys (usually user ids), including yourself
 * once this client has been tracked.
 */
export function BasicRoster({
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

  return (
    <section>
      <p>
        {status} · {online.size} online · v{version}
      </p>
      <ul>
        {[...online].map((id) => (
          <li key={id}>{id === userId ? `${id} (you)` : id}</li>
        ))}
      </ul>
    </section>
  );
}
