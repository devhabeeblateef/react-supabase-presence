# Security policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| 0.1.x   | Yes       |

## Reporting a vulnerability

Please **do not** open a public GitHub issue for security reports.

Email the maintainer via the address on [the npm package page](https://www.npmjs.com/package/react-supabase-presence), or open a [private GitHub security advisory](https://github.com/devhabeeblateef/react-supabase-presence/security/advisories/new).

Include:

- Affected version
- A short description of the issue
- Steps to reproduce, if you have them

You should hear back within 7 days. If the report is confirmed, a patched release will be published as soon as possible.

## What this package does not do

`react-supabase-presence` is a client-side React hook. It has **no install scripts**, **no production dependencies**, and **no telemetry**. It only talks to the `SupabaseClient` you pass in.

Realtime authorization, Row Level Security, and who may join a channel are configured in your Supabase project, not in this library.
