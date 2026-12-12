# SDRStudio

[![SDRStudio Multi-Platform Builds](https://github.com/pescrv/SDRStudio/actions/workflows/sdrstudio-release.yml/badge.svg?branch=studio%2Fmain)](https://github.com/pescrv/SDRStudio/actions/workflows/sdrstudio-release.yml)
[![SDRStudio CI](https://github.com/pescrv/SDRStudio/actions/workflows/studio-ci.yml/badge.svg?branch=studio%2Fmain)](https://github.com/pescrv/SDRStudio/actions/workflows/studio-ci.yml)
[![Build Binaries](https://github.com/pescrv/SDRStudio/actions/workflows/build_all.yml/badge.svg?branch=studio%2Fmain)](https://github.com/pescrv/SDRStudio/actions/workflows/build_all.yml)
[![Nightly Releases](https://img.shields.io/github/v/release/pescrv/SDRStudio?include_prereleases&label=nightly%20downloads)](https://github.com/pescrv/SDRStudio/releases/tag/nightly)

**Cross-Platform SDR Workstation, All-in-One Digital Decoder Suite & Optional Hardware-Aware RF Course — powered by `SDR++ Core`.**

SDRStudio is an active fork of [AlexandreRouma/SDRPlusPlus](https://github.com/AlexandreRouma/SDRPlusPlus) (`GPL-3.0`) combining SDR++'s C++ SIMD DSP engine and hardware ecosystem with a precision hardware workstation interface (**Studio Light** & **Matte Dark** themes), an **optional gamified XP RF curriculum**, bilingual **English / Spanish** controls, GPU WebGL2 spectrum/waterfall visualization, 9 digital/aviation decoders, contextual Station & Antenna physics hints, saved frequency bookmarks, keyboard-driven tuning shortcuts, and 7 pre-generated regional bandplan packs.

> Upstream SDR++ lineage, original documentation, and credits are preserved in [`UPSTREAM_SDRPP_README.md`](./UPSTREAM_SDRPP_README.md) and [`license`](./license).

---

## Download Compiled Builds (`nightly`)

Pre-built cross-platform desktop installers and web bundles are compiled automatically on GitHub Actions from `studio/main` and published under [**GitHub Releases (`nightly`)**](https://github.com/pescrv/SDRStudio/releases/tag/nightly):

| Platform | Architecture | Packages / Installers |
| :--- | :--- | :--- |
| **Windows** | `x86_64` | [`SDRStudio-windows-x64-setup.exe`](https://github.com/pescrv/SDRStudio/releases/download/nightly/SDRStudio-windows-x64-setup.exe) · [`SDRStudio-windows-x64.msi`](https://github.com/pescrv/SDRStudio/releases/download/nightly/SDRStudio-windows-x64.msi) |
| **macOS** | Apple Silicon (`arm64`) | [`SDRStudio-macos-arm64.dmg`](https://github.com/pescrv/SDRStudio/releases/download/nightly/SDRStudio-macos-arm64.dmg) |
| **macOS** | Intel (`x86_64`) | [`SDRStudio-macos-x64.dmg`](https://github.com/pescrv/SDRStudio/releases/download/nightly/SDRStudio-macos-x64.dmg) |
| **Linux** | `x86_64` | [`SDRStudio-linux-x64.AppImage`](https://github.com/pescrv/SDRStudio/releases/download/nightly/SDRStudio-linux-x64.AppImage) · [`SDRStudio-linux-x64.deb`](https://github.com/pescrv/SDRStudio/releases/download/nightly/SDRStudio-linux-x64.deb) |
| **Web / Browser** | Cross-platform | [`SDRStudio-web.zip`](https://github.com/pescrv/SDRStudio/releases/download/nightly/SDRStudio-web.zip) |
| **C++ Engine & Android** | Win / macOS / Deb / Ubuntu / APK | [`All Nightly Assets`](https://github.com/pescrv/SDRStudio/releases/tag/nightly) |

---

## Screenshots

### Radio Workstation & Optional XP Course (Studio Light, WebGL2 Waterfall & Saved Channels)
![SDRStudio Radio Workstation & XP Course](docs/screenshots/explorer.png)

### Digital & Aviation Decoders Suite (ADS-B 1090 MHz Radar, ACARS, VOR, DMR, FT8, AIS, Meteor)
![SDRStudio All-in-One Decoders](docs/screenshots/decoders-adsb.png)

### Contextual Station & Antenna Drawer (7 Regions, λ/4, Polarization & Link Budget)
![SDRStudio Contextual Station & Antenna Drawer](docs/screenshots/academy-antennas.png)

### Matte Dark Direct Pro Workstation (Multi-VFO, Live DSP Pipeline X-Ray, IQ Recorder & SDR++ Bridge)
![SDRStudio Direct Pro Workstation](docs/screenshots/pro-lab.png)

---

## Key Capabilities

### 1. First-Launch Choice & Optional Gamified XP Course (`Pro` vs `Learn`)
- **Zero Forced Friction**: On first launch, SDRStudio asks whether you want to start in **Direct Pro Studio** (all tools, Multi-VFO, RF gain, 9 decoders, Replay, IQ recording, and C++ Bridge unlocked immediately with zero course bars) or **Optional Guided Learning (XP)**. You can toggle learning on or off anytime with one click in the top bar (`Pro | Learn`).
- **Hardware & Location-Aware XP System**: Practical missions award XP across 6 ranks without penalizing users who lack shortwave hardware, rooftop antenna access, or coastal proximity. An indoor VHF/UHF receiver setup completes **12 core objectives (`920 XP`, reaching Rank 6 Pro at `700 XP`)**, while specialized HF, rooftop, and maritime objectives adapt dynamically (`Simulated` in Sandbox or flagged as optional in Bridge mode).

| Rank | Title | XP Threshold | Tools Unlocked |
| :---: | :--- | :---: | :--- |
| **R1** | **First Contact** | `0 XP` | Quick-start channels, free tuning, Station drawer & live waterfall |
| **R2** | **Modulation & Filter** | `100 XP` | Demodulator modes (`WFM`..`RAW`), filter width, tuning step & Squelch |
| **R3** | **RF Gain & Notch** | `220 XP` | `LNA Gain`, `AGC`, `FM Notch` & live `RF Coach` chain diagnostics |
| **R4** | **Antennas & Link Budget** | `360 XP` | Polarization match & physical RF link challenges |
| **R5** | **Digital Decoding** | `520 XP` | All-in-one 9-protocol Digital Decoders suite |
| **R6** | **Pro Workstation** | `700 XP` | Multi-VFO, DSP X-Ray, Instant Replay, IQ Recorder & SDR++ C++ Bridge |

### 2. Clean Precision UI & Contextual Station Drawer (`Radio | Decoders`)
- **Two Focused Top Tabs**: Primary navigation is simplified to **`Radio`** and **`Decoders`**. Rather than hiding antennas and RF propagation behind an isolated tab, live physical RF telemetry is surfaced right where you tune:
  - Clickable **`λ/4` physical element size** and **polarization match (`Pol OK` / `Pol Δ dB`)** badges inside the Signal Inspector, Status Bar, Control Dock, and Decoders header.
  - Clicking any hint badge (or pressing **`S`**) opens the non-blocking **Station & Antenna Slide-Over Drawer** beside your live waterfall with:
    - **1-Click Region Switcher** & **Station Capability Toggles** (`HF <30 MHz`, `Outdoor / Roof`, `Coastal / AIS`)
    - Live **RF Link Budget** strip (`λ/4`, polarization loss, coax attenuation, net link margin)
    - **9 Antenna Profiles**, **4 Site Profiles**, **3 Coax Feedline Models**, and the interactive **DSP Pipeline Inspector**.
- **Anodized Studio Instrument Aesthetic**: Crisp `1px` borders, solid calibrated sliders, tabular monospace readouts, **Studio Light** & **Matte Dark** palettes, and bilingual **English / Spanish (`EN | ES`)** switching.

### 3. Pro Ergonomics: Bookmarks & Keyboard Shortcuts
- **Saved Channels**: Bookmark any tuned frequency, demodulator mode, and filter width with **`★`** or **`B`**, launch them from the right dock or **`⌘K` / `Ctrl+K`** Command Palette.
- **Workstation Hotkeys**: `Space` (Play/Pause), `M` (Mute), `[` / `]` or `←` / `→` (`Shift` ×10 step tune), `1`–`6` (`WFM`, `NFM`, `AM`, `LSB`, `USB`, `CW`), `S` (Station Drawer), `B` (Bookmark), `R` (IQ Record).

### 4. Pre-Generated Regional & Thematic Frequency Maps (`studio_config/bandplans/`)
Validated JSON frequency maps are pre-generated by country/ITU region and topic, auto-discovered at build time, and layerable simultaneously via the **Maps** modal or custom JSON import:
- **7 Built-in Regions**:
  - `global.json` — ITU International Allocations & Industrial Safety
  - `eu-es.json` — Spain (`CNAF / HAREC`)
  - `eu-cept.json` — Europe (`CEPT / ITU Region 1`: PMR446, 8.33 kHz Airband, EU868 LoRa)
  - `uk-ofcom.json` — United Kingdom (`Ofcom`: 4m UK Band, NATS Airband, RSGB 2m)
  - `us-fcc.json` — United States (`FCC / Part 97`: 75 µs FM, FRS/GMRS, NOAA Weather)
  - `latam.json` — Latin America (`ITU Region 2 / CITEL`: 144–148 MHz 2m, ISM 915 MHz)
  - `jp-mic.json` — Japan (`MIC / ITU Region 3`: Wide-FM 76–95 MHz, Bosai, 422/429 MHz)
- **6 Built-in Themes**: `aviation.json`, `satellites.json`, `amateur-harec.json`, `maritime.json`, `pmr-ism-iot.json`, `broadcast.json`.
- See [`studio_config/bandplans/README.md`](./studio_config/bandplans/README.md) and [`bandplan.schema.json`](./studio_config/bandplans/bandplan.schema.json).

### 5. All-in-One Digital & Aviation Decoders Suite (`Decoders`)
Master-detail telemetry workspace covering 9 protocols across 4 categories — coupled both to the live RF/antenna physics model in **Sandbox** mode and to SDR++ native C++ `.so`/`.dll` modules over **`studio_bridge`**:

| Category | Protocol / Decoder | Frequency | C++ Module / Mode | Highlights |
| :--- | :--- | :--- | :--- | :--- |
| **Aviation** | **ADS-B / Mode-S** | `1090.000 MHz` | `RAW` (2.0 MHz) | Interactive 300 km radar scope, aircraft table, range coupled to antenna/site/coax |
| **Aviation** | **ACARS / VDL2** | `131.725 MHz` | `AM` | Live aviation datalink log (registrations, flight IDs, METAR/position reports) |
| **Aviation** | **VOR / ILS** | `113.700 MHz` | `vor_receiver` / `AM` | SVG HSI/CDI compass radial indicator, Morse station ID, horizontal pol check |
| **Voice & Pagers** | **DMR / M17 / D-STAR** | `438.600 MHz` | `RAW` / `NFM` | Talkgroup monitor, TS1/TS2 slots, Color Code, live BER % readout |
| **Voice & Pagers** | **POCSAG / FLEX** | `148.625 MHz` | `pager_decoder` / `NFM` | Numeric & alphanumeric CAPCODE decoder feed |
| **Amateur Digital** | **FT8 / FT4** | `14.074 MHz` | `USB` | 15s UTC slot bar, weak-signal SNR (`-20 dB`), Maidenhead grid exchanges |
| **Amateur Digital** | **APRS AX.25 / ISS** | `144.800 MHz` | `NFM` | Digipeater path, iGate/weather/mobile packet telemetry |
| **Maritime & Space** | **AIS Maritime** | `162.000 MHz` | `NFM` (25 kHz) | Dual-channel A/B vessel tracking (MMSI, SOG, COG, range) |
| **Maritime & Space** | **Meteor-M2 LRPT** | `137.900 MHz` | `meteor_demodulator` / `RAW` | Live OQPSK constellation diagram, Doppler tracking & progressive Earth imagery |

---

## Architecture

```
┌────────────────────────────────────────────────────────────────────┐
│  studio-app/ (React 19 + TypeScript + WebGL2 + Tauri v2 Shell)     │
│  • Radio | Decoders  ·  Station Slide-Over Drawer                  │
│  • Optional XP Course <-> Direct Pro  ·  Sandbox + Bridge Client   │
└───────────────────────────────▲────────────────────────────────────┘
                                │ WebSocket (Binary SFFT + JSON-RPC)
                                │ ws://127.0.0.1:5259
┌───────────────────────────────▼────────────────────────────────────┐
│  misc_modules/studio_bridge/ (C++17 SDR++ Module)                  │
│  • Streams real-time FFT frames from gui::waterfall                │
│  • JSON-RPC control for tuning, sources, VFOs, radio & decoders    │
└───────────────────────────────▲────────────────────────────────────┘
                                │
┌───────────────────────────────▼────────────────────────────────────┐
│  core/ + *_modules/ (Upstream SDR++ C++ SIMD DSP Engine)           │
│  • Multi-VFO, RTL-SDR, SoapySDR, File, Radio, VOR, Pager, Meteor   │
└────────────────────────────────────────────────────────────────────┘
```

---

## Build, Test & Run Locally

### 1. Build the C++ SDR++ Engine & `studio_bridge` (Linux)
```bash
sudo apt-get update
sudo apt-get install -y cmake ninja-build pkg-config libgl-dev libfftw3-dev libvolk-dev libglfw3-dev libzstd-dev librtlsdr-dev

cmake -B build -G Ninja \
  -DCMAKE_BUILD_TYPE=Release \
  -DOPT_BUILD_STUDIO_BRIDGE=ON \
  -DOPT_BUILD_VOR_RECEIVER=ON \
  -DOPT_BUILD_AIRSPY_SOURCE=OFF \
  -DOPT_BUILD_AIRSPYHF_SOURCE=OFF \
  -DOPT_BUILD_HACKRF_SOURCE=OFF \
  -DOPT_BUILD_PLUTOSDR_SOURCE=OFF \
  -DOPT_BUILD_AUDIO_SOURCE=OFF \
  -DOPT_BUILD_AUDIO_SINK=OFF \
  -DOPT_BUILD_DISCORD_PRESENCE=OFF
ninja -C build
```

### 2. Run SDRStudio Web UI or Desktop Tauri App
```bash
cd studio-app
npm install
npm run prebuild:tauri
npm run dev           # Web dev server
# OR: npm run tauri dev
```

### 3. Typecheck, Unit Tests & Production Build
```bash
cd studio-app
npm run prebuild:tauri
npm run typecheck
npm test
npm run build
```

---

## License & Git Workflow
- **License**: **GPL-3.0** (matching upstream `SDRPlusPlus`).
- **Branches**:
  - `studio/main` is the default branch containing SDRStudio frontend, desktop Tauri configuration, bandplan configs, and multi-platform workflows (`sdrstudio-release.yml`, `studio-ci.yml`, `build_all.yml`).
  - `master` tracks `upstream/master` (`AlexandreRouma/SDRPlusPlus`).
