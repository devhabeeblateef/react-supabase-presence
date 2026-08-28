import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEventChat } from "../src/index";

type BroadcastHandler = (envelope: {
  type: string;
  event: string;
  payload: unknown;
}) => void;
type SubscribeCb = (status: string) => void | Promise<void>;

function createMockSupabase() {
  const handlers: Record<string, BroadcastHandler[]> = {};
  let subscribeCb: SubscribeCb | undefined;

  const channel = {
    on(_type: string, filter: { event: string }, handler: BroadcastHandler) {
      (handlers[filter.event] ??= []).push(handler);
      return channel;
    },
    subscribe(cb?: SubscribeCb) {
      subscribeCb = cb;
      return channel;
    },
    send: vi.fn(async (msg: { type: string; event: string; payload: unknown }) => {
      for (const handler of handlers[msg.event] ?? []) {
        handler({ type: "broadcast", event: msg.event, payload: msg.payload });
      }
      return "ok";
    }),
  };

  const client = {
    channel: vi.fn(() => channel),
    removeChannel: vi.fn(async () => "ok"),
  };

  return {
    client: client as unknown as SupabaseClient,
    channel,
    emit(payload: unknown) {
      for (const handler of handlers.message ?? []) {
        handler({ type: "broadcast", event: "message", payload });
      }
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

describe("useEventChat", () => {
  it("stays connecting and empty when any argument is null", async () => {
    const { result } = renderHook(() => useEventChat(null, "room", "me"));
    expect(result.current.status).toBe("connecting");
    expect(result.current.messages).toEqual([]);
    await act(async () => {
      await result.current.send("hello");
    });
  });

  it("subscribes to a self-echo chat channel and reports connected", async () => {
    const mock = createMockSupabase();
    const { result } = renderHook(() =>
      useEventChat(mock.client, "lobby", "cedar-lark")
    );

    expect(mock.client.channel).toHaveBeenCalledWith("chat:lobby", {
      config: { broadcast: { self: true } },
    });

    await act(async () => {
      await mock.subscribed();
    });

    await waitFor(() => {
      expect(result.current.status).toBe("connected");
    });
  });

  it("appends valid broadcasts and ignores junk", async () => {
    const mock = createMockSupabase();
    const { result } = renderHook(() =>
      useEventChat(mock.client, "lobby", "self")
    );

    act(() => {
      mock.emit({
        id: "m1",
        userId: "other",
        text: "  hi there  ",
        at: 10,
      });
      mock.emit({ id: "m1", userId: "other", text: "hi there", at: 10 });
      mock.emit({ userId: "other", text: "no id", at: 11 });
      mock.emit({ id: "m2", userId: "other", text: "   ", at: 12 });
      mock.emit({
        id: "m3",
        userId: "other",
        text: "second",
        at: 13,
      });
    });

    expect(result.current.messages).toEqual([
      { id: "m1", userId: "other", text: "hi there", at: 10 },
      { id: "m3", userId: "other", text: "second", at: 13 },
    ]);
  });

  it("broadcasts a trimmed message after SUBSCRIBED and keeps the echo", async () => {
    const mock = createMockSupabase();
    const { result } = renderHook(() =>
      useEventChat(mock.client, "lobby", "self")
    );

    await act(async () => {
      await mock.subscribed();
    });

    await act(async () => {
      await result.current.send("  hello room  ");
    });

    expect(mock.channel.send).toHaveBeenCalledWith({
      type: "broadcast",
      event: "message",
      payload: {
        id: expect.any(String),
        userId: "self",
        text: "hello room",
        at: expect.any(Number),
      },
    });
    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0]).toMatchObject({
      userId: "self",
      text: "hello room",
    });
  });

  it("does not send empty text or send before connected", async () => {
    const mock = createMockSupabase();
    const { result } = renderHook(() =>
      useEventChat(mock.client, "lobby", "self")
    );

    await act(async () => {
      await result.current.send("too soon");
      await result.current.send("   ");
    });
    expect(mock.channel.send).not.toHaveBeenCalled();

    await act(async () => {
      await mock.subscribed();
    });

    await act(async () => {
      await result.current.send("   ");
    });
    expect(mock.channel.send).not.toHaveBeenCalled();
  });

  it("caps the transcript at 100 messages", () => {
    const mock = createMockSupabase();
    const { result } = renderHook(() =>
      useEventChat(mock.client, "lobby", "self")
    );

    act(() => {
      for (let i = 0; i < 101; i += 1) {
        mock.emit({
          id: `m${i}`,
          userId: "other",
          text: `n${i}`,
          at: i,
        });
      }
    });

    expect(result.current.messages).toHaveLength(100);
    expect(result.current.messages[0]?.id).toBe("m1");
    expect(result.current.messages[99]?.id).toBe("m100");
  });

  it("clears messages when the room changes", () => {
    const mock = createMockSupabase();
    const { result, rerender } = renderHook(
      ({ room }) => useEventChat(mock.client, room, "self"),
      { initialProps: { room: "lobby" } }
    );

    act(() => {
      mock.emit({
        id: "m1",
        userId: "other",
        text: "stay",
        at: 1,
      });
    });
    expect(result.current.messages).toHaveLength(1);

    rerender({ room: "stage" });
    expect(result.current.messages).toEqual([]);
    expect(mock.client.channel).toHaveBeenCalledWith("chat:stage", {
      config: { broadcast: { self: true } },
    });
  });

  it("moves to reconnecting on channel errors", async () => {
    const mock = createMockSupabase();
    const { result } = renderHook(() =>
      useEventChat(mock.client, "lobby", "self")
    );

    await act(async () => {
      await mock.subscribed();
      await mock.fail("CLOSED");
    });

    expect(result.current.status).toBe("reconnecting");
  });

  it("removes the channel on unmount", () => {
    const mock = createMockSupabase();
    const { unmount } = renderHook(() =>
      useEventChat(mock.client, "lobby", "self")
    );
    unmount();
    expect(mock.client.removeChannel).toHaveBeenCalled();
  });
});
