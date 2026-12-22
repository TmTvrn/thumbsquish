# Gauntlet rubric: Clawd's Deep Dive

A push-and-squish undersea maze arcade game for the browser: the hero swims a 15×11 grid of bubbles, shoves bubbles down lanes to squish fish, pops blocked bubbles, and clears each round before the time bonus runs out. Eight rounds across four biomes (Sunlit Shallows, Coral Reef, Sunken Wreck, Abyss), ending in round 8, "Rock Bottom", and an ending screen.

Each review round scores **numbered full-viewport screenshots** (1280×720) and a **telemetry.json** captured from the production build by a deterministic harness: the game's real-time clock is frozen and frames are stepped at a fixed dt, so every picture is an exact moment (for example 0.3 s after the third squish). The telemetry gives, per shot, the scenario, the game state that produced it, and every console error, warning, page error and failed or external request.

## Reference benchmarks (traits to measure against, not to copy)

1. **Pac-Man Championship Edition DX**: a maze you read in one glance at full speed. Board, walls and actors separate cleanly from the background; every enemy type has its own colour and silhouette; speed, music and density escalate visibly; near misses slow time; long chains pay out with stacked score popups.
2. **Peggle**: celebration scaled to the achievement. The decisive hit gets a zoom, slow-down and a huge central callout; the end of a level is a spectacle (fireworks, cascading tallies, a fanfare). Every hit is seen and heard.
3. **Rayman Legends (underwater stages)**: painterly, layered depth with characters that pop out of busy backgrounds through rim light, outline and value contrast; squash and stretch on every action; a living environment (light shafts, particles, swaying flora) that never hides gameplay.

## Scoring (100 points)

Score only what visibly rendered in the screenshots or is recorded in telemetry. Code that may exist but is not visible earns nothing. A dimension's percentage is its score divided by its maximum.

| # | Dimension | Max | What earns points |
|---|---|---|---|
| 1 | **Silhouette and colour readability** | 20 | Instant figure-ground separation of the hero, each fish kind and each bubble kind (plain, bouncy blue/purple, jewel, dynamite, egg) against every biome's seabed. No camouflaged or muddy entities. Consistent colour coding. The board reads at a glance. |
| 2 | **Telegraph clarity and fairness** | 15 | Dangers are visible before they hit: egg crack stages and hatch warnings, enemy tells (aim lines, crackle, panting), lit-fuse blast footprints, push target hints, bounce pips, hurry state. A player could predict what happens next from the picture. |
| 3 | **Juice, VFX and kinetic energy** | 20 | Squish, splat, pop and explosion effects with real punch: particles, rings, shockwaves, flash, screen motion, trails, squash and stretch, score popups, callouts. Peak moments look like peak moments. |
| 4 | **World and UI cohesion, HUD** | 15 | Framing, panel hierarchy and typography feel like one crafted product. No overlaps, clipping, truncation, illegible text or stray elements. HUD state (score, bonus, multiplier, lives, enemies left) is clear and matches the action. Menus, cards and banners share one visual language. |
| 5 | **Pacing, escalation and climax spectacle** | 15 | A clear arc from title to intro, gameplay, set pieces, round clear and game over. Later rounds and biomes look and feel more intense than early ones. Celebrations scale with achievement; the finale round reads as a finale. |
| 6 | **Technical stability and polish** | 15 | Zero console errors, page errors, failed or external requests and dead render modules in telemetry. Telemetry agrees with the pictures (state shown = state recorded). Crisp text, no rendering artifacts, no half-drawn frames. |

## Pass bar

- Total **>= 85 / 100**, and
- **>= 70 %** on every dimension (at least 14/20, 10.5/15), and
- **0** console errors and **0** page errors in telemetry.

`environmentDriverWarnings` in telemetry are "GPU stall due to ReadPixels" lines that the headless software-GL browser also logs for a bare WebGL canvas (see `control` in telemetry); they are not counted against the game. Every other warning counts.

## Judge output

1. A score table: each dimension's score, max and percentage, with one or two sentences of evidence citing shot numbers.
2. Total, and PASS or FAIL against the bar.
3. If FAIL: the **top 5 highest-leverage concrete defects**, ranked, each with the shot(s) that show it, what is wrong, and what "fixed" would look like in a screenshot.
