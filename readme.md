# SDRStudio

**Cross-Platform SDR Workstation, Digital Decoder Suite & Practical RF Course — powered by `SDR++ Core`.**

SDRStudio is an active fork of [AlexandreRouma/SDRPlusPlus](https://github.com/AlexandreRouma/SDRPlusPlus) (`GPL-3.0`) combining SDR++'s C++ SIMD DSP engine and hardware ecosystem with a calm Braun-inspired hardware UI (Light & Matte Dark themes), an integrated 6-level hands-on RF course (`Curso → Pro`), bilingual **Spanish / English** controls, GPU WebGL2 spectrum/waterfall visualization, 9 digital/aviation decoders, and composable JSON frequency maps.

> Upstream SDR++ lineage, original documentation, and credits are preserved in [`UPSTREAM_SDRPP_README.md`](./UPSTREAM_SDRPP_README.md) and [`license`](./license).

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
Instead of burying beginners under 40 sliders or splitting learning into an isolated page, SDRStudio embeds a **6-level hands-on curriculum** (`CourseRail`) directly into the live instrument:
- **Level 1 — Primer Contacto / First Contact**: Quick-start stations, live spectrum/waterfall reading, and audio monitor. Unlocks Demodulators & Squelch.
- **Level 2 — Modulación y Filtro / Modulation & Filter**: Hands-on `NFM` + Squelch (`PMR446`) and why VHF Airband (`118–137 MHz`) uses `AM` instead of FM. Unlocks LNA Gain, AGC, FM Notch & RF Coach.
- **Level 3 — Ganancia RF y Banda Lateral / RF Gain & SSB**: Preventing ADC saturation with `FM Notch` and tuning 40m `LSB`. Unlocks the full `Antena / Antenna` Engineering Lab.
- **Level 4 — Antenas, Polarización y Ubicación / Antennas & Site**: Sizing antennas with $\lambda = c/f$, orbital polarization on `ISS 145.800 MHz`, and upgrading coax/height (`RG213`/`LMR400`). Unlocks the 9-protocol `Decodificadores / Decoders` suite.
- **Level 5 — Decodificadores Digitales / Digital Decoders**: Optimizing `ADS-B 1090 MHz` range and exploring digital telemetry (`Meteor LRPT`, `VOR`, `DMR`, `FT8`, `AIS`, etc.). Unlocks all Pro tools.
- **Level 6 — Estación Avanzada / Pro Mastery**: Parallel `Multi-VFO` channels, `DSP X-Ray`, `Instant Replay`, `IQ Recorder`, and `SDR++ C++ Bridge`.
- **Switch Anytime**: Toggle between **`Curso`** and **`Pro`** in the top bar (or via `Ctrl/Cmd + K`) whenever you want unrestricted access.

### 2. Clean Hardware Aesthetic & Bilingual UI (`ES | EN`)
- **Anti-GenAI Hardware Chassis**: Default warm anodized Studio Light theme (inspired by classic test instruments) plus optional Matte Dark mode, crisp `1px` hairline dividers, solid fader sliders, recessed dark scope bezel for the RF waterfall, and zero decorative gradients.
- **Instant Spanish / English Toggle**: Live language switcher in the top bar covering every control, decoder feed, course mission, antenna profile, and `RF Coach` diagnostic.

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

## Compiled Multi-Platform Releases (GitHub Actions)

Two automated GitHub Actions workflows compile both the C++ `SDR++ Core + studio_bridge` engine and the cross-platform `SDRStudio` Tauri desktop & web applications on every push to `studio/main` (published automatically to the **`nightly`** GitHub Release and workflow artifacts):

- **`.github/workflows/sdrstudio-release.yml` (`SDRStudio Multi-Platform Builds`)**:
  - **Windows x64**: `SDRStudio-windows-x64.msi` & `SDRStudio-windows-x64-setup.exe`
  - **macOS Apple Silicon (ARM64)**: `SDRStudio-macos-arm64.dmg`
  - **macOS Intel (x64)**: `SDRStudio-macos-x64.dmg`
  - **Linux x64**: `SDRStudio-linux-x64.AppImage` & `SDRStudio-linux-x64.deb`
  - **Web / Browser Distribution**: `SDRStudio-web.zip`
- **`.github/workflows/build_all.yml` (`Build Binaries`)**:
  - Cross-platform C++ SDR++ Engine & `studio_bridge` builds for Windows x64, macOS Intel/ARM, Debian/Ubuntu (`amd64` + `aarch64`), and Android (`.apk`).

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
  - `studio/main` is the active default branch containing all SDRStudio features, config files, and multi-platform workflows.
  - `master` cleanly tracks `upstream/master` (`AlexandreRouma/SDRPlusPlus`).
