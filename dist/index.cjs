"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  useEventPresence: () => useEventPresence
});
module.exports = __toCommonJS(index_exports);

// src/use-event-presence.ts
var import_react = require("react");
function useEventPresence(supabase, channelKey, selfId) {
  const [online, setOnline] = (0, import_react.useState)(/* @__PURE__ */ new Set());
  const [status, setStatus] = (0, import_react.useState)("connecting");
  const [version, setVersion] = (0, import_react.useState)(0);
  const channelRef = (0, import_react.useRef)(null);
  (0, import_react.useEffect)(() => {
    if (!supabase || !channelKey || !selfId) return;
    const channel = supabase.channel(`presence:${channelKey}`, {
      config: { presence: { key: selfId } }
    });
    channelRef.current = channel;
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
      channelRef.current = null;
    };
  }, [supabase, channelKey, selfId]);
  return { online, status, version };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  useEventPresence
});
