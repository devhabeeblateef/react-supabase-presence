"use client";

import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import type { EventPresence, PresenceStatus } from "./types";

/**
 * Subscribe to Supabase Realtime Presence for a channel.
 *
 * - Announces `selfId` via presence track
 * - Maintains a live Set of presence keys (usually user ids)
 * - Re-tracks after resubscribe and when the tab becomes visible again
 *
 * @param supabase - Your Supabase client (browser)
 * @param channelKey - Stable room / event id used in the channel name
 * @param selfId - Presence key for the current user (must be stable for that user)
 */
export function useEventPresence(
  supabase: SupabaseClient | null,
  channelKey: string | null,
  selfId: string | null
): EventPresence {
  const [online, setOnline] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<PresenceStatus>("connecting");
  const [version, setVersion] = useState(0);
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!supabase || !channelKey || !selfId) return;

    const channel = supabase.channel(`presence:${channelKey}`, {
      config: { presence: { key: selfId } },
    });
    channelRef.current = channel;

    const readState = () => {
      const state = channel.presenceState();
      setOnline(new Set(Object.keys(state)));
      setVersion((v) => v + 1);
    };

    channel
      .on("presence", { event: "sync" }, readState)
      .on("presence", { event: "join" }, readState)
      .on("presence", { event: "leave" }, readState)
      .subscribe(async (subStatus) => {
        if (subStatus === "SUBSCRIBED") {
          await channel.track({ user_id: selfId, at: Date.now() });
          setStatus("connected");
        } else if (
          subStatus === "CHANNEL_ERROR" ||
          subStatus === "TIMED_OUT" ||
          subStatus === "CLOSED"
        ) {
          setStatus("reconnecting");
        }
      });

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void channel.track({ user_id: selfId, at: Date.now() });
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [supabase, channelKey, selfId]);

  return { online, status, version };
}