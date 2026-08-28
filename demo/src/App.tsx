import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  useEventChat,
  useEventPresence,
} from "@devhabeeblateef/react-supabase-presence";
import type {
  ChatMessage,
  PresenceStatus,
} from "@devhabeeblateef/react-supabase-presence";
import {
  clearConfig,
  getTabIdentity,
  loadConfig,
  readRoom,
  saveConfig,
  writeRoom,
  type DemoConfig,
} from "./config";
import { createLocalRealtimeClient } from "./local-realtime-client";
import {
  emptyStats,
  formatStat,
  GITHUB_URL,
  loadPackageStats,
  NPM_URL,
  type PackageStats,
} from "./stats";

type LogKind = "join" | "leave" | "status" | "info";

type LogItem = {
  id: number;
  at: string;
  kind: LogKind;
  text: string;
};

const STATES: { id: PresenceStatus; label: string; blurb: string }[] = [
  {
    id: "connecting",
    label: "connecting",
    blurb: "Opening the Realtime channel. Nothing is tracked yet.",
  },
  {
    id: "connected",
    label: "connected",
    blurb: "Channel is SUBSCRIBED and this tab has been tracked.",
  },
  {
    id: "reconnecting",
    label: "reconnecting",
    blurb: "Socket errored, timed out, or closed. Waiting to subscribe again.",
  },
];

function stampFrom(at: number): string {
  const d = new Date(at);
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

function nowStamp(): string {
  return stampFrom(Date.now());
}

function hueFromId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) {
    h = (h * 33 + id.charCodeAt(i)) % 360;
  }
  return h;
}

function usePackageStats(): PackageStats {
  const [stats, setStats] = useState<PackageStats>(() => emptyStats());

  useEffect(() => {
    let cancelled = false;
    void loadPackageStats()
      .then((next) => {
        if (!cancelled) setStats(next);
      })
      .catch(() => {
        if (!cancelled) setStats(emptyStats());
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return stats;
}

export function App() {
  const stats = usePackageStats();
  const [config, setConfig] = useState<DemoConfig>(() => loadConfig());

  return (
    <div className="shell">
      <Header stats={stats} />
      <StatsStrip stats={stats} />
      <Board
        key={config.kind === "playground" ? "playground" : config.url}
        config={config}
        onUseSupabase={(url, key) => setConfig(saveConfig(url, key))}
        onReset={() => {
          clearConfig();
          setConfig({ kind: "playground" });
        }}
      />
    </div>
  );
}

function Header({ stats }: { stats: PackageStats }) {
  return (
    <header className="top">
      <div className="brand-block">
        <p className="brand">react-supabase-presence</p>
        <p className="sub">
          v{stats.version} · {stats.license} · occupancy + live chat
        </p>
      </div>
      <nav className="nav">
        <a href={NPM_URL} target="_blank" rel="noreferrer">
          npm
        </a>
        <a href={GITHUB_URL} target="_blank" rel="noreferrer">
          GitHub
        </a>
        <a
          href="https://github.com/devhabeeblateef/react-supabase-presence/tree/main/examples"
          target="_blank"
          rel="noreferrer"
        >
          Examples
        </a>
      </nav>
    </header>
  );
}

function StatsStrip({ stats }: { stats: PackageStats }) {
  const items = [
    {
      label: "npm week",
      value: formatStat(stats.weeklyDownloads),
      href: NPM_URL,
    },
    {
      label: "npm month",
      value: formatStat(stats.monthlyDownloads),
      href: NPM_URL,
    },
    { label: "version", value: stats.version, href: NPM_URL },
    {
      label: "stars",
      value: formatStat(stats.stars),
      href: `${GITHUB_URL}/stargazers`,
    },
    {
      label: "forks",
      value: formatStat(stats.forks),
      href: `${GITHUB_URL}/forks`,
    },
    {
      label: "issues",
      value: formatStat(stats.openIssues),
      href: `${GITHUB_URL}/issues`,
    },
    {
      label: "watchers",
      value: formatStat(stats.watchers),
      href: GITHUB_URL,
    },
  ];

  return (
    <section className="stats" aria-label="Package and repository stats">
      {items.map((item) => (
        <a key={item.label} className="stat" href={item.href} target="_blank" rel="noreferrer">
          <span className="stat-value">{item.value}</span>
          <span className="stat-label">{item.label}</span>
        </a>
      ))}
    </section>
  );
}

function Board({
  config,
  onUseSupabase,
  onReset,
}: {
  config: DemoConfig;
  onUseSupabase: (url: string, key: string) => void;
  onReset: () => void;
}) {
  const selfId = useMemo(() => getTabIdentity(), []);
  const [room, setRoom] = useState(() => readRoom());
  const [roomDraft, setRoomDraft] = useState(room);
  const [dropping, setDropping] = useState(false);
  const [slowConnect, setSlowConnect] = useState(false);
  const [log, setLog] = useState<LogItem[]>([]);
  const logId = useRef(0);
  const prevOnline = useRef<Set<string>>(new Set());
  const prevStatus = useRef<PresenceStatus | null>(null);
  const dropTimer = useRef<number | null>(null);

  const supabase = useMemo<SupabaseClient>(
    () =>
      config.kind === "playground"
        ? createLocalRealtimeClient()
        : createClient(config.url, config.key),
    [config]
  );

  const { online, status, version } = useEventPresence(
    supabase,
    room,
    selfId
  );
  const {
    messages,
    status: chatStatus,
    send,
  } = useEventChat(supabase, room, selfId);

  function pushLog(kind: LogKind, text: string) {
    logId.current += 1;
    const item: LogItem = {
      id: logId.current,
      at: nowStamp(),
      kind,
      text,
    };
    setLog((prev) => [item, ...prev].slice(0, 12));
  }

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (status === "connecting") setSlowConnect(true);
    }, 6000);
    return () => window.clearTimeout(t);
  }, [status, config]);

  useEffect(() => {
    if (status !== "connecting") setSlowConnect(false);
  }, [status]);

  useEffect(() => {
    if (prevStatus.current !== status) {
      if (prevStatus.current) {
        pushLog("status", `${prevStatus.current} → ${status}`);
      } else {
        pushLog("status", `started in ${status}`);
      }
      prevStatus.current = status;
    }

    const prev = prevOnline.current;
    for (const id of online) {
      if (!prev.has(id)) {
        pushLog("join", id === selfId ? `${id} (you) joined` : `${id} joined`);
      }
    }
    for (const id of prev) {
      if (!online.has(id)) {
        pushLog("leave", `${id} left`);
      }
    }
    prevOnline.current = new Set(online);
  }, [online, status, version, selfId]);

  useEffect(() => {
    return () => {
      if (dropTimer.current) window.clearTimeout(dropTimer.current);
    };
  }, []);

  function applyRoom(next: string) {
    const cleaned = next.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "lobby";
    setRoom(cleaned);
    setRoomDraft(cleaned);
    writeRoom(cleaned);
    pushLog("info", `moved to room ${cleaned}`);
  }

  function openSecondTab() {
    window.open(window.location.href, "_blank");
    pushLog("info", "opened a second tab — watch for a join");
  }

  function simulateDrop() {
    if (dropping) return;
    setDropping(true);
    pushLog("info", "closing the Realtime socket");
    supabase.realtime.disconnect(1000, "demo-drop");
    dropTimer.current = window.setTimeout(() => {
      supabase.realtime.connect();
      pushLog("info", "re-opening the socket");
      setDropping(false);
      dropTimer.current = null;
    }, 2800);
  }

  const others = [...online].filter((id) => id !== selfId).sort();
  const selfPresent = online.has(selfId);

  return (
    <main className="board">
      <section className={`signal status-${status}`} aria-live="polite">
        <p className="kicker">
          {config.kind === "playground"
            ? "connection state · in-browser playground"
            : "connection state · supabase realtime"}
        </p>
        <div className="signal-row">
          <span className="lamp" aria-hidden="true" />
          <h1>{status}</h1>
        </div>
        <p className="meta">
          <span>{online.size} present</span>
          <span>{messages.length} chats</span>
          <span>v{version}</span>
          <span>room {room}</span>
          <span className="you-chip">{selfId}</span>
        </p>
        {slowConnect && config.kind === "supabase" ? (
          <p className="hint">
            Still connecting. Confirm Realtime is enabled on the project.{" "}
            {config.source === "stored" ? (
              <button type="button" className="text-btn" onClick={onReset}>
                Back to the in-browser playground
              </button>
            ) : null}
          </p>
        ) : null}

        <div className="actions">
          <button type="button" onClick={openSecondTab}>
            Open a second tab
          </button>
          <button
            type="button"
            className="ghost"
            onClick={simulateDrop}
            disabled={dropping}
          >
            {dropping ? "Dropping socket…" : "Simulate network drop"}
          </button>
          <form
            className="room-form"
            onSubmit={(e) => {
              e.preventDefault();
              applyRoom(roomDraft);
            }}
          >
            <label>
              Room
              <input
                value={roomDraft}
                onChange={(e) => setRoomDraft(e.target.value)}
                spellCheck={false}
              />
            </label>
            <button type="submit" className="ghost">
              Join
            </button>
          </form>
        </div>
      </section>

      <section className="panel roster-panel">
        <header className="panel-head">
          <h2>Present</h2>
          <span>{online.size}</span>
        </header>
        {online.size === 0 ? (
          <p className="empty">
            Nobody is tracked yet. Wait until status is connected, then open a
            second tab.
          </p>
        ) : (
          <ul className="roster">
            {selfPresent ? (
              <li className="you">
                <span
                  className="avatar"
                  style={{ ["--h" as string]: String(hueFromId(selfId)) }}
                />
                {selfId}
                <em>you</em>
              </li>
            ) : null}
            {others.map((id) => (
              <li key={id}>
                <span
                  className="avatar"
                  style={{ ["--h" as string]: String(hueFromId(id)) }}
                />
                {id}
              </li>
            ))}
          </ul>
        )}
      </section>

      <ChatPanel
        selfId={selfId}
        messages={messages}
        status={chatStatus}
        send={send}
      />

      <section className="panel try-panel">
        <header className="panel-head">
          <h2>Try this</h2>
        </header>
        <ol className="try">
          <li>
            <strong>Open a second tab.</strong> Each tab gets its own identity.
            Watch a join land on the roster and the version tick.
          </li>
          <li>
            <strong>Send a chat.</strong> Broadcast lands in every tab on this
            room. History is in-memory only — refresh clears it.
          </li>
          <li>
            <strong>Close that tab.</strong> Presence untracks. The other name
            leaves the list.
          </li>
          <li>
            <strong>Simulate a network drop.</strong> The socket closes. Status
            should move to reconnecting, then back to connected.
          </li>
        </ol>
      </section>

      <section className="panel machine">
        <header className="panel-head">
          <h2>State transitions</h2>
        </header>
        <div className="states">
          {STATES.map((s, i) => (
            <article
              key={s.id}
              className={s.id === status ? "on" : undefined}
              data-state={s.id}
            >
              <p className="state-label">
                {String(i + 1).padStart(2, "0")} {s.label}
              </p>
              <p>{s.blurb}</p>
            </article>
          ))}
        </div>
        <p className="explain">
          The hook starts in <code>connecting</code>. <code>SUBSCRIBED</code> +
          track moves it to <code>connected</code>.{" "}
          <code>CHANNEL_ERROR</code>, <code>TIMED_OUT</code>, or{" "}
          <code>CLOSED</code> flip it to <code>reconnecting</code> until
          subscribe succeeds again.
        </p>
      </section>

      <section className="panel log-panel">
        <header className="panel-head">
          <h2>Event log</h2>
        </header>
        {log.length === 0 ? (
          <p className="empty">Waiting for the first event.</p>
        ) : (
          <ol className="log">
            {log.map((item) => (
              <li key={item.id} data-kind={item.kind}>
                <time>{item.at}</time>
                <span>{item.text}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <footer className="foot">
        <p>
          {config.kind === "playground"
            ? "This playground uses the real hooks over BroadcastChannel in your browser — no URL or key."
            : config.source === "env"
              ? "Using VITE_SUPABASE_* from the environment."
              : "Using a Supabase project stored in this browser."}{" "}
          {config.kind === "supabase" && config.source === "stored" ? (
            <button type="button" className="text-btn" onClick={onReset}>
              Back to playground
            </button>
          ) : null}
        </p>
        {config.kind === "playground" ? (
          <ProjectForm onSave={onUseSupabase} />
        ) : (
          <p className="foot-note">
            Stats from npm + GitHub, cached 10 minutes. Override with{" "}
            <code>VITE_STAT_*</code>.
          </p>
        )}
      </footer>
    </main>
  );
}

function ChatPanel({
  selfId,
  messages,
  status,
  send,
}: {
  selfId: string;
  messages: ChatMessage[];
  status: PresenceStatus;
  send: (text: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLUListElement>(null);
  const connected = status === "connected";

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const text = draft;
    setDraft("");
    void send(text);
  }

  return (
    <section className="panel chat-panel">
      <header className="panel-head">
        <h2>Live chat</h2>
        <span>{status}</span>
      </header>
      {messages.length === 0 ? (
        <p className="empty chat-body">
          No messages yet. Open a second tab and say hello — chat is ephemeral
          Broadcast, not a table.
        </p>
      ) : (
        <ul className="chat-list chat-body" ref={listRef}>
          {messages.map((item) => {
            const mine = item.userId === selfId;
            return (
              <li key={item.id} className={mine ? "you" : undefined}>
                <span
                  className="avatar"
                  style={{ ["--h" as string]: String(hueFromId(item.userId)) }}
                />
                <div>
                  <p className="chat-meta">
                    <strong>{mine ? `${item.userId} (you)` : item.userId}</strong>
                    <time dateTime={new Date(item.at).toISOString()}>
                      {stampFrom(item.at)}
                    </time>
                  </p>
                  <p className="chat-text">{item.text}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <form className="chat-compose" onSubmit={submit}>
        <label className="sr-only" htmlFor="chat-draft">
          Message
        </label>
        <input
          id="chat-draft"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={500}
          placeholder={connected ? "Message this room" : "Waiting to connect…"}
          disabled={!connected}
          autoComplete="off"
        />
        <button type="submit" disabled={!connected || draft.trim().length === 0}>
          Send
        </button>
      </form>
    </section>
  );
}

function ProjectForm({ onSave }: { onSave: (url: string, key: string) => void }) {
  const [url, setUrl] = useState("");
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const nextUrl = url.trim();
    const nextKey = key.trim();
    if (!/^https:\/\//i.test(nextUrl)) {
      setError("Project URL must start with https://");
      return;
    }
    if (nextKey.length < 20) {
      setError("That does not look like an anon or publishable key.");
      return;
    }
    setError(null);
    onSave(nextUrl, nextKey);
  }

  return (
    <details className="project-form">
      <summary>Optional: point this board at your Supabase project</summary>
      <p>
        The hooks never take a URL or key — only a client. This form is just
        how the standalone demo builds one.
      </p>
      <form onSubmit={submit}>
        <label>
          Project URL
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://xxxx.supabase.co"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <label>
          Anon / publishable key
          <input
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="eyJ… or sb_publishable_…"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        {error ? <p className="form-error">{error}</p> : null}
        <button type="submit">Use this project</button>
      </form>
    </details>
  );
}
