# SDRStudio

**SDRStudio** is a next-generation fork of [AlexandreRouma/SDRPlusPlus](https://github.com/AlexandreRouma/SDRPlusPlus) built to combine the full DSP performance and hardware support of SDR++ with a 2026 cross-platform UI, GPU-accelerated spectrum/waterfall visualization, composable region & theme frequency maps, and an interactive RF / Antenna / Learning Lab.

## Lineage & License

- **Upstream project**: [SDR++ (`AlexandreRouma/SDRPlusPlus`)](https://github.com/AlexandreRouma/SDRPlusPlus) — full credit to Alexandre Rouma and the SDR++ contributors for `sdrpp_core`, DSP chains, and module architecture.
- **License**: **GNU General Public License v3.0 (GPL-3.0)** (see [`license`](./license)). All derivative work remains GPL-3.0.
- **Git branching**:
  - `master` tracks `upstream/master` cleanly for future upstream merges.
  - `studio/main` holds SDRStudio additions.

## Architecture (Decoupled Engine + Modern UI)

```
┌────────────────────────────────────────────────────────────────────┐
│  studio-app/ (React 19 + TypeScript + WebGL2 + Tauri v2 Shell)     │
│  • GPU Waterfall + Phosphor Persistence + Instant Replay Scrubber  │
│  • Explorer / Pro Lab / Academia RF Workspaces + Cmd+K Palette     │
│  • Interactive Antenna, Polarization, Wavelength & Location Lab    │
│  • Built-in Sandbox RF Engine (no hardware needed) + Bridge Client │
└───────────────────────────────▲────────────────────────────────────┘
                                │ WebSocket (Binary SFFT + JSON-RPC)
                                │ ws://127.0.0.1:5259
┌───────────────────────────────▼────────────────────────────────────┐
│  misc_modules/studio_bridge/ (C++17 SDR++ Module)                  │
│  • Streams real-time FFT frames from gui::waterfall                │
│  • Exposes tuning, sources, VFOs, radio demod/squelch via JSON-RPC │
└───────────────────────────────▲────────────────────────────────────┘
                                │
┌───────────────────────────────▼────────────────────────────────────┐
│  core/ + *_modules/ (Upstream SDR++ C++ SIMD DSP Engine)           │
│  • Multi-VFO, RTL-SDR, Airspy, HackRF, SoapySDR, File, Rigctl...   │
└────────────────────────────────────────────────────────────────────┘
```

## Composable Frequency Maps (`studio_config/bandplans/`)

Frequency maps are plain, schema-validated JSON files separated into **Regions** (`regions/*.json`) and **Themes** (`themes/*.json`). You can activate multiple layers at once (for example `Spain (CNAF)` + `Aviation` + `Satellites` + `Amateur HAREC`), or drop/import your own `.json` pack without touching code. See [`studio_config/bandplans/README.md`](./studio_config/bandplans/README.md).

## Quick Start

### 1. Build the C++ SDR++ Engine & `studio_bridge` (Linux)

```bash
mkdir -p build && cd build
cmake .. -G Ninja -DOPT_BUILD_STUDIO_BRIDGE=ON
ninja
```

### 2. Run the SDRStudio Frontend

```bash
cd studio-app
npm install
npm run dev
```

### 3. Run Unit & Config Validation Tests

```bash
cd studio-app
npm run typecheck
npm test
npm run build
```
