export const NPM_PACKAGE =
  import.meta.env.VITE_NPM_PACKAGE?.trim() ||
  "@devhabeeblateef/react-supabase-presence";

export const GITHUB_REPO =
  import.meta.env.VITE_GITHUB_REPO?.trim() ||
  "devhabeeblateef/react-supabase-presence";

export const NPM_URL = `https://www.npmjs.com/package/${NPM_PACKAGE}`;
export const GITHUB_URL = `https://github.com/${GITHUB_REPO}`;

export type PackageStats = {
  version: string;
  license: string;
  weeklyDownloads: number | null;
  monthlyDownloads: number | null;
  stars: number | null;
  forks: number | null;
  watchers: number | null;
  openIssues: number | null;
  fetched: boolean;
};

const CACHE_KEY = "rsp-demo-stats-v1";
const CACHE_MS = 10 * 60 * 1000;

function envString(key: keyof ImportMetaEnv): string | null {
  const value = import.meta.env[key];
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

function envNumber(key: keyof ImportMetaEnv): number | null {
  const raw = envString(key);
  if (raw == null) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function envOverrides(): Partial<PackageStats> {
  return {
    version: envString("VITE_STAT_NPM_VERSION") ?? undefined,
    license: envString("VITE_STAT_LICENSE") ?? undefined,
    weeklyDownloads: envNumber("VITE_STAT_NPM_WEEKLY"),
    monthlyDownloads: envNumber("VITE_STAT_NPM_MONTHLY"),
    stars: envNumber("VITE_STAT_STARS"),
    forks: envNumber("VITE_STAT_FORKS"),
    watchers: envNumber("VITE_STAT_WATCHERS"),
    openIssues: envNumber("VITE_STAT_ISSUES"),
  };
}

function applyOverrides(base: PackageStats): PackageStats {
  const over = envOverrides();
  return {
    version: over.version ?? base.version,
    license: over.license ?? base.license,
    weeklyDownloads: over.weeklyDownloads ?? base.weeklyDownloads,
    monthlyDownloads: over.monthlyDownloads ?? base.monthlyDownloads,
    stars: over.stars ?? base.stars,
    forks: over.forks ?? base.forks,
    watchers: over.watchers ?? base.watchers,
    openIssues: over.openIssues ?? base.openIssues,
    fetched: base.fetched,
  };
}

function emptyStats(): PackageStats {
  return applyOverrides({
    version: "0.2.0",
    license: "MIT",
    weeklyDownloads: null,
    monthlyDownloads: null,
    stars: null,
    forks: null,
    watchers: null,
    openIssues: null,
    fetched: false,
  });
}

type CacheShape = { at: number; stats: PackageStats };

function readCache(): PackageStats | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheShape;
    if (Date.now() - parsed.at > CACHE_MS) return null;
    return applyOverrides({ ...parsed.stats, fetched: true });
  } catch {
    return null;
  }
}

function writeCache(stats: PackageStats) {
  try {
    sessionStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ at: Date.now(), stats } satisfies CacheShape)
    );
  } catch {
    /* ignore quota */
  }
}

async function fetchJson<T>(url: string): Promise<T | null> {
  const res = await fetch(url);
  if (!res.ok) return null;
  return (await res.json()) as T;
}

export async function loadPackageStats(): Promise<PackageStats> {
  const cached = readCache();
  if (cached) return cached;

  const [npmPkg, weekly, monthly, repo] = await Promise.all([
    fetchJson<{
      "dist-tags"?: { latest?: string };
      license?: string;
    }>(`https://registry.npmjs.org/${encodeURIComponent(NPM_PACKAGE)}`),
    fetchJson<{ downloads?: number }>(
      `https://api.npmjs.org/downloads/point/last-week/${encodeURIComponent(NPM_PACKAGE)}`
    ),
    fetchJson<{ downloads?: number }>(
      `https://api.npmjs.org/downloads/point/last-month/${encodeURIComponent(NPM_PACKAGE)}`
    ),
    fetchJson<{
      stargazers_count?: number;
      forks_count?: number;
      subscribers_count?: number;
      open_issues_count?: number;
      license?: { spdx_id?: string };
    }>(`https://api.github.com/repos/${GITHUB_REPO}`),
  ]);

  const stats = applyOverrides({
    version: npmPkg?.["dist-tags"]?.latest ?? "0.2.0",
    license:
      npmPkg?.license ??
      (repo?.license?.spdx_id && repo.license.spdx_id !== "NOASSERTION"
        ? repo.license.spdx_id
        : "MIT"),
    weeklyDownloads:
      typeof weekly?.downloads === "number" ? weekly.downloads : null,
    monthlyDownloads:
      typeof monthly?.downloads === "number" ? monthly.downloads : null,
    stars:
      typeof repo?.stargazers_count === "number" ? repo.stargazers_count : null,
    forks: typeof repo?.forks_count === "number" ? repo.forks_count : null,
    watchers:
      typeof repo?.subscribers_count === "number"
        ? repo.subscribers_count
        : null,
    openIssues:
      typeof repo?.open_issues_count === "number"
        ? repo.open_issues_count
        : null,
    fetched: true,
  });

  writeCache(stats);
  return stats;
}

export function formatStat(value: number | null): string {
  if (value == null) return "—";
  if (Math.abs(value) < 1000) return String(value);
  if (Math.abs(value) < 1_000_000) {
    const k = value / 1000;
    return `${k >= 10 ? k.toFixed(0) : k.toFixed(1).replace(/\.0$/, "")}k`;
  }
  const m = value / 1_000_000;
  return `${m >= 10 ? m.toFixed(0) : m.toFixed(1).replace(/\.0$/, "")}m`;
}

export { emptyStats };
