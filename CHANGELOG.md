# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.1] - 2026-08-23

### Added

- Unit tests for `useEventPresence` (null args, subscribe, roster, reconnect, cleanup)
- `SECURITY.md` and this changelog
- CI workflow (typecheck, test, build)
- Unminified publish output plus original `src/` in the npm tarball

### Changed

- Peer dependency on `react` is now `^18 || ^19` instead of `>=18` (no floating major)
- Package metadata: `engines`, structured `author`, `publishConfig.access`

### Fixed

- Removed an unused channel ref in the hook

## [0.1.0] - 2026-08-12

### Added

- Initial release of `useEventPresence`
- Connection state machine: `connecting` → `connected` → `reconnecting`
- Live `Set` of presence keys and a roster `version` counter
