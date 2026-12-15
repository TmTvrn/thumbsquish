# Gauntlet loop: Clawd's Deep Dive

An adversarial review loop. Each round, parallel builders change only the files they own. The coordinator then runs one gate (typecheck, tests, build), captures deterministic screenshots and telemetry from the production build, and a fresh-context **Blind Critic** scores them against [RUBRIC.md](RUBRIC.md). The critic sees only the rubric, the PNGs and `telemetry.json`. Pass bar: **≥ 85/100**, **≥ 70 %** on every dimension, and **0** console or page errors.

## Scores

| Dimension | Round 1 | Round 2 | Round 3 |
|---|---|---|---|
| Silhouette and colour readability (/20) | 14 | 15 | not scored |
| Telegraph clarity and fairness (/15) | 10 | 11 | not scored |
| Juice, VFX and kinetic energy (/20) | 13 | 15 | not scored |
| World and UI cohesion, HUD (/15) | 11 | 11 | not scored |
| Pacing, escalation and climax (/15) | 9 | 10 | not scored |
| Technical stability and polish (/15) | 13 | 13 | not scored |
| **Total** | **70 FAIL** | **75 FAIL** | **not scored** |
| Console / page errors | 0 / 0 | 0 / 0 | 0 / 0 |

Round 3 was built, gated and captured (`round-3/`, 13 shots, 0 errors, warnings, failed requests or dead modules). The session was wrapped up before its critic finished, so **round 3 has no score yet**. Verdicts: [round 1](round-1/VERDICT.md), [round 2](round-2/VERDICT.md).

## What each round changed

- **Round 1 (baseline):** the game as it was, plus the QA bridge and capture harness.
- **Round 2:**
  - single-slot opaque callouts and scaled celebrations;
  - fire blasts, crisp chain popups, splats and a red fuse footprint;
  - a living abyss and finale stage with floors tuned for contrast;
  - a saturated hero (the respawn blink no longer fades him), outlined fish and bolder tells.
- **Round 3:**
  - Final-blow slow motion and a camera punch on every round clear.
  - An "ABYSS CONQUERED!" climax when round 8 is cleared; a KA-BOOM callout and white-hot flash on big blasts; HURRY says the fish go berserk.
  - An exact HUD score and a cascading tally.
  - Fish about twice as tall; Voltz drawn as the coiled eel from its card; berserk fish keep their colour; bold wind-up tells.
  - Floor art for each biome.
  - One shared round-clear layout pick (`src/render/ui/clearlayout.ts`).

## Open items for the next round

1. **Judge round 3 first.** Its fixes target round 2's top 5 defects (peaks under-scaled, weak tells, small fish, HUD overlaps and mismatches, drab mid-game biomes), but no critic has confirmed them.
2. The finale banner is taller than an ordinary clear's, so it can cover Clawd when he stands at the exact arena centre (2 of 165 cells; pinned in `tests/clearlayout.test.ts`).
3. The new floor art is baked once per biome change. It costs 8–47 ms on software GL and could drop a frame at a round change on slow machines.
4. An EXTRA air bubble was seen crossing the bottom arena frame (bubbles/fx).
5. Scenario 10 shows whichever enemy tell fires first (in practice a Spitz pop wind-up). A dedicated Voltz-push or Spitz-charge shot would show the other tells.
6. The main bundle grew from 745 kB to 851 kB (gzip 247 kB to 285 kB).

## Running it

```bash
npm run build
CHROMIUM_PATH=/path/to/chrome npm run gauntlet -- --out=gauntlet/latest     # all scenarios + telemetry.json
CHROMIUM_PATH=/path/to/chrome npm run gauntlet -- --dev --only=03,12 --out=/tmp/shots   # from sources, no build
```

`CHROMIUM_PATH` is only needed when Playwright's own browser is not installed. Scenarios are listed in `tools/gauntlet.mjs`. `?qa=1` exposes `window.__game.qa` (`freeze`, `step`, `telemetry`, `restore`; see `src/app/qa.ts`). Full-size PNGs stay local (gitignored); each round folder keeps WebP copies and `telemetry.json`.
