# Gauntlet loop: Clawd's Deep Dive

An adversarial review loop. Each round, parallel builders change only the files they own. The coordinator then runs one gate (typecheck, tests, build), captures deterministic screenshots and telemetry from the production build, and a fresh-context **Blind Critic** scores them against [RUBRIC.md](RUBRIC.md). The critic sees only the rubric, the PNGs and `telemetry.json`. Pass bar: **≥ 85/100**, **≥ 70 %** on every dimension, and **0** console or page errors.

## Scores

| Dimension | R1 | R2 | R3 | R4 | R5 | R6 |
|---|---|---|---|---|---|---|
| Readability (/20) | 14 | 15 | 16 | 17 | 16 | 17 |
| Telegraphs (/15) | 10 | 11 | 12 | 12 | 13 | 13 |
| Juice (/20) | 13 | 15 | 17 | 17 | 17 | 17 |
| UI / HUD (/15) | 11 | 11 | 11 | 12 | 12 | 13 |
| Pacing and climax (/15) | 9 | 10 | 12 | 12 | 12 | 12 |
| Stability (/15) | 13 | 13 | 14 | 14 | 13 | 14 |
| **Total** | **70** | **75** | **82** | **84** | **83** | **86 PASS** |

Every round had 0 console errors and 0 page errors. Each verdict is in `round-N/VERDICT.md`, next to that round's captures (WebP) and `telemetry.json`.

**Round 6 passed the bar:** 86 ≥ 85, every dimension ≥ 80 %, and 0 errors. It cleared by one point. Successive critics also differed by a point or two on similar builds (R4 84, R5 83), so read 86 as "at the bar", not comfortably above it.

## Open items

These are the remaining defects the round 6 critic listed ([round-6/VERDICT.md](round-6/VERDICT.md)):

- **The finale tally looks thin in scenario 12.** That run starts at round 8, so it honestly shows one round cleared and nothing banked yet at 0.35 s.
- **The squish flash washes the hero out** at the finale kill.
- **A warm band sits inside the abyss board frame.**
- **Wreck bubbles have low contrast**, and the hatching egg is faint.
- **The second-visit biome looks don't register.** The critic still reads rounds 4 and 5 as repeats of rounds 1 and 2, despite the lighting variants added in round 6.

Also:

- **The finale banner never covers Clawd's centre;** `tests/clearlayout.test.ts` pins this.
- **Floor art is baked on each biome change.** It costs up to about 50 ms on software GL.
- **The main bundle grew** from 745 kB to about 850 kB (gzip about 285 kB).

## Running it

```bash
npm run build
CHROMIUM_PATH=/path/to/chrome npm run gauntlet -- --out=gauntlet/latest     # all scenarios + telemetry.json
CHROMIUM_PATH=/path/to/chrome npm run gauntlet -- --dev --only=03,12 --out=/tmp/shots   # from sources, no build
```

`CHROMIUM_PATH` is only needed when Playwright's own browser is not installed. Scenarios are listed in `tools/gauntlet.mjs`. `?qa=1` exposes `window.__game.qa` (`freeze`, `step`, `telemetry`, `restore`; see `src/app/qa.ts`). Full-size PNGs stay local (gitignored); each round folder keeps WebP copies and `telemetry.json`.
