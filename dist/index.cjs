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

exports.useEventPresence = useEventPresence;
