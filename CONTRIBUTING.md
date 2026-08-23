# Contributing

## Development

```bash
npm install
npm run typecheck
npm test
npm run build
```

The demo app lives in `demo/`:

```bash
npm run demo
```

## Pull requests

- Keep the hook dependency-free (no production `dependencies`; React and `supabase-js` stay peers).
- Do not add install scripts (`preinstall` / `install` / `postinstall`).
- Do not minify the published `dist/` output.
- Add or update tests next to any hook behavior change.
- Note the change in `CHANGELOG.md`.

## Publishing

Publish from GitHub Actions (OIDC) when possible so npm can attach [provenance](https://docs.npmjs.com/generating-provenance-statements):

```bash
# .github/workflows/release.yml, workflow_dispatch
npm publish --access public --provenance
```

Local publish still works with `npm publish` (no provenance).
