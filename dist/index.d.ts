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

export { type EventPresence, type PresenceStatus, useEventPresence };
