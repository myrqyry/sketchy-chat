Pinned Chatbus source snapshot

This is a deployable copy of the verified upstream Chatbus runtime, not a separate parser or fork. Chatbus owns all 7TV v3/v4 network queries, schema normalization, identity lookup and caching. Sketchy only turns normalized NamePaint layers into visual overlays.

UPSTREAM_COMMIT records the precise upstream commit. Do not modify vendored sources directly. Update using git archive HEAD src package.json LICENSE NOTICE in the upstream Chatbus checkout, refresh UPSTREAM_COMMIT and pnpm-lock.yaml, then validate pnpm typecheck, pnpm test, and pnpm build. This strategy preserves reproducible builds without requiring access to a separate checkout.
