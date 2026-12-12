#include "ws_server.h"
#include <imgui.h>
#include <module.h>
#include <gui/gui.h>
#include <gui/main_window.h>
#include <gui/style.h>
#include <gui/tuner.h>
#include <signal_path/signal_path.h>
#include <core.h>
#include <config.h>
#include <utils/flog.h>
#include <radio_interface.h>
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cstring>
#include <json.hpp>
#include <thread>
#include <vector>

#define CONCAT(a, b) ((std::string(a) + b).c_str())

SDRPP_MOD_INFO{
    /* Name:            */ "studio_bridge",
    /* Description:     */ "SDRStudio WebSocket & JSON-RPC Bridge",
    /* Author:          */ "SDRStudio",
    /* Version:         */ 0, 1, 0,
    /* Max instances    */ 1
};

ConfigManager config;

namespace {
    const char* radioModeToStr(int mode) {
        switch (mode) {
            case RADIO_IFACE_MODE_NFM: return "NFM";
            case RADIO_IFACE_MODE_WFM: return "WFM";
            case RADIO_IFACE_MODE_AM: return "AM";
            case RADIO_IFACE_MODE_DSB: return "DSB";
            case RADIO_IFACE_MODE_USB: return "USB";
            case RADIO_IFACE_MODE_CW: return "CW";
            case RADIO_IFACE_MODE_LSB: return "LSB";
            case RADIO_IFACE_MODE_RAW: return "RAW";
            default: return "NFM";
        }
    }

    int strToRadioMode(const std::string& modeStr) {
        if (modeStr == "NFM") return RADIO_IFACE_MODE_NFM;
        if (modeStr == "WFM") return RADIO_IFACE_MODE_WFM;
        if (modeStr == "AM") return RADIO_IFACE_MODE_AM;
        if (modeStr == "DSB") return RADIO_IFACE_MODE_DSB;
        if (modeStr == "USB") return RADIO_IFACE_MODE_USB;
        if (modeStr == "CW") return RADIO_IFACE_MODE_CW;
        if (modeStr == "LSB") return RADIO_IFACE_MODE_LSB;
        if (modeStr == "RAW") return RADIO_IFACE_MODE_RAW;
        return -1;
    }
} // namespace

class StudioBridgeModule : public ModuleManager::Instance {
public:
    StudioBridgeModule(std::string name) {
        this->name = name;

        config.acquire();
        if (!config.conf.contains(name)) {
            config.conf[name]["host"] = "127.0.0.1";
            config.conf[name]["port"] = 5259;
            config.conf[name]["autoStart"] = true;
            config.conf[name]["fftRate"] = 30;
            config.conf[name]["fftBins"] = 2048;
        }
        std::string host = config.conf[name].value("host", "127.0.0.1");
        std::snprintf(hostname, sizeof(hostname), "%s", host.c_str());
        port = config.conf[name].value("port", 5259);
        autoStart = config.conf[name].value("autoStart", true);
        fftRate = std::clamp(config.conf[name].value("fftRate", 30), 5, 60);
        fftBins = std::clamp(config.conf[name].value("fftBins", 2048), 256, 8192);
        config.release(true);

        gui::menu.registerEntry(name, menuHandler, this, NULL);
    }

    ~StudioBridgeModule() {
        stopBridge();
        gui::menu.removeEntry(name);
    }

    void postInit() override {
        startTime = std::chrono::steady_clock::now();
        if (autoStart) {
            startBridge();
        }
    }

    void enable() override {
        enabled = true;
    }

    void disable() override {
        enabled = false;
    }

    bool isEnabled() override {
        return enabled;
    }

private:
    static void menuHandler(void* ctx) {
        StudioBridgeModule* _this = static_cast<StudioBridgeModule*>(ctx);
        float menuWidth = ImGui::GetContentRegionAvail().x;
        bool running = _this->ws.isRunning();

        if (running) { style::beginDisabled(); }
        if (ImGui::InputText(CONCAT("##_studio_bridge_host_", _this->name), _this->hostname, sizeof(_this->hostname))) {
            config.acquire();
            config.conf[_this->name]["host"] = std::string(_this->hostname);
            config.release(true);
        }
        ImGui::SameLine();
        ImGui::SetNextItemWidth(menuWidth - ImGui::GetCursorPosX());
        if (ImGui::InputInt(CONCAT("##_studio_bridge_port_", _this->name), &_this->port, 0, 0)) {
            config.acquire();
            config.conf[_this->name]["port"] = _this->port;
            config.release(true);
        }
        if (running) { style::endDisabled(); }

        ImGui::LeftLabel("FFT Rate (fps)");
        ImGui::SetNextItemWidth(menuWidth - ImGui::GetCursorPosX());
        if (ImGui::SliderInt(CONCAT("##_studio_bridge_rate_", _this->name), &_this->fftRate, 5, 60)) {
            config.acquire();
            config.conf[_this->name]["fftRate"] = _this->fftRate;
            config.release(true);
        }

        if (ImGui::Checkbox(CONCAT("Auto-start bridge##_studio_bridge_auto_", _this->name), &_this->autoStart)) {
            config.acquire();
            config.conf[_this->name]["autoStart"] = _this->autoStart;
            config.release(true);
        }

        if (running && ImGui::Button(CONCAT("Stop Bridge##_studio_bridge_stop_", _this->name), ImVec2(menuWidth, 0))) {
            _this->stopBridge();
        }
        else if (!running && ImGui::Button(CONCAT("Start Bridge##_studio_bridge_start_", _this->name), ImVec2(menuWidth, 0))) {
            _this->startBridge();
        }

        ImGui::TextUnformatted("Status:");
        ImGui::SameLine();
        if (running) {
            int clients = _this->ws.clientCount();
            ImGui::TextColored(ImVec4(0.13f, 0.83f, 0.93f, 1.0f), "ws://%s:%d (%d clients)", _this->hostname, _this->port, clients);
        }
        else {
            ImGui::TextUnformatted("Stopped");
        }
    }

    void startBridge() {
        stopBridge();
        if (!ws.start(hostname, port, [this](uint64_t clientId, const std::string& msg) {
                handleMessage(clientId, msg);
            })) {
            return;
        }
        streamStop.store(false);
        streamThread = std::thread(&StudioBridgeModule::fftStreamLoop, this);
    }

    void stopBridge() {
        streamStop.store(true);
        if (streamThread.joinable()) {
            streamThread.join();
        }
        ws.stop();
    }

    void fftStreamLoop() {
        while (!streamStop.load()) {
            int rate = std::clamp(fftRate, 5, 60);
            auto sleepDur = std::chrono::milliseconds(1000 / rate);

            if (ws.clientCount() > 0) {
                int rawWidth = 0;
                float* rawFft = gui::waterfall.acquireLatestFFT(rawWidth);
                if (rawFft != nullptr && rawWidth > 0) {
                    int outBins = (std::min)(fftBins, rawWidth);
                    double centerFreq = gui::waterfall.getCenterFrequency();
                    double sampleRate = gui::waterfall.getBandwidth();
                    float minDb = gui::waterfall.getFFTMin();
                    float maxDb = gui::waterfall.getFFTMax();

                    std::vector<float> downsampled(static_cast<size_t>(outBins));
                    if (outBins == rawWidth) {
                        std::memcpy(downsampled.data(), rawFft, static_cast<size_t>(outBins) * sizeof(float));
                    }
                    else {
                        for (int i = 0; i < outBins; ++i) {
                            int startIdx = (i * rawWidth) / outBins;
                            int endIdx = (std::max)(startIdx + 1, ((i + 1) * rawWidth) / outBins);
                            float peak = rawFft[startIdx];
                            for (int j = startIdx + 1; j < endIdx && j < rawWidth; ++j) {
                                if (rawFft[j] > peak) peak = rawFft[j];
                            }
                            downsampled[static_cast<size_t>(i)] = peak;
                        }
                    }

                    gui::waterfall.releaseLatestFFT();

                    // Binary frame layout:
                    // [0..3]  "SFFT" magic
                    // [4..7]  uint32 bins
                    // [8..15] double centerFreq
                    // [16..23] double sampleRate
                    // [24..27] float minDb
                    // [28..31] float maxDb
                    // [32..]  float[bins]
                    const uint32_t binsU32 = static_cast<uint32_t>(outBins);
                    std::vector<uint8_t> packet(32 + static_cast<size_t>(outBins) * sizeof(float));
                    std::memcpy(packet.data() + 0, "SFFT", 4);
                    std::memcpy(packet.data() + 4, &binsU32, sizeof(uint32_t));
                    std::memcpy(packet.data() + 8, &centerFreq, sizeof(double));
                    std::memcpy(packet.data() + 16, &sampleRate, sizeof(double));
                    std::memcpy(packet.data() + 24, &minDb, sizeof(float));
                    std::memcpy(packet.data() + 28, &maxDb, sizeof(float));
                    std::memcpy(packet.data() + 32, downsampled.data(), static_cast<size_t>(outBins) * sizeof(float));

                    ws.broadcastBinary(packet.data(), packet.size());
                }
            }

            std::this_thread::sleep_for(sleepDur);
        }
    }

    json buildDecodersPayload() {
        static const std::vector<std::string> kDecoderModules = {
            "radio",
            "pager_decoder",
            "meteor_demodulator",
            "vor_receiver",
            "dab_decoder",
            "atv_decoder",
            "weather_sat_decoder",
            "kg_sstv_decoder",
            "m17_decoder"
        };
        json list = json::array();
        for (const auto& [instName, instEntry] : core::moduleManager.instances) {
            std::string modName = core::moduleManager.getInstanceModuleName(instName);
            if (std::find(kDecoderModules.begin(), kDecoderModules.end(), modName) == kDecoderModules.end()) {
                continue;
            }
            list.push_back({
                { "instance", instName },
                { "module", modName },
                { "enabled", core::moduleManager.instanceEnabled(instName) }
            });
        }
        return list;
    }

    json buildStatePayload() {
        json state;
        state["running"] = gui::mainWindow.isPlaying();
        state["centerFreq"] = gui::waterfall.getCenterFrequency();
        state["sampleRate"] = gui::waterfall.getBandwidth();
        state["viewBandwidth"] = gui::waterfall.getViewBandwidth();
        state["viewOffset"] = gui::waterfall.getViewOffset();
        state["fftMin"] = gui::waterfall.getFFTMin();
        state["fftMax"] = gui::waterfall.getFFTMax();
        state["selectedVfo"] = gui::waterfall.selectedVFO;
        state["sources"] = sigpath::sourceManager.getSourceNames();

        json vfos = json::array();
        for (const auto& [vfoName, vfoPtr] : gui::waterfall.vfos) {
            if (!vfoPtr) continue;
            vfos.push_back({
                { "name", vfoName },
                { "offset", vfoPtr->generalOffset },
                { "bandwidth", vfoPtr->bandwidth },
                { "reference", vfoPtr->reference }
            });
        }
        state["vfos"] = vfos;

        std::string radioName = "Radio";
        if (!gui::waterfall.selectedVFO.empty() && core::modComManager.interfaceExists(gui::waterfall.selectedVFO)) {
            radioName = gui::waterfall.selectedVFO;
        }
        json radio = { { "available", false } };
        if (core::modComManager.interfaceExists(radioName)) {
            int modeId = 0;
            float bw = 12500.0f;
            float sqLvl = -70.0f;
            core::modComManager.callInterface(radioName, RADIO_IFACE_CMD_GET_MODE, NULL, &modeId);
            core::modComManager.callInterface(radioName, RADIO_IFACE_CMD_GET_BANDWIDTH, NULL, &bw);
            core::modComManager.callInterface(radioName, RADIO_IFACE_CMD_GET_SQUELCH_LEVEL, NULL, &sqLvl);
            radio["available"] = true;
            radio["instance"] = radioName;
            radio["mode"] = radioModeToStr(modeId);
            radio["bandwidth"] = bw;
            radio["squelchLevel"] = sqLvl;
        }
        state["radio"] = radio;
        state["decoders"] = buildDecodersPayload();
        return state;
    }

    void handleMessage(uint64_t clientId, const std::string& rawMsg) {
        json reply;
        json req;
        try {
            req = json::parse(rawMsg);
        }
        catch (const std::exception& e) {
            reply = { { "id", nullptr }, { "ok", false }, { "error", std::string("Invalid JSON: ") + e.what() } };
            ws.sendText(clientId, reply.dump());
            return;
        }

        json reqId = req.contains("id") ? req["id"] : json(nullptr);
        std::string method = req.value("method", "");
        json params = req.contains("params") && req["params"].is_object() ? req["params"] : json::object();

        try {
            if (method == "bridge.ping") {
                auto elapsedMs = std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - startTime).count();
                reply = {
                    { "id", reqId },
                    { "ok", true },
                    { "result", { { "pong", true }, { "clients", ws.clientCount() }, { "uptimeMs", elapsedMs } } }
                };
            }
            else if (method == "engine.getState") {
                reply = { { "id", reqId }, { "ok", true }, { "result", buildStatePayload() } };
            }
            else if (method == "tuner.setFrequency") {
                if (!params.contains("freq") || !params["freq"].is_number()) {
                    throw std::runtime_error("Missing numeric 'freq'");
                }
                double freq = params["freq"].get<double>();
                std::string vfo = params.value("vfo", gui::waterfall.selectedVFO);
                std::string mode = params.value("mode", "normal");
                if (!vfo.empty() && gui::waterfall.vfos.find(vfo) == gui::waterfall.vfos.end()) {
                    vfo = "";
                }
                if (mode == "center") {
                    tuner::centerTuning(vfo, freq);
                }
                else {
                    tuner::tune(tuner::TUNER_MODE_NORMAL, vfo, freq);
                }
                reply = { { "id", reqId }, { "ok", true }, { "result", buildStatePayload() } };
            }
            else if (method == "source.select") {
                std::string srcName = params.value("name", "");
                if (srcName.empty()) {
                    throw std::runtime_error("Missing 'name'");
                }
                sigpath::sourceManager.selectSource(srcName);
                reply = { { "id", reqId }, { "ok", true }, { "result", buildStatePayload() } };
            }
            else if (method == "source.start") {
                gui::mainWindow.setPlayState(true);
                reply = { { "id", reqId }, { "ok", true }, { "result", buildStatePayload() } };
            }
            else if (method == "source.stop") {
                gui::mainWindow.setPlayState(false);
                reply = { { "id", reqId }, { "ok", true }, { "result", buildStatePayload() } };
            }
            else if (method == "vfo.setOffset") {
                std::string vfo = params.value("vfo", gui::waterfall.selectedVFO);
                double offset = params.value("offset", 0.0);
                if (!vfo.empty() && sigpath::vfoManager.vfoExists(vfo)) {
                    sigpath::vfoManager.setCenterOffset(vfo, offset);
                }
                reply = { { "id", reqId }, { "ok", true }, { "result", buildStatePayload() } };
            }
            else if (method == "vfo.setBandwidth") {
                std::string vfo = params.value("vfo", gui::waterfall.selectedVFO);
                double bw = params.value("bandwidth", 12500.0);
                if (!vfo.empty() && sigpath::vfoManager.vfoExists(vfo)) {
                    sigpath::vfoManager.setBandwidth(vfo, bw);
                }
                reply = { { "id", reqId }, { "ok", true }, { "result", buildStatePayload() } };
            }
            else if (method == "radio.setMode") {
                std::string modeStr = params.value("mode", "NFM");
                std::string radioName = params.value("radioName", gui::waterfall.selectedVFO.empty() ? std::string("Radio") : gui::waterfall.selectedVFO);
                int modeId = strToRadioMode(modeStr);
                if (modeId < 0) {
                    throw std::runtime_error("Unsupported radio mode: " + modeStr);
                }
                if (!core::modComManager.callInterface(radioName, RADIO_IFACE_CMD_SET_MODE, &modeId, NULL)) {
                    throw std::runtime_error("Radio interface not available: " + radioName);
                }
                reply = { { "id", reqId }, { "ok", true }, { "result", buildStatePayload() } };
            }
            else if (method == "radio.setBandwidth") {
                float bw = params.value("bandwidth", 12500.0f);
                std::string radioName = params.value("radioName", gui::waterfall.selectedVFO.empty() ? std::string("Radio") : gui::waterfall.selectedVFO);
                if (!core::modComManager.callInterface(radioName, RADIO_IFACE_CMD_SET_BANDWIDTH, &bw, NULL)) {
                    throw std::runtime_error("Radio interface not available: " + radioName);
                }
                reply = { { "id", reqId }, { "ok", true }, { "result", buildStatePayload() } };
            }
            else if (method == "radio.setSquelch") {
                float level = params.value("level", -70.0f);
                std::string radioName = params.value("radioName", gui::waterfall.selectedVFO.empty() ? std::string("Radio") : gui::waterfall.selectedVFO);
                if (!core::modComManager.callInterface(radioName, RADIO_IFACE_CMD_SET_SQUELCH_LEVEL, &level, NULL)) {
                    throw std::runtime_error("Radio interface not available: " + radioName);
                }
                reply = { { "id", reqId }, { "ok", true }, { "result", buildStatePayload() } };
            }
            else if (method == "fft.setRange") {
                float minDb = params.value("min", -120.0f);
                float maxDb = params.value("max", 0.0f);
                gui::waterfall.setFFTMin(minDb);
                gui::waterfall.setFFTMax(maxDb);
                gui::waterfall.setWaterfallMin(minDb);
                gui::waterfall.setWaterfallMax(maxDb);
                reply = { { "id", reqId }, { "ok", true }, { "result", buildStatePayload() } };
            }
            else if (method == "decoders.list") {
                reply = { { "id", reqId }, { "ok", true }, { "result", { { "decoders", buildDecodersPayload() } } } };
            }
            else if (method == "decoders.setEnabled") {
                std::string instName = params.value("instance", "");
                bool targetEnabled = params.value("enabled", true);
                if (instName.empty()) {
                    throw std::runtime_error("Missing 'instance'");
                }
                int rc = targetEnabled
                    ? core::moduleManager.enableInstance(instName)
                    : core::moduleManager.disableInstance(instName);
                if (rc != 0) {
                    throw std::runtime_error("Decoder instance not found: " + instName);
                }
                reply = { { "id", reqId }, { "ok", true }, { "result", buildStatePayload() } };
            }
            else {
                reply = { { "id", reqId }, { "ok", false }, { "error", "Unknown method: " + method } };
            }
        }
        catch (const std::exception& e) {
            reply = { { "id", reqId }, { "ok", false }, { "error", e.what() } };
        }

        ws.sendText(clientId, reply.dump());
    }

    std::string name;
    bool enabled = true;
    char hostname[1024] = "127.0.0.1";
    int port = 5259;
    bool autoStart = true;
    int fftRate = 30;
    int fftBins = 2048;

    studio_ws::WsServer ws;
    std::atomic<bool> streamStop{ true };
    std::thread streamThread;
    std::chrono::steady_clock::time_point startTime;
};

MOD_EXPORT void _INIT_() {
    config.setPath(core::args["root"].s() + "/studio_bridge_config.json");
    config.load(json::object());
    config.enableAutoSave();
}

MOD_EXPORT ModuleManager::Instance* _CREATE_INSTANCE_(std::string name) {
    return new StudioBridgeModule(name);
}

MOD_EXPORT void _DELETE_INSTANCE_(void* instance) {
    delete static_cast<StudioBridgeModule*>(instance);
}

MOD_EXPORT void _END_() {
    config.disableAutoSave();
    config.save();
}
