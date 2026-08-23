export type PresenceStatus = "connecting" | "connected" | "reconnecting";

export interface EventPresence {
  /** User ids currently live on the channel (includes yourself when tracked). */
  online: Set<string>;
  /** Connection state machine — render it honestly in the UI. */
  status: PresenceStatus;
  /** Increments on every roster-affecting change (join / leave / sync). */
  version: number;
}