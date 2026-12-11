# SDRStudio

**The 2026 All-in-One Cross-Platform SDR Workstation, Digital Decoder Suite & RF Learning Lab — powered by `SDR++ Core`.**

SDRStudio is an active fork of [AlexandreRouma/SDRPlusPlus](https://github.com/AlexandreRouma/SDRPlusPlus) (`GPL-3.0`) that pairs SDR++'s high-performance C++ SIMD DSP engine and hardware ecosystem with a decoupled modern 2026 interface, GPU-accelerated WebGL2 spectrum/waterfall visualization, an integrated digital/aviation decoder suite, composable region & theme frequency maps, and a hands-on RF/Antenna academy.

> Upstream SDR++ lineage, original documentation, and credits are preserved in [`UPSTREAM_SDRPP_README.md`](./UPSTREAM_SDRPP_README.md) and [`license`](./license).

---

## Live Screenshots

### Explorer Workspace (WebGL2 GPU Waterfall, Composable Bandplan Ribbon & RF Coach)
![SDRStudio Explorer Workspace](docs/screenshots/explorer.png)

### All-in-One Digital & Aviation Decoders (ADS-B 1090 MHz Radar, ACARS, VOR, DMR, FT8, AIS, Meteor)
![SDRStudio All-in-One Decoders](docs/screenshots/decoders-adsb.png)

### Academia RF & Antenas (Wavelength λ, Polarization Loss, Location/Horizon & Coax Simulator)
![SDRStudio RF & Antenna Lab](docs/screenshots/academy-antennas.png)

### Pro Lab (Multi-VFO, Live DSP Pipeline X-Ray, IQ Recorder & SDR++ Bridge)
![SDRStudio Pro Lab](docs/screenshots/pro-lab.png)

---

## Key Capabilities

### 1. 2026 GPU UI & Full SDR++ Power
- **WebGL2 GPU Waterfall + Phosphor Persistence + Peak Hold**: Smooth 60 fps scrolling spectrogram with `Inferno Studio`, `Phosphor Cyan`, `Viridis Pro`, and `SDR++ Classic` colormaps (plus automatic Canvas2D fallback).
- **Instant Replay (Time-Scrubbing)**: Ring buffer of recent FFT frames lets you pause and rewind transient signals (ACARS, APRS, LoRa, ADS-B) without missing transmissions.
- **Interactive Multi-VFO & Per-Digit Tuning**: Drag or resize multiple VFO passbands directly on the spectrum, click/scroll individual frequency digits, or jump anywhere instantly with the **`Ctrl/Cmd + K`** Command Palette.
- **Cross-Platform Desktop/Mobile Ready**: Built with React 19, TypeScript, Tailwind CSS v4, and a Tauri v2 native shell (`studio-app/src-tauri/`) targeting Linux, macOS, and Windows, plus browser remote access.

### 2. All-in-One Digital & Aviation Decoders Suite (`Decodificadores`)
Includes a unified hub covering 9 protocols across 4 categories — coupled both to the live RF/antenna model in `Sandbox RF` mode and to SDR++'s native `.so` modules over `studio_bridge`:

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

### 3. RF, Antenna & Learning Lab (`Academia RF`)
Designed so beginners learn real RF physics hands-on while advanced users have precision tools:
- **Live RF Coach**: Real-time diagnostics flagging modulation mistakes (e.g. `NFM` instead of `AM` on airband, `USB` vs `LSB` on 40m), ADC LNA clipping/FM overload, cross-polarization loss, and indoor QRM with 1-click fixes.
- **Wavelength & Antenna Size Calculator ($\lambda = c/f$)**: Real-time dimensions for $\lambda/4$ monopoles, $\lambda/2$ dipoles, and Yagi reflectors/directors with human-scale comparisons.
- **Polarization Visualizer**: Interactive SVG wave vs receiving antenna plane calculating exact dB mismatch loss (`0 dB`, `-3 dB`, `-20 dB`) across Vertical, Horizontal, RHCP, and LHCP.
- **9 Real Antenna Profiles**: Radiation-pattern SVGs and frequency efficiency curves (`Monopolo λ/4`, `Dipolo λ/2`, `V-Dipolo 120°`, `QFH RHCP`, `Discono`, `Yagi`, `Loop Magnético`, `Hilo Largo HF`, `Colineal 1090`).
- **Location, Height, Radio Horizon & Coax Simulator**: Compares `Escritorio interior`, `Ventana`, `Balcón`, and `Tejado` with radio horizon ($d = 4.12\sqrt{h}$ km), wall attenuation, urban QRM, and cable loss (`RG-58`, `RG-213`, `LMR-400`) — visibly affecting live SNR and radar range.
- **DSP Pipeline X-Ray & Live Quests**: Interactive `sdrpp_core` signal chain inspector and 6 self-verifying field missions.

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
│  • Explorer / Decodificadores / Pro Lab / Academia RF              │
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
  - `master` cleanly tracks `upstream/master` (`AlexandreRouma/SDRPlusPlus`).
  - `studio/main` contains all SDRStudio features, config files, and UI.
