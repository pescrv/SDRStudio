# SDRStudio

**The All-in-One Cross-Platform SDR Workstation, Digital Decoder Suite & RF Engineering Lab — powered by `SDR++ Core`.**

SDRStudio is an active fork of [AlexandreRouma/SDRPlusPlus](https://github.com/AlexandreRouma/SDRPlusPlus) (`GPL-3.0`) that pairs SDR++'s high-performance C++ SIMD DSP engine and hardware ecosystem with a calm, precision desktop interface, GPU-accelerated WebGL2 spectrum/waterfall visualization, an integrated digital/aviation decoder suite, composable region & theme frequency maps, and a hands-on RF/antenna engineering lab.

> Upstream SDR++ lineage, original documentation, and credits are preserved in [`UPSTREAM_SDRPP_README.md`](./UPSTREAM_SDRPP_README.md) and [`license`](./license).

---

## Screenshots

### Radio Workspace (WebGL2 GPU Waterfall, Composable Bandplan Ribbon & Flat Inspector Rail)
![SDRStudio Radio Workspace](docs/screenshots/explorer.png)

### Digital & Aviation Decoders (Master-Detail Suite: ADS-B 1090 MHz, ACARS, VOR, DMR, FT8, AIS, Meteor)
![SDRStudio All-in-One Decoders](docs/screenshots/decoders-adsb.png)

### Antenas & RF Engineering Bench (Wavelength λ, Polarization, Location/Horizon & Coax Simulator)
![SDRStudio Antenas & RF Engineering Bench](docs/screenshots/academy-antennas.png)

### Pro Workspace (Multi-VFO, Live DSP Pipeline X-Ray, IQ Recorder & SDR++ Bridge)
![SDRStudio Pro Workspace](docs/screenshots/pro-lab.png)

---

## Key Capabilities

### 1. Precision Desktop UI & Full SDR++ Power
- **Edge-to-Edge Workstation Chrome**: Calm neutral graphite surfaces with `1px` hairline dividers, a fixed single-row `48px` top bar (`TopBar`), a `28px` bottom status bar (`StatusBar`) with an on-demand RF Coach diagnostics popover, a flat right inspector rail (`ControlDock`), and a collapsible bottom `Guía` signal drawer (`SignalInspectorCard`).
- **WebGL2 GPU Waterfall + Phosphor Persistence + Peak Hold**: Smooth 60 fps scrolling spectrogram with `Inferno Studio`, `Phosphor Cyan`, `Viridis Pro`, and `SDR++ Classic` colormaps (plus automatic Canvas2D fallback).
- **On-Demand Instant Replay (Time-Scrubbing)**: Ring buffer of recent FFT frames lets you toggle the Replay bar only when needed to pause and rewind transient signals (ACARS, APRS, LoRa, ADS-B) without missing transmissions.
- **Interactive Multi-VFO & Per-Digit Tuning**: Drag or resize multiple VFO passbands directly on the spectrum, click/scroll individual frequency digits in the recessed readout, or jump anywhere instantly with the **`Ctrl/Cmd + K`** Command Palette.
- **Cross-Platform Desktop/Mobile Ready**: Built with React 19, TypeScript, Tailwind CSS v4, and a Tauri v2 native shell (`studio-app/src-tauri/`) targeting Linux, macOS, and Windows, plus browser remote access.

### 2. All-in-One Digital & Aviation Decoders Suite (`Decodificadores`)
Structured as a Master-Detail workspace with a compact protocol rail and an optional live `Espectro` strip, covering 9 protocols across 4 categories — coupled both to the live RF/antenna physics model in `Sandbox` mode and to SDR++'s native `.so` modules over `studio_bridge`:

| Category | Protocol / Decoder | Frequency | C++ Module / Mode | Highlights |
| :--- | :--- | :--- | :--- | :--- |
| **Aviación** | **ADS-B / Modo-S** | `1090.000 MHz` | `RAW` (2.0 MHz) | Interactive 300 km SVG Radar Scope, aircraft table, dynamic range coupled to antenna/location/coax |
| **Aviación** | **ACARS / VDL2** | `131.725 MHz` | `AM` | Live aviation datalink log (registrations, flight IDs, METAR/position messages) |
| **Aviación** | **VOR / ILS** | `113.700 MHz` | `vor_receiver.so` / `AM` | SVG HSI/CDI compass radial indicator, Morse station ID, horizontal polarization lock |
| **Voz & Pagers** | **DMR / M17 / D-STAR** | `438.600 MHz` | `RAW` / `NFM` | Talkgroup monitor, TS1/TS2, Color Code, live BER % meter |
| **Voz & Pagers** | **POCSAG / FLEX** | `148.625 MHz` | `pager_decoder.so` / `NFM` | Numeric & alphanumeric CAPCODE decoder feed |
| **Radioafición Digital** | **FT8 / FT4** | `14.074 MHz` | `USB` | 15s UTC slot bar, weak-signal SNR (`-20 dB`), Maidenhead grids |
| **Radioafición Digital** | **APRS AX.25 / ISS** | `144.800 MHz` | `NFM` | Digipeater path, iGate/weather/mobile packets |
| **Marítimo & Satélites** | **AIS Marítimo** | `162.000 MHz` | `NFM` (25 kHz) | Dual-channel A/B vessel tracking (MMSI, SOG, COG, distance) |
| **Marítimo & Satélites** | **Meteor-M2 LRPT** | `137.900 MHz` | `meteor_demodulator.so` / `RAW` | Live OQPSK constellation diagram, Doppler tracking & progressive Earth scanline view |

*(Compiled upstream C++ modules verified in this branch: `radio.so`, `vor_receiver.so`, `pager_decoder.so`, `meteor_demodulator.so`, `atv_decoder.so`, `studio_bridge.so`, `rtl_sdr_source.so`, `file_source.so`.)*

### 3. RF & Antenna Engineering Lab (`Antenas & RF`)
Structured as a Master-Detail Engineering Bench (`Longitud de Onda (λ)`, `Polarización y Ubicación`, `Catálogo de Antenas (9)`, `Pipeline DSP`, `Misiones Prácticas`) with live link metrics and an optional `Espectro` strip:
- **Integrated `StatusBar` RF Coach Diagnostics**: Quiet bottom-right indicator opening a diagnostics popover with 1-click fixes when detecting modulation mistakes (e.g. `NFM` instead of `AM` on airband, `USB` vs `LSB` on 40m), ADC LNA clipping/FM overload, cross-polarization loss, or indoor QRM.
- **Wavelength & Antenna Size Calculator ($\lambda = c/f$)**: Real-time dimensions for $\lambda/4$ monopoles, $\lambda/2$ dipoles, and Yagi reflectors/directors with human-scale comparisons.
- **Polarization Visualizer**: Interactive SVG wave vs receiving antenna plane calculating exact dB mismatch loss (`0 dB`, `-3 dB`, `-20 dB`) across Vertical, Horizontal, RHCP, and LHCP.
- **9 Real Antenna Profiles**: Radiation-pattern SVGs and frequency efficiency curves (`Monopolo λ/4`, `Dipolo λ/2`, `V-Dipolo 120°`, `QFH RHCP`, `Discono`, `Yagi`, `Loop Magnético`, `Hilo Largo HF`, `Colineal 1090`).
- **Location, Height, Radio Horizon & Coax Simulator**: Compares `Escritorio interior`, `Ventana`, `Balcón / Terraza`, and `Tejado / Mástil` with radio horizon ($d = 4.12\sqrt{h}$ km), wall attenuation, urban QRM, and cable loss (`RG58`, `RG213`, `LMR400`) — visibly affecting live SNR and radar range.
- **DSP Pipeline X-Ray & Live Quests**: Interactive `sdrpp_core` signal chain inspector (also embedded in `Pro`) and 6 self-verifying field missions.

### 4. Composable Frequency Maps (`studio_config/bandplans/`)
Frequency maps are schema-validated JSON files split into **Regions** (`regions/*.json`) and **Themes** (`themes/*.json`). Enable multiple layers simultaneously or drop/import your own `.json` pack without touching code:
- **Built-in Regions**: `global.json` (ITU baseline), `eu-es.json` (**España CNAF / HAREC**: 160m–70cm, FM 50 µs, DAB+, TDT, ENAIRE, PMR446, EU868 LoRa), `us-fcc.json` (FCC ITU-2).
- **Built-in Themes**: `aviation.json`, `satellites.json`, `amateur-harec.json`, `maritime.json`, `pmr-ism-iot.json`, `broadcast.json`.
- See [`studio_config/bandplans/README.md`](./studio_config/bandplans/README.md) and [`bandplan.schema.json`](./studio_config/bandplans/bandplan.schema.json).

---

## Architecture

```
┌────────────────────────────────────────────────────────────────────┐
│  studio-app/ (React 19 + TypeScript + WebGL2 + Tauri v2 Shell)     │
│  • Radio / Decodificadores / Antenas & RF / Pro                    │
│  • Built-in Sandbox RF Engine (no hardware needed) + Bridge Client │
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

## Build, Test & Run

### 1. Build the C++ SDR++ Engine & `studio_bridge` (Ubuntu / Linux)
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

### 2. Run the SDRStudio UI (with Sandbox RF or Bridge mode)
```bash
cd studio-app
npm install
npm run dev
```

### 3. Run Typecheck, Tests & Production Build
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
  - `studio/main` is the active default branch containing all SDRStudio features, config files, and UI.
  - `master` cleanly tracks `upstream/master` (`AlexandreRouma/SDRPlusPlus`).
