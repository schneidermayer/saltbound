# Saltbound · TODO

Open backlog for human and AI contributors. See [AGENTS.md](AGENTS.md) for workflow, testing, and performance guidelines.

## Gameplay Depth & Visual Spectacle

- [ ] **Dragon flight spectacle** (`src/stage.js`, `src/valley/terrain.js`): Add wingtip ribbon trails during boost/wing-gust rolls, a 3D volumetric fire-breath cone with dynamic light, and widen the low-altitude Inn River spray wake along the full river curve.
- [ ] **Ruprecht war-scepter melee combo** (`src/game.js`, `src/stage.js`): Add a telegraphed close-range war-scepter sweep so Ruprecht uses his gilded scepter up close in addition to molten rings and shockwaves.
- [ ] **Living towns & Lantern Dusk lighting** (`src/valley/passers.js`, `src/valley/landmarks.js`, `src/valley/innsbruck.js`): Add brief market-stall idle pauses and dragon/combat scatter reactions for town passers, plus warm dusk window glow on landmarks and glowing bulbs on the three Inn bridges.
- [ ] **Difficulty presets** (`src/game.js`, `src/interface.js`, `src/i18n.js`): Add *Story / Balanced / Sovereign* difficulty scaling in Settings.
- [ ] **Multiple save slots** (`src/main.js`, `src/interface.js`, `macos/Saltbound.swift`): Expand single-slot saves to 3 slots so *Common Eighth*, *River*, and co-op runs can coexist.

## Release & Sharing Readiness

- [ ] **LAN join PIN / host approval** (`macos/Saltbound.swift`, `scripts/lan-server.mjs`, `src/coop.js`): Add an optional 4-digit join code or host accept prompt for incoming LAN WebSocket guests.
- [ ] **Developer ID signing & notarization** (`macos/build.sh`): Support optional Developer ID signing and `notarytool` notarization so `Saltbound-macOS.zip` opens without Gatekeeper prompts on other Macs.

## Architecture & GPU Performance

- [ ] **Split large core modules** (`src/game.js`, `src/interface.js`, `src/stage.js`): Extract combat, solo Veit AI, co-op snapshot sync, and UI panel renderers into focused modules and deduplicate `move()` / `moveGuest()`.
- [ ] **Frustum-cull off-screen skeletal actors** (`src/stage.js`): Skip off-screen skeletal animation and draw submissions for villagers and enemies behind the camera.
- [ ] **World-scaled Hearth UVs** (`src/hearth.js`): Scale wall/timber/stone box UVs by world metres (matching `src/interiors.js`) to remove texture stretching.
- [ ] **Reduce PBR overdraw & particle uploads** (`src/stage.js`, `src/models.js`, `src/valley/`): Drop redundant `DoubleSide` flags on verified closed meshes and trim per-frame `Vfx.tick()` buffer uploads / temporary `Vector3` allocations.
