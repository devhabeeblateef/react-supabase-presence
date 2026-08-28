# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-08-28

### Added

- `useEventChat` hook for ephemeral live chat over Supabase Realtime Broadcast (`chat:{channelKey}`)
- Occupancy demo includes a live chat room (in-browser playground and your own project)
- Copy-paste sample [`examples/live-chat.tsx`](./examples/live-chat.tsx)
- Unit tests for `useEventChat` (null args, subscribe, send, roster, reconnect, cleanup)

## [0.1.1] - 2026-08-23

### Added

- Unit tests for `useEventPresence` (null args, subscribe, roster, reconnect, cleanup)
- CI workflow (typecheck, test, build)
- Unminified publish output plus original `src/` in the npm tarball
- `SECURITY.md`, `CONTRIBUTING.md`, and this changelog

### Changed

- Package name is `@devhabeeblateef/react-supabase-presence` on npmjs.org
- Unscoped `react-supabase-presence` is deprecated; install the scoped package instead
- Peer dependency on `react` is now `^18 || ^19` instead of `>=18`
- Package metadata: `engines`, structured `author`, `publishConfig.access`

### Fixed

- Removed an unused channel ref in the hook

## [0.1.0] - 2026-08-12

### Added

- Initial public release extracted from production Attendify presence engine
- `useEventPresence` React hook for Supabase Realtime Presence
- Connection state machine: `connecting` → `connected` → `reconnecting`
- Live `Set` of presence keys and a roster `version` counter
