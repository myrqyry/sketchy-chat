# Decorative motion lifecycle

Ink-boil and doodle timelines use a scoped animation budget. Ten
consecutive samples below 45 FPS reduce registered decorative speeds to 70%
of their original values; ten consecutive samples above 55 FPS restore the original
speeds. The global GSAP clock and message entry/exit timelines are not
throttled. Decorative timelines created during playback inherit the current budget.

Each scribble box stops its decorative loops when offscreen or the
document is hidden. Reduced motion displays the first ink frame and
suppresses the one-shot ink reveal, rather than slowing the global clock.
Unmount and geometry rebuild dispose the registered timelines and
observers. Entry/exit/alert effects also honor reduced motion locally.
The budget does not change SVG geometry, provider transport or saved settings.

Verification: run `pnpm test`, `pnpm typecheck`, `pnpm build`.
Run node scripts/check-decorative-motion.mjs for the real Chromium
component fixture (Playwright installed locally; PLAYWRIGHT_ENTRY and
BROWSER_BIN override the defaults). The fixture checks ink-frame cycling,
offscreen pause/resume, budget recovery, reduced motion, unaffected
global/entry clocks, and unmount cleanup.
Run `pnpm lint` for the repository lint check. The Chromium fixture does not qualify OBS/CEF integration.
