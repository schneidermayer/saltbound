# Saltbound · The Eighth Bell

[![License: MIT](https://img.shields.io/badge/License-MIT-d4a64a.svg)](LICENSE)
[![AI PRs Welcome](https://img.shields.io/badge/AI%20%26%20Human%20PRs-Welcome-2e7d6b.svg)](#contributing)

An offline, third-person 3D fantasy RPG set in Tyrol’s Inn Valley — playable in any modern browser or as a native Apple Silicon macOS app, solo or in 2-player LAN/Browser Co-op.

Mara, a silver assayer in Hall in Tirol, hears her dead mother singing from a widow’s coin. The trail leads across a real-scale valley from Hall to Innsbruck and an eighth furnace where every stolen voice has a price.

![Saltbound Title Screen](docs/screens/Title.png)

## Screenshots

<table>
  <tr>
    <td width="50%">
      <img src="docs/screens/Flight.png" alt="Dragon flight over Hall in Tirol" width="100%" />
      <sub><b>Dragon Flight over Hall</b> — Soar above the Inn Valley on Silex and Cinder.</sub>
    </td>
    <td width="50%">
      <img src="docs/screens/Innsbruck.png" alt="Golden Roof in Innsbruck" width="100%" />
      <sub><b>Innsbruck & Golden Roof</b> — Real OpenStreetMap &amp; BEV Alpine geometry.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screens/Hall.png" alt="Oberer Stadtplatz in Hall in Tirol" width="100%" />
      <sub><b>Oberer Stadtplatz, Hall</b> — Explore markets, churches, and enterable interiors.</sub>
    </td>
    <td width="50%">
      <img src="docs/screens/Mint.png" alt="Burg Hasegg Mint combat" width="100%" />
      <sub><b>Burg Hasegg Combat</b> — Melee combos, Perfect Parry, and Salt Arts with Veit.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screens/Mara.png" alt="Hearth and voiced story dialogue" width="100%" />
      <sub><b>Voiced Story (EN &amp; DE)</b> — Full English &amp; German UI and voice acting.</sub>
    </td>
    <td width="50%">
      <img src="docs/screens/Bridge.png" alt="Inn Bridge combat" width="100%" />
      <sub><b>Inn Bridge</b> — Fight Mint Guards across the Inn River.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screens/Map.png" alt="Inn Valley Map and Fast Travel" width="100%" />
      <sub><b>Inn Valley Map</b> — Waypoints, Fast Travel, and Co-op world pings.</sub>
    </td>
    <td width="50%">
      <img src="docs/screens/Furnace.png" alt="The Eighth Furnace boss battle" width="100%" />
      <sub><b>The Eighth Furnace</b> — Face Ruprecht, the False Heir, and shatter his silver mirror.</sub>
    </td>
  </tr>
</table>

See [docs/Gallery.md](docs/Gallery.md) for more captures.

## Highlights

- **Real Inn Valley terrain & towns** — 2,310 × 1,030 m playable area built from OpenStreetMap footprints, BEV LiDAR roof heights, and Alpine DEM elevation data from Hall in Tirol to Innsbruck.
- **Dragon flight & aerial combat** — Summon Silex (and tame wild emberwings to ride Cinder) with dive-boost momentum, aerial wing-gust rolls, fire breath, and objective autopilot.
- **Asymmetric 2-player LAN & Browser Co-op** — Host as **Mara** (Silver Assayer) while a partner joins freely as **Veit** (Salt Seer) with no tethering, independent room exploration, Harmonic Twin Eighth Chords, world pings, and optional friendly sparring.
- **Full English & German localization** — Live language toggle covering UI, Field Guide, story chapters, and 82 voiced lines per language.
- **100% offline & zero telemetry** — Built with Three.js, Vite, and an optional zero-dependency Swift/WKWebView macOS wrapper (`Saltbound.app`).

## Quick Start

### Play in any browser (macOS, Linux, Windows)

Requires Node.js 20+.

```sh
git clone https://github.com/schneidermayer/saltbound.git
cd saltbound
npm ci
npm run dev
```

Open the printed local URL in Chrome, Safari, Firefox, or Edge.

### Native macOS app (Apple Silicon, macOS 14+)

Download [**`Saltbound-macOS.zip`**](https://github.com/schneidermayer/saltbound/releases/latest/download/Saltbound-macOS.zip) (signed and notarized), or build from source:

```sh
npm ci
npm run mac
open Saltbound.app
```

Local macOS saves are stored at `~/Library/Application Support/Saltbound/Memory.json`.

## Controls

Gamepad input is supported alongside keyboard and mouse.

| Key | Action |
| --- | --- |
| `WASD`, `Shift` | Move, sprint / dragon boost |
| Drag, Arrows, Scroll | Camera orbit & zoom |
| `E` | Interact, loot, light braziers, enter buildings, revive partner |
| `F` / Left Click | Mara 3-hit melee combo · Veit 3-stage Resonant Staff · dragon fire |
| `Right Click` / `X` | Salt Deflect / Perfect Parry · Aerial Wing-Gust roll in flight |
| `Space` / `C` | Dodge on foot · rise / dive-boost momentum in flight |
| `V` / `T` | Summon or land dragon (Silex / Cinder) · autopilot to objective |
| `R`, `1–4`, `Z` | Salt Arts (asymmetric per hero) · Eighth Chord / Harmonic Twin Chord |
| `Q`, `5`, `6` | Healing draught, Salt Tonic, Frost Oil |
| `N`, `Tab` | Golden Guide Trail / Co-op World Ping · Lock / cycle target |
| `G`, `H`, `O` | Call Veit / Co-op Rally (`2×G`), go home, cycle atmosphere |
| `I`, `J`, `M`, `Esc` | Gear & alchemy, Field Guide, Map (Fast Travel & Shift+Click Ping), Pause |
| `B`, `P` | Photo mode, FPS meter |

## LAN & Browser Co-op (Mara & Veit)

Play together on the same Wi-Fi/LAN with **asymmetric heroes and full world freedom** — **Player 1 hosts as Mara** (Silver Assayer: melee combos, Perfect Parry, Ember Shatter, Silex flight) and **Player 2 joins as Veit** (Salt Seer: roams the valley and interiors independently without tethering, 3-stage Resonant Staff Cadence, Brine Seal, Glacial Bind, Shared Sanctuary Ward, Mending Tide & ranged revive, Cinder flight & seal burning, own Seer staffs/relics, Harmonic Twin Eighth Chord chaining, World Ping, voluntary `2×G` Salt-Step Rally, and optional Friendly Spar PvP):

- **Option A — Host in `Saltbound.app`, partner joins in any web browser (zero setup):**
  1. On Mac 1, open **Co-op · LAN & Browser (Mara & Veit)** from the Title or Pause menu and click **Host Game (Mara)**.
  2. Click **Copy Browser Link** and send `http://<mac-ip>:47820/?join=1` to your partner (works in Safari, Chrome, Firefox, or Edge on macOS, Windows, or Linux).
- **Option B — Two copies of `Saltbound.app` (Bonjour auto-discovery):**
  1. On Mac 1, click **Host Game (Mara)**.
  2. On Mac 2, open **Co-op** and pick Mac 1 from the auto-discovered list (or enter the host IP / browser link).
- **Option C — Both players in a web browser:**
  1. Run `npm run coop` (builds `dist/`, starts the zero-dependency relay on port `47820`, and opens the host browser at `http://127.0.0.1:47820/?host=1`).
  2. Co-player opens the printed `http://<ip>:47820/?join=1` link in any browser on the same Wi-Fi.

## Contributing

**Pull requests — including fully AI-authored and AI-assisted PRs — are warmly encouraged!**

Whether you are a human contributor or running a coding agent (Claude Code, Codex, Gemini / Antigravity, Cursor, Copilot, Devin, or custom workflows):

1. Read [`AGENTS.md`](AGENTS.md) for workflow, testing pyramid, and code/performance standards.
2. Pick up an open item from [`TODO.md`](TODO.md) — or propose new quests, Tyrolean landmarks, shaders, combat moves, localization, or cross-platform packaging.
3. Keep PRs focused, idiomatic, fast, and backed by tests (attach screenshots for visual changes).

### Codebase map

| Path | Responsibility |
| --- | --- |
| `src/game.js` | Core simulation, combat, AI, quests, boss logic, co-op state sync |
| `src/stage.js` | Three.js renderer, cameras, skeletal actors, dragons, VFX, lighting |
| `src/interface.js` | HUD, menus, Field Guide, Map, Gear/Alchemy, Co-op lobby UI |
| `src/valley/` | Inn Valley terrain, Hall & Innsbruck buildings, landmarks, foliage, passers, navigation |
| `src/hearth.js`, `src/interiors.js` | Mara’s Hearth and enterable buildings (St. Nikolaus, Burg Hasegg Mint, Elsbeth’s Shop) |
| `src/coop.js`, `scripts/lan-server.mjs` | WebSocket co-op transport & zero-dependency LAN relay server |
| `src/i18n.js`, `src/tale.js`, `src/errands.js` | EN/DE localization, main story chapters, side quests |
| `macos/` | Native Apple Silicon Swift/WKWebView host, Bonjour discovery, build script |
| `tests/` | Unit (`node:test`), co-op & errands integration, full E2E playtest, benchmark |

### Verification

```sh
npm test               # Fast unit & world-geometry tests (run on every change)
npm run build          # Production Vite bundle check (run on every change)
node tests/coop.mjs    # 2-player LAN/Browser co-op integration test
npm run errands        # Headless Playwright side-quest & interactable test
npm run playtest       # Full E2E campaign playthrough (for releases or touched E2E paths)
```

On Apple Silicon macOS (for releases or `macos/` / rendering changes):

```sh
npm run mac            # Build versioned Saltbound.app
npm run smoke          # Native WKWebView smoke test
npm run benchmark:mac  # Native frame-time benchmark
```

## Documentation & Credits

- [Gallery](docs/Gallery.md) · [Artwork & Audio](docs/Artwork.md) · [Map Data & Credits](docs/Map.md) · [Story (spoilers)](docs/The-Eighth-Bell.md)

## License

Code in this repository is licensed under the [MIT License](LICENSE).

Geographic datasets in `public/data/` retain their respective open-data licenses (OpenStreetMap ODbL 1.0, BEV CC BY 4.0, and Mapzen Terrain Tiles); see [docs/Map.md](docs/Map.md) for full attribution.
