import type { SupabaseClient } from "@supabase/supabase-js";
import { useEventPresence } from "@devhabeeblateef/react-supabase-presence";
import type { PresenceStatus } from "@devhabeeblateef/react-supabase-presence";

const COPY: Record<PresenceStatus, string> = {
  connecting: "Opening the presence channel…",
  connected: "Live. This tab is tracked.",
  reconnecting: "Socket dropped — trying to subscribe again.",
};

/**
 * Render the connection state machine honestly. Pass `null` for any argument
 * to skip subscribing (status stays `"connecting"`).
 */
export function ConnectionBanner({
  supabase,
  roomId,
  userId,
}: {
  supabase: SupabaseClient | null;
  roomId: string | null;
  userId: string | null;
}) {
  const { online, status, version } = useEventPresence(
    supabase,
    roomId,
    userId
  );

  return (
    <div role="status" data-state={status}>
      <strong>{status}</strong>
      <p>{COPY[status]}</p>
      <p>
        {online.size} present · roster version {version}
      </p>
    </div>
  );
}
