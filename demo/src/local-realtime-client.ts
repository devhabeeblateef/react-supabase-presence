import type { SupabaseClient } from "@supabase/supabase-js";

type PresencePayload = Record<string, unknown>;

type BroadcastEnvelope = {
  type: "broadcast";
  event: string;
  payload: unknown;
};

type BusMessage =
  | { type: "hello"; room: string; key: string; payload: PresencePayload }
  | { type: "bye"; room: string; key: string }
  | { type: "ask"; room: string }
  | {
      type: "broadcast";
      room: string;
      from: string;
      event: string;
      payload: unknown;
    };

const BUS_NAME = "rsp-demo-presence";

type Status = "SUBSCRIBED" | "CHANNEL_ERROR" | "TIMED_OUT" | "CLOSED";
type PresenceEvent = "sync" | "join" | "leave";
type StatusCb = (status: Status) => void | Promise<void>;
type Handler = () => void;
type BroadcastHandler = (envelope: BroadcastEnvelope) => void;

type ChannelOpts = {
  config?: {
    presence?: { key?: string };
    broadcast?: { self?: boolean };
  };
};

/**
 * Browser-only stand-in for a Supabase client. Tabs on this origin share
 * presence and broadcast chat over BroadcastChannel so the live demo can
 * show the real hooks without pasting project keys.
 */
export function createLocalRealtimeClient(): SupabaseClient {
  const bus = new BroadcastChannel(BUS_NAME);
  const live = new Set<LocalChannel>();

  const realtime = {
    disconnect(_code?: number, _reason?: string) {
      for (const channel of live) channel.drop();
    },
    connect() {
      for (const channel of live) channel.restore();
    },
  };

  const client = {
    realtime,
    channel(name: string, opts?: ChannelOpts) {
      const key = opts?.config?.presence?.key ?? "anon";
      const selfEcho = opts?.config?.broadcast?.self === true;
      const channel = new LocalChannel(
        bus,
        name,
        key,
        selfEcho,
        () => live.delete(channel)
      );
      live.add(channel);
      return channel;
    },
    removeChannel(channel: LocalChannel) {
      channel.dispose();
      live.delete(channel);
      return Promise.resolve("ok");
    },
  };

  return client as unknown as SupabaseClient;
}

class LocalChannel {
  private handlers: Record<PresenceEvent, Handler[]> = {
    sync: [],
    join: [],
    leave: [],
  };
  private broadcastHandlers: Record<string, BroadcastHandler[]> = {};
  private state: Record<string, PresencePayload[]> = {};
  private statusCb: StatusCb | undefined;
  private payload: PresencePayload | null = null;
  private dropped = false;
  private disposed = false;
  private subscribeTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private expiryTimer: number | null = null;
  private lastSeen: Record<string, number> = {};
  private onBus: (event: MessageEvent<BusMessage>) => void;
  private onUnload: () => void;
  private readonly instanceId = Math.random().toString(16).slice(2);

  constructor(
    private readonly bus: BroadcastChannel,
    private readonly room: string,
    private readonly key: string,
    private readonly selfEcho: boolean,
    private readonly detach: () => void
  ) {
    this.onBus = (event: MessageEvent<BusMessage>) => this.receive(event.data);
    this.onUnload = () => this.leave();
    this.bus.addEventListener("message", this.onBus);
    window.addEventListener("beforeunload", this.onUnload);
    window.addEventListener("pagehide", this.onUnload);
    this.expiryTimer = window.setInterval(() => this.expireStale(), 400);
  }

  on(
    type: string,
    filter: { event: string },
    handler: Handler | BroadcastHandler
  ) {
    if (type === "broadcast") {
      (this.broadcastHandlers[filter.event] ??= []).push(
        handler as BroadcastHandler
      );
      return this;
    }
    this.handlers[filter.event as PresenceEvent].push(handler as Handler);
    return this;
  }

  subscribe(cb?: StatusCb) {
    this.statusCb = cb;
    this.subscribeTimer = window.setTimeout(() => {
      this.subscribeTimer = null;
      if (this.disposed || this.dropped) return;
      void this.statusCb?.("SUBSCRIBED");
    }, 320);
    return this;
  }

  async track(payload: PresencePayload) {
    if (this.disposed || this.dropped) return "ok";
    this.payload = payload;
    this.state[this.key] = [payload];
    this.bus.postMessage({
      type: "hello",
      room: this.room,
      key: this.key,
      payload,
    } satisfies BusMessage);
    this.bus.postMessage({ type: "ask", room: this.room } satisfies BusMessage);
    this.fire("join");
    this.fire("sync");
    this.startHeartbeat();
    return "ok";
  }

  async send(msg: { type: string; event: string; payload: unknown }) {
    if (this.disposed || this.dropped) return "error";
    if (msg.type !== "broadcast") return "error";
    const envelope: BroadcastEnvelope = {
      type: "broadcast",
      event: msg.event,
      payload: msg.payload,
    };
    this.bus.postMessage({
      type: "broadcast",
      room: this.room,
      from: this.instanceId,
      event: msg.event,
      payload: msg.payload,
    } satisfies BusMessage);
    if (this.selfEcho) this.fireBroadcast(envelope);
    return "ok";
  }

  presenceState() {
    return this.state;
  }

  drop() {
    this.dropped = true;
    this.stopHeartbeat();
    this.leave();
    void this.statusCb?.("CLOSED");
  }

  restore() {
    if (this.disposed) return;
    this.dropped = false;
    void this.statusCb?.("SUBSCRIBED");
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.subscribeTimer != null) window.clearTimeout(this.subscribeTimer);
    this.stopHeartbeat();
    if (this.expiryTimer != null) window.clearInterval(this.expiryTimer);
    this.leave();
    this.bus.removeEventListener("message", this.onBus);
    window.removeEventListener("beforeunload", this.onUnload);
    window.removeEventListener("pagehide", this.onUnload);
    this.detach();
  }

  private leave() {
    delete this.state[this.key];
    this.bus.postMessage({
      type: "bye",
      room: this.room,
      key: this.key,
    } satisfies BusMessage);
  }

  private receive(msg: BusMessage) {
    if (this.disposed || this.dropped || msg.room !== this.room) return;

    if (msg.type === "broadcast") {
      if (msg.from === this.instanceId) return;
      this.fireBroadcast({
        type: "broadcast",
        event: msg.event,
        payload: msg.payload,
      });
      return;
    }

    if (msg.type === "ask" && this.payload) {
      this.bus.postMessage({
        type: "hello",
        room: this.room,
        key: this.key,
        payload: this.payload,
      } satisfies BusMessage);
      return;
    }

    if (msg.type === "hello" && msg.key !== this.key) {
      const was = Boolean(this.state[msg.key]);
      this.state[msg.key] = [msg.payload];
      this.lastSeen[msg.key] = Date.now();
      if (!was) {
        this.fire("join");
        this.fire("sync");
      }
      return;
    }

    if (msg.type === "bye" && msg.key !== this.key && this.state[msg.key]) {
      delete this.state[msg.key];
      delete this.lastSeen[msg.key];
      this.fire("leave");
      this.fire("sync");
    }
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.heartbeatTimer = window.setInterval(() => {
      if (this.disposed || this.dropped || !this.payload) return;
      this.bus.postMessage({
        type: "hello",
        room: this.room,
        key: this.key,
        payload: this.payload,
      } satisfies BusMessage);
    }, 700);
  }

  private stopHeartbeat() {
    if (this.heartbeatTimer != null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private expireStale() {
    const now = Date.now();
    let changed = false;
    for (const id of Object.keys(this.state)) {
      if (id === this.key) continue;
      if (now - (this.lastSeen[id] ?? 0) > 2200) {
        delete this.state[id];
        delete this.lastSeen[id];
        changed = true;
      }
    }
    if (changed) {
      this.fire("leave");
      this.fire("sync");
    }
  }

  private fire(event: PresenceEvent) {
    for (const handler of this.handlers[event] ?? []) handler();
  }

  private fireBroadcast(envelope: BroadcastEnvelope) {
    for (const handler of this.broadcastHandlers[envelope.event] ?? []) {
      handler(envelope);
    }
  }
}
