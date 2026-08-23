/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_NPM_PACKAGE?: string;
  readonly VITE_GITHUB_REPO?: string;
  readonly VITE_STAT_NPM_VERSION?: string;
  readonly VITE_STAT_LICENSE?: string;
  readonly VITE_STAT_NPM_WEEKLY?: string;
  readonly VITE_STAT_NPM_MONTHLY?: string;
  readonly VITE_STAT_STARS?: string;
  readonly VITE_STAT_FORKS?: string;
  readonly VITE_STAT_WATCHERS?: string;
  readonly VITE_STAT_ISSUES?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
