export type PresenceStatus = "connecting" | "connected" | "reconnecting";

export interface EventPresence {
  /** User ids currently live on the channel (includes yourself when tracked). */
  online: Set<string>;
  /** Connection state machine — render it honestly in the UI. */
  status: PresenceStatus;
  /** Increments on every roster-affecting change (join / leave / sync). */
  version: number;
}

export interface ChatMessage {
  /** Client-generated id. Used to ignore duplicate broadcasts. */
  id: string;
  /** Presence key of the sender. */
  userId: string;
  /** Trimmed message body. */
  text: string;
  /** Sender `Date.now()` when the message was created. */
  at: number;
}

export interface EventChat {
  /** In-memory messages received on this channel (ephemeral, newest last). */
  messages: ChatMessage[];
  /** Connection state machine — same states as presence. */
  status: PresenceStatus;
  /** Broadcast a trimmed message. No-ops when empty or not connected. */
  send: (text: string) => Promise<void>;
}