#pragma once
#include <atomic>
#include <cstdint>
#include <functional>
#include <map>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

namespace studio_ws {

    class WsServer {
    public:
        using MessageHandler = std::function<void(uint64_t clientId, const std::string& payload)>;

        WsServer();
        ~WsServer();

        bool start(const std::string& host, int port, MessageHandler onMessage);
        void stop();

        bool isRunning() const;
        int clientCount() const;
        int boundPort() const;
        std::string boundHost() const;

        bool sendText(uint64_t clientId, const std::string& text);
        void broadcastText(const std::string& text);
        void broadcastBinary(const uint8_t* data, size_t len);

    private:
        struct ClientConn;

        void acceptLoop();
        void clientLoop(std::shared_ptr<ClientConn> client);
        void removeClient(uint64_t clientId);

        bool sendFrame(const std::shared_ptr<ClientConn>& client, uint8_t opcode, const uint8_t* data, size_t len);
        static bool recvExact(intptr_t sock, uint8_t* buf, size_t len, const std::atomic<bool>& stopFlag);
        static bool sendAll(intptr_t sock, const uint8_t* data, size_t len);

        std::atomic<bool> running{ false };
        std::atomic<uint64_t> nextClientId{ 1 };

        intptr_t listenSock = -1;
        std::string hostStr;
        int portNum = 0;

        MessageHandler messageHandler;
        std::thread acceptThread;

        mutable std::mutex clientsMtx;
        std::map<uint64_t, std::shared_ptr<ClientConn>> clients;
        std::vector<std::thread> clientThreads;
    };

} // namespace studio_ws
