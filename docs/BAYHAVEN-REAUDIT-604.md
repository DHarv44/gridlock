# Bayhaven menu and camera re-audit · Update #604

December 13, 2026 · Priority 8 · [Control build #603](https://github.com/TlKGames/gridlock/commit/56fa6e2ff9db1d67e199adef2c7fa7fb3a30c6da)

**Menus passed at all five sizes and all nine hard rendering limits passed. Physical GPU verification remains open.** The browser here uses SwiftShader. Its frame times cannot predict performance on a gaming laptop.

## Menu results

The title now sizes rows from the height left after the logo, news and character credit. Long update headings use smaller mixed-case text. Bindings can wrap below their actions, and wide text inputs get their own line. Scrolling remains available at extreme zoom.

| Viewport | #603 overflow without invite | #603 with invite | #604 with invite and Continue | #604 flags across 89 screens and states |
|---|---:|---:|---:|---:|
| 1280 × 800 | 0 px | 20 px | 0 px | 0 |
| 1366 × 768 | 0 px | 52 px | 0 px | 0 |
| 1024 × 700 | 0 px | 27 px | 0 px | 0 |
| 800 × 600 | 61 px | 127 px | 0 px | 0 |
| 390 × 844 | 7 px | 72 px | 0 px | 0 |

These are local measurements against #603. The check allows one pixel for rounding. The updated walk also passed without an invite and with an invite alone. It used headless Chromium 143, a production build, a 16-character player name and a 24-character game name for Continue. Home, End and simulated controller stick input kept the selected title row in view. The walk measured the archive headings, skipped account recovery, destructive actions and key capture, disabled the animated background and prevented game joins. It did not test physical controllers.

Repeat against a disposable local game server with `node --import tsx scripts/front-labels.ts http://localhost:5244/?mute`. Set `CHROME` to the browser executable if needed.

## Camera verification

The guard now prints the WebGL renderer and accepts a diagnostic hour. All short runs used Chromium 143 with ANGLE SwiftShader, High quality, 1024 × 768 and the Crown Center penthouse at (900, 796). The client received 40 snapshots after teleport and then switched cameras at that location. Each run started in a fresh room. Traffic can differ, so the following differences cannot be attributed solely to lighting.

| Camera | Noon before door change | Noon after | 10 PM before door change | 10 PM after |
|---|---:|---:|---:|---:|
| Top-down | 717 | 660 | 826 | 733 |
| Chase | 1,222 | 1,183 | 1,326 | 1,248 |
| First person | 1,170 | 1,134 | 1,271 | 1,237 |

These are median draw calls across three frames after a short warm-up. Quick mode skips the budget gate. Repeat with `GUARD_FRAMES=3 GUARD_HOUR=22 node --import tsx scripts/perf-guard-draws.ts --no-build --snapshot --quick` after building. Use 12 for noon.

### Door rendering and the full budget check

The #603 top-down sample and a repeat before the door change both measured **561 calls against a limit of 560** after the full warm-up. Each moving leaf now groups rigid pieces by material. Glass stays separate, both halves of double doors still pivot independently, and matching doors share geometry within a city. Glass, timber and panel leaves went from seven meshes to three. Steel stayed at three. In 30 comparisons against #603 across five styles, three widths and two heights, triangle positions, normals and texture coordinates matched to five decimal places. Material colors, roughness, metalness, opacity and shadow flags also matched.

**All nine hard limits passed on the full noon run.** The top-down result was 35 calls lower than #603, with the same 1.122 million triangles. Different traffic snapshots and warm-up pacing can affect the comparison. The tighter optimization targets still need work in every view for calls (400 top-down, 1,000 at street level) and scene objects (7,000). All three views met the 3 million triangle target.

| Camera | Draw calls / limit | Triangles / limit (millions) | Scene objects / limit (thousands) |
|---|---:|---:|---:|
| Top-down | 526 / 560 | 1.122 / 5.2 | 14.5 / 14.6 |
| Chase | 1,197 / 1,500 | 1.681 / 6.6 | 14.5 / 14.6 |
| First person | 1,147 / 1,500 | 1.667 / 6.6 | 14.5 / 14.6 |

Earlier attempts crashed or disconnected during extended software rendering. The successful run used the same Crown Center location, resolution and High quality as the short checks, with 90 warm-up frames followed by 30 settling frames and 10 measured frames per camera. It took 493 seconds. The optional `--sync-warmup` flag waits for the browser and reads one pixel after each warm-up draw to let the GPU queue drain. It also requests garbage collection every ten warm-up frames if the test browser exposes that function. Timed frames and budget thresholds are unchanged.

Repeat after building with `GUARD_TIMEOUT_MS=1800000 node --import tsx scripts/perf-guard-draws.ts --no-build --snapshot --sync-warmup`. This run used a disposable single-process Chromium 143 profile with SwiftShader and V8 flags `--expose-gc --optimize-for-size`. The benchmark measures a stationary snapshot. The results establish rendering counts for this scene only. GPU timing was unavailable.

## Hardware playtest

1. Set a fixed graphics quality, resolution and mirror setting. Record the GPU, browser and settings. Enable **Settings → HUD → Performance monitor**.
2. Drive from Crown Center to Market Street at noon. Use the same car and route on a second run at 10 PM. Cycle top-down, first person and chase with the backslash key or L3. Collect at least 256 steady frames per view and repeat the cycle in the same places.
3. Record each view's p95 frame interval and sample count plus the latest and worst switch. Toggle the monitor off and on between runs to clear the previous measurements. Hiding the tab also resets them.

The panel keeps the last 256 steady intervals per view while in the driver seat, including time stopped in traffic. The first frame interval after drawing a different view counts as a switch and is excluded from steady p95. These are browser frame intervals, which also reflect CPU work and display pacing. They cannot isolate GPU execution or measure the entire time until newly streamed scenery settles.

## Automated checks

TypeScript, the production build, all ten server audit checks and eight selected regression checks passed. The rendering check covers consecutive camera changes, a break in driving and bounded sample history. Repeat with `npm run typecheck`, `npm run build`, `npm run test:audit` and `node scripts/test-all.mjs render-streaming front-budget driving-visuals invites pad-guard controls-clash keyboard-capture indoors`.
