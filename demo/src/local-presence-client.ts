import type { SupabaseClient } from "@supabase/supabase-js";

type PresencePayload = Record<string, unknown>;

type BusMessage =
  | { type: "hello"; room: string; key: string; payload: PresencePayload }
  | { type: "bye"; room: string; key: string }
  | { type: "ask"; room: string };

const BUS_NAME = "rsp-demo-presence";

type Status = "SUBSCRIBED" | "CHANNEL_ERROR" | "TIMED_OUT" | "CLOSED";
type PresenceEvent = "sync" | "join" | "leave";
type StatusCb = (status: Status) => void | Promise<void>;
type Handler = () => void;

/**
 * Browser-only stand-in for a Supabase client. Tabs on this origin share
 * presence over BroadcastChannel so the live demo can show the real hook
 * without pasting project keys.
 */
export function createLocalPresenceClient(): SupabaseClient {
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
    channel(name: string, opts?: { config?: { presence?: { key?: string } } }) {
      const key = opts?.config?.presence?.key ?? "anon";
      const channel = new LocalChannel(bus, name, key, () => live.delete(channel));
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
  private state: Record<string, PresencePayload[]> = {};
  private statusCb: StatusCb | undefined;
  private payload: PresencePayload | null = null;
  private dropped = false;
  private disposed = false;
  private subscribeTimer: number | null = null;
  private onBus: (event: MessageEvent<BusMessage>) => void;
  private onUnload: () => void;

  constructor(
    private readonly bus: BroadcastChannel,
    private readonly room: string,
    private readonly key: string,
    private readonly detach: () => void
  ) {
    this.onBus = (event: MessageEvent<BusMessage>) => this.receive(event.data);
    this.onUnload = () => this.leave();
    this.bus.addEventListener("message", this.onBus);
    window.addEventListener("beforeunload", this.onUnload);
  }

  on(_type: "presence", filter: { event: PresenceEvent }, handler: Handler) {
    this.handlers[filter.event].push(handler);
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
    return "ok";
  }

  presenceState() {
    return this.state;
  }

  drop() {
    this.dropped = true;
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
    this.leave();
    this.bus.removeEventListener("message", this.onBus);
    window.removeEventListener("beforeunload", this.onUnload);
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
      this.fire(was ? "sync" : "join");
      this.fire("sync");
      return;
    }

    if (msg.type === "bye" && msg.key !== this.key && this.state[msg.key]) {
      delete this.state[msg.key];
      this.fire("leave");
      this.fire("sync");
    }
  }

  private fire(event: PresenceEvent) {
    for (const handler of this.handlers[event]) handler();
  }
}
