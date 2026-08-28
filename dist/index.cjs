'use strict';

var react = require('react');

// src/use-event-presence.ts
function useEventPresence(supabase, channelKey, selfId) {
  const [online, setOnline] = react.useState(/* @__PURE__ */ new Set());
  const [status, setStatus] = react.useState("connecting");
  const [version, setVersion] = react.useState(0);
  react.useEffect(() => {
    if (!supabase || !channelKey || !selfId) return;
    const channel = supabase.channel(`presence:${channelKey}`, {
      config: { presence: { key: selfId } }
    });
    const readState = () => {
      const state = channel.presenceState();
      setOnline(new Set(Object.keys(state)));
      setVersion((v) => v + 1);
    };
    channel.on("presence", { event: "sync" }, readState).on("presence", { event: "join" }, readState).on("presence", { event: "leave" }, readState).subscribe(async (subStatus) => {
      if (subStatus === "SUBSCRIBED") {
        await channel.track({ user_id: selfId, at: Date.now() });
        setStatus("connected");
      } else if (subStatus === "CHANNEL_ERROR" || subStatus === "TIMED_OUT" || subStatus === "CLOSED") {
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
    };
  }, [supabase, channelKey, selfId]);
  return { online, status, version };
}
var EVENT = "message";
var MAX_TEXT = 500;
var MAX_MESSAGES = 100;
function newId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
function readMessage(value) {
  if (!value || typeof value !== "object") return null;
  const raw = value;
  if (typeof raw.id !== "string" || raw.id.length === 0) return null;
  if (typeof raw.userId !== "string" || raw.userId.length === 0) return null;
  if (typeof raw.text !== "string") return null;
  if (typeof raw.at !== "number" || !Number.isFinite(raw.at)) return null;
  const text = raw.text.trim().slice(0, MAX_TEXT);
  if (!text) return null;
  return { id: raw.id, userId: raw.userId, text, at: raw.at };
}
function useEventChat(supabase, channelKey, selfId) {
  const [messages, setMessages] = react.useState([]);
  const [status, setStatus] = react.useState("connecting");
  const channelRef = react.useRef(null);
  const statusRef = react.useRef(status);
  statusRef.current = status;
  react.useEffect(() => {
    if (!supabase || !channelKey || !selfId) return;
    setMessages([]);
    setStatus("connecting");
    const channel = supabase.channel(`chat:${channelKey}`, {
      config: { broadcast: { self: true } }
    });
    channelRef.current = channel;
    channel.on("broadcast", { event: EVENT }, ({ payload }) => {
      const message = readMessage(payload);
      if (!message) return;
      setMessages((prev) => {
        if (prev.some((item) => item.id === message.id)) return prev;
        const next = [...prev, message];
        return next.length > MAX_MESSAGES ? next.slice(-MAX_MESSAGES) : next;
      });
    }).subscribe((subStatus) => {
      if (subStatus === "SUBSCRIBED") {
        setStatus("connected");
      } else if (subStatus === "CHANNEL_ERROR" || subStatus === "TIMED_OUT" || subStatus === "CLOSED") {
        setStatus("reconnecting");
      }
    });
    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [supabase, channelKey, selfId]);
  const send = react.useCallback(
    async (raw) => {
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
          at: Date.now()
        }
      });
    },
    [selfId]
  );
  return { messages, status, send };
}

exports.useEventChat = useEventChat;
exports.useEventPresence = useEventPresence;
