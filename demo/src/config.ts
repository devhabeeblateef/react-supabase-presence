export type DemoConfig =
  | { kind: "playground" }
  | { kind: "supabase"; url: string; key: string; source: "env" | "stored" };

const STORAGE_KEY = "rsp-demo-supabase";

export function loadConfig(): DemoConfig {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
  if (url && key) return { kind: "supabase", url, key, source: "env" };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { url?: string; key?: string };
      if (parsed.url && parsed.key) {
        return {
          kind: "supabase",
          url: parsed.url,
          key: parsed.key,
          source: "stored",
        };
      }
    }
  } catch {
    /* ignore malformed storage */
  }
  return { kind: "playground" };
}

export function saveConfig(url: string, key: string): DemoConfig {
  const config: DemoConfig = {
    kind: "supabase",
    url: url.trim(),
    key: key.trim(),
    source: "stored",
  };
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ url: config.url, key: config.key })
  );
  return config;
}

export function clearConfig(): void {
  localStorage.removeItem(STORAGE_KEY);
}

const ADJECTIVES = [
  "cedar",
  "north",
  "pale",
  "quiet",
  "brisk",
  "amber",
  "copper",
  "field",
  "night",
  "solar",
  "hollow",
  "brine",
];

const NOUNS = [
  "lark",
  "ibis",
  "mink",
  "harbor",
  "quill",
  "grove",
  "ridge",
  "mica",
  "ember",
  "kiln",
  "loam",
  "wren",
];

const NAME_PREFIX = "rsp-";

export function getTabIdentity(): string {
  if (window.name.startsWith(NAME_PREFIX)) return window.name.slice(NAME_PREFIX.length);
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const tag = Math.random().toString(16).slice(2, 5);
  const id = `${adj}-${noun}-${tag}`;
  window.name = `${NAME_PREFIX}${id}`;
  return id;
}

export function readRoom(): string {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("room")?.trim() ?? "lobby";
  return raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "lobby";
}

export function writeRoom(room: string): void {
  const params = new URLSearchParams(window.location.search);
  params.set("room", room);
  const next = `${window.location.pathname}?${params.toString()}`;
  window.history.replaceState(null, "", next);
}
