# ITZCH — DJ 3D Visuals, Lyric Studio & Resolume Exporter

A zero-dependency, browser-based live VJ visual engine, WebGL 3D logo extruder, audio-reactive lyric studio, and **Resolume Arena** loop/overlay exporter.

## Features

- **Real-Time WebGL 3D Logo Engine (`E`)**: Converts any uploaded PNG, JPG, SVG, or WebP logo into a watertight, rounded-bevel 3D mesh with 12 PBR studio materials (*Liquid Chrome, 24K Gold, Brushed Steel, Obsidian Neon, Rose Gold, Cyber Glass, Iridescent, Dark Mercury, Carbon Gold, Matte Clay, Neon LED, 3D Wireframe*) and 11 3D motion presets (*Hero Showcase, 360° Spin, Orbit Sway, 3D Tumble, Coin Flip X, Tilt Roll, Zero-G Drift, 3D Wave Mesh, Bass Dolly, Beat Flip, Mouse Drag*) with a `0%–100%` speed curve.
- **Drag-and-Drop Custom Logo (`L`)**: Drop any DJ logo onto the window with automatic black/white/alpha background removal and threshold control.
- **15 Club & Bar Visual Scenes (`0`–`9`)**: Includes `0 Logo Only` (for Resolume Arena layering), `Tunnel`, `Grid`, `Reactor`, `Lasers`, `Glitch`, `Lounge`, `Warp`, `Kaleido`, `LED Wall`, `Matrix`, `Vortex`, `Festival EQ`, `Inferno`, and `Sacred Geo`.
- **14 Color Palettes (`C`) & Custom Pickers**: Customize `FX 1`, `FX 2`, `Logo`, and `Background` (`Pure Black`, `Dark Tint`, `Green Key`, or `Custom`).
- **14 Stackable Logo FX**: `Pulse`, `RGB Split`, `Glow`, `Echo Zoom`, `Laser Scan`, `Pixel Mosaic`, `Mirror Split`, `2D Spin`, `2D Sway`, `Bass Shake`, `Strobe`, `2D Outline`, `Float`, and `Glitch`.
- **Audio & Lyric Timing Studio (`Y`)**: Load an MP3/WAV/M4A/OGG track, type or paste lyrics, and tap **Stamp Next Line** (`Enter` / `↓`) to sync lyrics to the song. Supports directional animations (*Bottom → Up, Top → Down, Left → Right, Right → Left, Upside-Down Flip, Vertical Text, Zoom Punch, Cyber Glitch*) and a **Logo ON/OFF (`V`)** toggle.
- **Resolume Arena Exporter (`D`)**: Export 1080p/4K transparent alpha PNGs, Pure Black overlay PNGs, or beat-synced 60 FPS video loops at `720p`, `1080p`, `2K`, `4K`, or `Vertical 9:16`.

## Quick Start

Run a local HTTP server in the project directory:

```bash
python3 -m http.server 4173
```

Open `http://localhost:4173` in Chrome/Edge/Brave and press **`F`** for fullscreen.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `0`–`9` | Switch scenes (`0` = Logo Only) |
| `E` | Toggle WebGL 3D Mode |
| `V` | Toggle Logo ON / OFF |
| `Y` | Open Lyric & Audio Studio |
| `L` | Open Custom Logo Setup |
| `D` | Open Download / Resolume Exporter |
| `C` | Cycle color palettes |
| `Space` | Trigger Bass Drop / Flash |
| `M` | Toggle Live Microphone / Line-In |
| `T` | Tap BPM Tempo |
| `A` | Auto-cycle scenes |
| `H` | Hide / Show HUD |
| `F` | Fullscreen |
