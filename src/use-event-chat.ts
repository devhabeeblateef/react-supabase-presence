"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import type { ChatMessage, EventChat, PresenceStatus } from "./types";

const EVENT = "message";
const MAX_TEXT = 500;
const MAX_MESSAGES = 100;

function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function readMessage(value: unknown): ChatMessage | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.id !== "string" || raw.id.length === 0) return null;
  if (typeof raw.userId !== "string" || raw.userId.length === 0) return null;
  if (typeof raw.text !== "string") return null;
  if (typeof raw.at !== "number" || !Number.isFinite(raw.at)) return null;
  const text = raw.text.trim().slice(0, MAX_TEXT);
  if (!text) return null;
  return { id: raw.id, userId: raw.userId, text, at: raw.at };
}

/**
 * Subscribe to an ephemeral live chat on a Supabase Realtime Broadcast channel.
 *
 * - Listens for `message` broadcasts on `chat:{channelKey}`
 * - Echoes your own sends (`broadcast.self`)
 * - Keeps an in-memory transcript (not persisted)
 *
 * @param supabase - Your Supabase client (browser)
 * @param channelKey - Stable room / event id used in the channel name
 * @param selfId - Sender id for the current user (must be stable for that user)
 */
export function useEventChat(
  supabase: SupabaseClient | null,
  channelKey: string | null,
  selfId: string | null
): EventChat {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<PresenceStatus>("connecting");
  const channelRef = useRef<RealtimeChannel | null>(null);
  const statusRef = useRef<PresenceStatus>(status);
  statusRef.current = status;

  useEffect(() => {
    if (!supabase || !channelKey || !selfId) return;

    setMessages([]);
    setStatus("connecting");

    const channel = supabase.channel(`chat:${channelKey}`, {
      config: { broadcast: { self: true } },
    });
    channelRef.current = channel;

    channel
      .on("broadcast", { event: EVENT }, ({ payload }) => {
        const message = readMessage(payload);
        if (!message) return;
        setMessages((prev) => {
          if (prev.some((item) => item.id === message.id)) return prev;
          const next = [...prev, message];
          return next.length > MAX_MESSAGES ? next.slice(-MAX_MESSAGES) : next;
        });
      })
      .subscribe((subStatus) => {
        if (subStatus === "SUBSCRIBED") {
          setStatus("connected");
        } else if (
          subStatus === "CHANNEL_ERROR" ||
          subStatus === "TIMED_OUT" ||
          subStatus === "CLOSED"
        ) {
          setStatus("reconnecting");
        }
      });

    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [supabase, channelKey, selfId]);

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim().slice(0, MAX_TEXT);
      const channel = channelRef.current;
      if (!text || !channel || !selfId || statusRef.current !== "connected") {
        return;
      }
      await channel.send({
        type: "broadcast",
        event: EVENT,
        payload: {
          id: newId(),
          userId: selfId,
          text,
          at: Date.now(),
        } satisfies ChatMessage,
      });
    },
    [selfId]
  );

  return { messages, status, send };
}
