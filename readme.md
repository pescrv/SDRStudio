# SDRStudio

[![SDRStudio Multi-Platform Builds](https://github.com/pescrv/SDRStudio/actions/workflows/sdrstudio-release.yml/badge.svg?branch=studio%2Fmain)](https://github.com/pescrv/SDRStudio/actions/workflows/sdrstudio-release.yml)
[![SDRStudio CI](https://github.com/pescrv/SDRStudio/actions/workflows/studio-ci.yml/badge.svg?branch=studio%2Fmain)](https://github.com/pescrv/SDRStudio/actions/workflows/studio-ci.yml)
[![Build Binaries](https://github.com/pescrv/SDRStudio/actions/workflows/build_all.yml/badge.svg?branch=studio%2Fmain)](https://github.com/pescrv/SDRStudio/actions/workflows/build_all.yml)
[![Nightly Releases](https://img.shields.io/github/v/release/pescrv/SDRStudio?include_prereleases&label=nightly%20downloads)](https://github.com/pescrv/SDRStudio/releases/tag/nightly)

**Cross-Platform SDR Workstation, Digital Decoder Suite & Practical RF Course — powered by `SDR++ Core`.**

SDRStudio is an active fork of [AlexandreRouma/SDRPlusPlus](https://github.com/AlexandreRouma/SDRPlusPlus) (`GPL-3.0`) combining SDR++'s C++ SIMD DSP engine and hardware ecosystem with a Braun-inspired hardware workstation UI (Studio Light & Matte Dark themes), an integrated 6-level hands-on RF course (`Curso → Pro`), full **Spanish / English** controls, GPU WebGL2 spectrum/waterfall visualization, 9 digital/aviation decoders, and composable JSON frequency maps.

> Upstream SDR++ lineage, original documentation, and credits are preserved in [`UPSTREAM_SDRPP_README.md`](./UPSTREAM_SDRPP_README.md) and [`license`](./license).

---

## Download Compiled Builds (`nightly`)

Pre-built desktop applications and bundles are compiled automatically across GitHub Actions runners on every push to `studio/main` and published under [**GitHub Releases (`nightly`)**](https://github.com/pescrv/SDRStudio/releases/tag/nightly):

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

### Radio Workspace (WebGL2 GPU Waterfall, Bandplan Ribbon & Inspector Rail)
![SDRStudio Radio Workspace](docs/screenshots/explorer.png)

### Digital & Aviation Decoders (ADS-B 1090 MHz, ACARS, VOR, DMR, FT8, AIS, Meteor)
![SDRStudio All-in-One Decoders](docs/screenshots/decoders-adsb.png)

### Antenna & RF Engineering Bench (Wavelength λ, Polarization, Site & Coax Simulator)
![SDRStudio Antenas & RF Engineering Bench](docs/screenshots/academy-antennas.png)

### Pro Workspace (Multi-VFO, Live DSP Pipeline X-Ray, IQ Recorder & SDR++ Bridge)
![SDRStudio Pro Workspace](docs/screenshots/pro-lab.png)

---

## Key Capabilities

### 1. Integrated Practical RF Course (`Curso 1/6 → Pro`)
Instead of burying beginners under 40 sliders or isolating learning into static pages, SDRStudio embeds a **6-level hands-on curriculum** (`CourseRail`) directly into the live instrument. Each milestone verifies real receiver adjustments and progressively unlocks advanced tools, with an instant **`Curso | Pro`** switch in the top bar (or `Ctrl/Cmd + K`):

| Level | Module | Hands-On Milestone | Tools Unlocked |
| :---: | :--- | :--- | :--- |
| **1** | **Primer Contacto / First Contact** | Tune FM broadcast (`98.0 MHz`), enable monitor audio or sweep to airband (`126.5 MHz`) | Quick-start presets, free VFO tuning & spectrum/waterfall view |
| **2** | **Modulación y Filtro / Modulation & Filter** | Configure `PMR446` with `NFM` + Squelch and VHF airband (`118–137 MHz`) in `AM` | Demodulator selector (`WFM`..`RAW`), filter width, step & Squelch |
| **3** | **Ganancia RF y SSB / RF Gain & SSB** | Clean VHF reception with `FM Notch` (no clipping) and 40m `LSB` tuning (`≤3.5 kHz`) | `LNA Gain`, `AGC`, `FM Notch` & live `RF Coach` diagnostics |
| **4** | **Antenas, Polarización y Altura / Antennas & Site** | Size `λ = c/f`, mount orbital antenna on `ISS 145.800 MHz`, move outdoors + upgrade coax | Full `Antena / Antenna` Engineering Lab (9 profiles, polarization, coax) |
| **5** | **Decodificadores Digitales / Digital Decoders** | Optimize `ADS-B 1090 MHz` range (`Rooftop` + `LMR400`) & inspect another digital protocol | All-in-One `Decodificadores / Decoders` workspace (9 protocols) |
| **6** | **Estación Avanzada / Pro Mastery** | Create a parallel 2nd VFO and inspect `DSP Pipeline`, `Instant Replay`, `IQ Recorder`, or `Bridge` | Full `Pro` Suite (`Multi-VFO`, `DSP X-Ray`, `Replay`, `IQ`, `SDR++ Bridge`) |

### 2. Minimal Hardware Aesthetic & Bilingual UI (`ES | EN`)
- **Hardware Instrument Chassis**: Default anodized **Studio Light** palette (`#F3F2EE` / `#FFFFFF` / Braun signal accent `#D9480F`) plus toggleable **Matte Dark** mode (`#151515`), crisp `1px` hairline dividers, solid fader sliders, dark recessed RF scope bezel, and zero decorative gradients.
- **Instant Spanish / English Toggle (`ES | EN`)**: Live language switch in the top bar translating all workstation controls, decoder feeds, course milestones, antenna profiles, and `RF Coach` diagnostics.

### 3. All-in-One Digital & Aviation Decoders Suite (`Decodificadores` / `Decoders`)
Master-Detail workspace covering 9 protocols across 4 categories — coupled both to the live RF/antenna physics model in `Sandbox` mode and to SDR++'s native C++ `.so`/`.dll` modules over `studio_bridge`:

| Category | Protocol / Decoder | Frequency | C++ Module / Mode | Highlights |
| :--- | :--- | :--- | :--- | :--- |
| **Aviation** | **ADS-B / Mode-S** | `1090.000 MHz` | `RAW` (2.0 MHz) | Interactive 300 km radar scope, aircraft table, dynamic range coupled to antenna/site/coax |
| **Aviation** | **ACARS / VDL2** | `131.725 MHz` | `AM` | Live aviation datalink log (registrations, flight IDs, METAR/position messages) |
| **Aviation** | **VOR / ILS** | `113.700 MHz` | `vor_receiver` / `AM` | SVG HSI/CDI compass radial indicator, Morse station ID, horizontal polarization lock |
| **Voice & Pagers** | **DMR / M17 / D-STAR** | `438.600 MHz` | `RAW` / `NFM` | Talkgroup monitor, TS1/TS2, Color Code, live BER % meter |
| **Voice & Pagers** | **POCSAG / FLEX** | `148.625 MHz` | `pager_decoder` / `NFM` | Numeric & alphanumeric CAPCODE decoder feed |
| **Amateur Digital** | **FT8 / FT4** | `14.074 MHz` | `USB` | 15s UTC slot bar, weak-signal SNR (`-20 dB`), Maidenhead grids |
| **Amateur Digital** | **APRS AX.25 / ISS** | `144.800 MHz` | `NFM` | Digipeater path, iGate/weather/mobile packets |
| **Maritime & Space** | **AIS Maritime** | `162.000 MHz` | `NFM` (25 kHz) | Dual-channel A/B vessel tracking (MMSI, SOG, COG, distance) |
| **Maritime & Space** | **Meteor-M2 LRPT** | `137.900 MHz` | `meteor_demodulator` / `RAW` | Live OQPSK constellation diagram, Doppler tracking & progressive Earth imagery |

### 4. Composable Frequency Maps (`studio_config/bandplans/`)
Schema-validated JSON files split into **Regions** (`regions/*.json`) and **Themes** (`themes/*.json`). Enable multiple layers simultaneously or import your own `.json` pack:
- **Built-in Regions**: `global.json` (ITU), `eu-es.json` (España CNAF / HAREC), `us-fcc.json` (US FCC).
- **Built-in Themes**: `aviation.json`, `satellites.json`, `amateur-harec.json`, `maritime.json`, `pmr-ism-iot.json`, `broadcast.json`.
- See [`studio_config/bandplans/README.md`](./studio_config/bandplans/README.md) and [`bandplan.schema.json`](./studio_config/bandplans/bandplan.schema.json).

---

## Architecture

```
┌────────────────────────────────────────────────────────────────────┐
│  studio-app/ (React 19 + TypeScript + WebGL2 + Tauri v2 Shell)     │
│  • Radio / Decoders / Antenna  |  Course (1–6) <-> Pro             │
│  • Built-in Sandbox RF Engine + Live Bridge Client                 │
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
npm run typecheck
npm test
npm run build
```

---

## License & Git Workflow
- **License**: **GPL-3.0** (matching upstream `SDRPlusPlus`).
- **Branches**:
  - `studio/main` is the default branch containing all SDRStudio features, config files, and multi-platform workflows (`sdrstudio-release.yml`, `studio-ci.yml`, `build_all.yml`).
  - `master` cleanly tracks `upstream/master` (`AlexandreRouma/SDRPlusPlus`).
