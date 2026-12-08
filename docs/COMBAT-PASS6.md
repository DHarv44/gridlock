# Combat pass 6: browser safety, lab recovery and bounded hitscan history

Branch: `combat/pass6-input-netcode`, based on Pass 5 at `9ce60c5a13dd93e64cc7d92da58d4ce8e94f56aa`.
Bayhaven, December 8, 2026. Protocol **95**. No save-format changes or reset.

## Toggle crouch and browser capture

Crouch toggles by default. Tap and **release** Left or Right Ctrl before moving; another tap stands. Accessibility still offers Hold. New profiles and profiles without a stored crouch setting use Toggle. Earlier versions represented Hold by removing the storage key, so those legacy profiles adopt the new default too. From this version, an explicit Hold preference is stored as `off` and survives reloads. Bindings and the C shelter action are unchanged.

The on-screen **Protected fullscreen** button and the pause-menu **Protected fullscreen / capture keyboard** action request selective Keyboard Lock and JavaScript fullscreen. This is an explicit user gesture, not an automatic permission prompt. A supporting browser may ask permission. Capture is claimed only after both requests succeed, the document is actually fullscreen, and play is active/focused. F11 alone does not enable it. Failed, unavailable or denied requests display an unprotected state.

Capture includes the bound physical gameplay keys and digit weapon selection, never a lock-all request. W includes Ctrl+W and Ctrl+Shift+W. Escape, Tab, F4 and F11 are excluded, and operating-system secure shortcuts remain outside the application's control. Escape releases capture; menus, inventory, chat, editing controls, focus/visibility loss, rebinding and leaving the game also release it and clear held gameplay inputs. Resuming requires another explicit capture action; it does not silently request permission again.

Without capture, the HUD offers an unused nonmodifier crouch key (normally J, otherwise another available fallback). Toggle also accepts a Ctrl tap. Hold mode uses the safe fallback rather than accepting held Ctrl as crouch. This temporary alias does not rewrite saved controls or steal another action. A deliberately rebound safe crouch key remains unchanged. There is no way to make all browser shortcuts safe in an ordinary tab: holding Ctrl+W can still close that tab, even if the game ignores Ctrl for Hold crouch.

Keyboard safety and capture lifecycle live in `game/keyboardCapture.ts` and `game/browserKeys.ts`; DOM/session handling is in `hud/keyboardMode.ts`. Both loading a normal game and the isolated lab use the same code.

Browser requirements and semantics: https://developer.chrome.com/docs/capabilities/web-apis/keyboard-lock and https://wicg.github.io/keyboard-lock/ . Actual behavior remains browser/OS/permission dependent; the status is not a promise to override OS security keys.

## Lab rendering failure

The lab's catch-all `/api/` handler returned `[]` for music endpoints. Radio/Snotify expect `{ now, salt, stations }` and Soundtrack expects `{ songs }`. The Snotify browser run reproduced `Cannot read properties of undefined (reading 'gallows')`. In ordinary unmuted play the missing soundtrack array can also make the per-frame update throw after the connection succeeds, which the socket-only tests could not detect.

The lab now returns correctly shaped empty radio/soundtrack listings and a finite radio clock. Optional audio loaders reject absent/malformed listing containers instead of poisoning state used in the render loop. The lab remains silent when no music is supplied; actual game effects and repository assets are unchanged. The lab help explains click-to-capture mouse look, Escape/menu, I/inventory and view switching.

The user's exact screenshot was not received, so this is a reproduced code defect and regression fix, not a claim that every possible local startup failure has been identified.

## Bounded historical hit registration

Only **player-owned, on-foot hitscan** uses this first implementation. Inputs may carry a server-view time and the latest server-issued snapshot reference. The client uses the render buffer's time, not its wall clock. The server keeps at most 10 snapshot histories, with at most 512 eligible actors each, for each player. Histories contain the actual quantized pose rows sent to that player, not every actor in the city. The query is built lazily only for a hitscan discharge and shared across its pellets.

A historical view requires an actually issued snapshot reference, finite integral timestamps, nondecreasing view/sequence order, bracketing samples no more than 150 ms apart and a maximum age of **250 ms**. It does not extrapolate an unseen future pose. Replayed network sequences are still rejected by the input budget. Stale, malformed, absent or unusable view references fall back to current collision, rather than granting extra movement, ammunition or firing time.

Positions, facing, crouch and lean interpolate from the same row data as the client. The server performs the ordinary first-impact trace against copied target proxies, with the authoritative muzzle, aim, spread, range and damage. It never accepts a client-selected victim or damage value, and never mutates live positions for a rewind. Death, vehicle entry, actor replacement, large discontinuities or floor changes exclude a historical target. History and active query scopes cannot transfer across a player's avatar replacement or leak into a later input.

**Current cover is favored.** A historical contact also needs a clear line to the corresponding current body region. A player who is now protected by a wall or lowered behind low cover does not take damage at their old exposed silhouette. Current world and vehicle obstruction also block the ordinary ray. This intentionally trades some delayed hits for dependable current protection; it is not a full-world rollback. Doors/vehicles are not reconstructed historically, and no claim of exact moving-cover rollback is made.

NPC, vehicle, flame, melee and projectile attacks remain current-time. Extremely delayed views beyond 250 ms do not get compensation. The view timestamp is bounded client-reported timing, not a cryptographic anti-cheat proof or RTT-certified timestamp. Render smoothing, extrapolation and future target movement can still produce visual disagreement. Competitive tuning and real high-latency playtests remain necessary.

The lab's shot overlay reports the historical view age used. This is **not network ping/RTT**. Damage reports, armor policy, action ownership and the reference balance profiles are unchanged.

## Validation and local use

The existing focused gate is extended with `keyboard-capture` and `hit-history`. Input tests cover permission/fullscreen failures, asynchronous cancellation, focus/menu/rebind lifecycle, deliberate resumption, safe aliases and settings persistence. History tests use real snapshots, the actual client interpolator, real authority and network sanitation; they cover moving targets, strict age limits, cover, stance, invalid actors and bounded storage.

`scripts/combat-latency.ts` connects six real lab sockets with ordered per-direction delays from 0 to 180 ms, including dropped and replayed application messages. It checks accepted shots, bounded rewind and stale-view fallback. This short integration is not a six-player performance soak or actual network packet-loss simulation; WebSocket/TCP itself preserves reliable ordering.

`scripts/combat-browser.py` executes the actual unmuted production client in headed Chromium under Xvfb. It checks rendering, ordinary movement/view switching and toggle crouch, then sends native X keyboard shortcuts through xdotool. A disposable unlocked control tab must close with Ctrl+W before testing that captured gameplay survives Ctrl+W/Ctrl+R and that Escape exits. Test-profile permission grants/denials exercise the API without altering any user's browser settings. Final results and exact commit belong in `COMBAT-PASS6-VALIDATION.md`; a script's existence alone is not a passing result.

```sh
git fetch origin
git switch combat/pass6-input-netcode
git pull --ff-only origin combat/pass6-input-netcode
npm ci
npm run play
# Isolated temporary-data lab instead of the ordinary server:
npm run build
node --import tsx scripts/combat-lab.ts --tactics
```

Stop the normal server before the lab. Open its printed URL, usually `http://127.0.0.1:5230/?play=CombatTester#LAB2`. Omit `--tactics` for the stationary lanes. Rebuild and hard-refresh client tabs for protocol 95. Existing saved worlds/characters are not wiped or loaded into the lab.

No merge/deployment, skeletal animation, deployables, vehicle weak points, final weapon balance, Windows/macOS shortcut certification, full repository suite, long-duration soak or frame/tick/bandwidth performance approval is implied.
