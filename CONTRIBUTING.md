# Contributing

Thanks for helping with `@devhabeeblateef/react-supabase-presence`.

## Setup

Node 18+. From the repo root:

```bash
npm install
npm run typecheck
npm test
npm run build
```

## Demo

```bash
npm run demo
```

That starts the Vite occupancy board at `http://localhost:5173`. Open a second tab on the same URL to see presence and live chat. Optional: copy `demo/.env.example` to `demo/.env.local` and set `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` to point the board at a real project.

Live site: [react-supabase-presence-demo.vercel.app](https://react-supabase-presence-demo.vercel.app)

Copy-paste samples: [`examples/`](./examples).

## Issues

Open a GitHub issue: [devhabeeblateef/react-supabase-presence/issues](https://github.com/devhabeeblateef/react-supabase-presence/issues).

Include:

- What you expected vs what happened
- Package version (`@devhabeeblateef/react-supabase-presence`)
- React and `@supabase/supabase-js` versions
- A minimal snippet if you can

Security reports: see [SECURITY.md](./SECURITY.md). Do not file those as public issues.

## Coding standards

- TypeScript, `strict: true`. No `any` unless a test mock requires it.
- The published hooks have **no production `dependencies`**. React and `supabase-js` stay **peerDependencies**.
- Do not add install scripts (`preinstall` / `install` / `postinstall`).
- Do not minify `dist/`. Keep published JS readable.
- Match existing naming, comments, and file layout in `src/`.
- Comments only for non-obvious constraints.
- Add or update tests in `test/` when hook behavior changes.
- Record user-facing changes in [CHANGELOG.md](./CHANGELOG.md).
- Do not add features to `legacy-unscoped/` — that package is deprecated.

PRs should pass `npm run typecheck`, `npm test`, and `npm run build`.

## Publishing

The maintained package on npmjs.org is **`@devhabeeblateef/react-supabase-presence`**. Do not publish `legacy-unscoped/`.

1. Bump `version` in `package.json` (semver: additive API is minor).
2. Move `[Unreleased]` notes in [CHANGELOG.md](./CHANGELOG.md) under the new version.
3. Confirm `npm run typecheck`, `npm test`, and `npm run build` pass (`prepublishOnly` runs them too).
4. Commit, tag `vX.Y.Z`, and push.
5. Publish:

```bash
npm login
npm publish --dry-run
npm publish --access public
```

`publishConfig.access` is `public`. There is also a `Release` GitHub Actions workflow (`workflow_dispatch`) that publishes with `NPM_TOKEN`.
