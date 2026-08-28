import { SupabaseClient } from '@supabase/supabase-js';

type PresenceStatus = "connecting" | "connected" | "reconnecting";
interface EventPresence {
    /** User ids currently live on the channel (includes yourself when tracked). */
    online: Set<string>;
    /** Connection state machine — render it honestly in the UI. */
    status: PresenceStatus;
    /** Increments on every roster-affecting change (join / leave / sync). */
    version: number;
}
interface ChatMessage {
    /** Client-generated id. Used to ignore duplicate broadcasts. */
    id: string;
    /** Presence key of the sender. */
    userId: string;
    /** Trimmed message body. */
    text: string;
    /** Sender `Date.now()` when the message was created. */
    at: number;
}
interface EventChat {
    /** In-memory messages received on this channel (ephemeral, newest last). */
    messages: ChatMessage[];
    /** Connection state machine — same states as presence. */
    status: PresenceStatus;
    /** Broadcast a trimmed message. No-ops when empty or not connected. */
    send: (text: string) => Promise<void>;
}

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
declare function useEventPresence(supabase: SupabaseClient | null, channelKey: string | null, selfId: string | null): EventPresence;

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
declare function useEventChat(supabase: SupabaseClient | null, channelKey: string | null, selfId: string | null): EventChat;

export { type ChatMessage, type EventChat, type EventPresence, type PresenceStatus, useEventChat, useEventPresence };
