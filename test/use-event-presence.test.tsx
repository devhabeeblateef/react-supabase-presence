import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEventPresence } from "../src/index";

type PresenceHandler = () => void;
type SubscribeCb = (status: string) => void | Promise<void>;

function createMockSupabase() {
  const handlers: Record<string, PresenceHandler[]> = {};
  let subscribeCb: SubscribeCb | undefined;
  let state: Record<string, unknown> = {};

  const channel = {
    on(
      _type: string,
      filter: { event: string },
      handler: PresenceHandler
    ) {
      (handlers[filter.event] ??= []).push(handler);
      return channel;
    },
    subscribe(cb?: SubscribeCb) {
      subscribeCb = cb;
      return channel;
    },
    track: vi.fn(async () => "ok"),
    presenceState: vi.fn(() => state),
  };

  const client = {
    channel: vi.fn(() => channel),
    removeChannel: vi.fn(async () => "ok"),
  };

  return {
    client: client as unknown as SupabaseClient,
    channel,
    emit(event: "sync" | "join" | "leave", nextState: Record<string, unknown>) {
      state = nextState;
      for (const handler of handlers[event] ?? []) handler();
    },
    async subscribed() {
      await subscribeCb?.("SUBSCRIBED");
    },
    async fail(status: "CHANNEL_ERROR" | "TIMED_OUT" | "CLOSED") {
      await subscribeCb?.(status);
    },
  };
}

afterEach(() => {
  cleanup();
});

describe("useEventPresence", () => {
  it("stays connecting and empty when any argument is null", () => {
    const { result } = renderHook(() => useEventPresence(null, "room", "me"));
    expect(result.current.status).toBe("connecting");
    expect(result.current.online.size).toBe(0);
    expect(result.current.version).toBe(0);
  });

  it("tracks self and reports connected after SUBSCRIBED", async () => {
    const mock = createMockSupabase();
    const { result } = renderHook(() =>
      useEventPresence(mock.client, "lobby", "cedar-lark")
    );

    expect(mock.client.channel).toHaveBeenCalledWith("presence:lobby", {
      config: { presence: { key: "cedar-lark" } },
    });

    await act(async () => {
      await mock.subscribed();
    });

    await waitFor(() => {
      expect(result.current.status).toBe("connected");
    });
    expect(mock.channel.track).toHaveBeenCalledWith({
      user_id: "cedar-lark",
      at: expect.any(Number),
    });
  });

  it("rebuilds the roster on join and leave", async () => {
    const mock = createMockSupabase();
    const { result } = renderHook(() =>
      useEventPresence(mock.client, "lobby", "self")
    );

    act(() => {
      mock.emit("join", { self: [{}], other: [{}] });
    });

    expect([...result.current.online].sort()).toEqual(["other", "self"]);
    expect(result.current.version).toBe(1);

    act(() => {
      mock.emit("leave", { self: [{}] });
    });

    expect([...result.current.online]).toEqual(["self"]);
    expect(result.current.version).toBe(2);
  });

  it("moves to reconnecting on channel errors", async () => {
    const mock = createMockSupabase();
    const { result } = renderHook(() =>
      useEventPresence(mock.client, "lobby", "self")
    );

    await act(async () => {
      await mock.subscribed();
      await mock.fail("CHANNEL_ERROR");
    });

    expect(result.current.status).toBe("reconnecting");
  });

  it("removes the channel on unmount", () => {
    const mock = createMockSupabase();
    const { unmount } = renderHook(() =>
      useEventPresence(mock.client, "lobby", "self")
    );
    unmount();
    expect(mock.client.removeChannel).toHaveBeenCalled();
  });
});
