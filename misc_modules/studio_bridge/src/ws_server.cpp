#include "ws_server.h"
#include <utils/flog.h>
#include <algorithm>
#include <array>
#include <cctype>
#include <cstring>
#include <sstream>

#ifdef _WIN32
#ifndef NOMINMAX
#define NOMINMAX
#endif
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <WinSock2.h>
#include <WS2tcpip.h>
#pragma comment(lib, "ws2_32.lib")
#define CLOSESOCKET(s) closesocket((SOCKET)(s))
#define INVALID_SOCK ((intptr_t)INVALID_SOCKET)
#define SOCK_NATIVE(s) ((SOCKET)(s))
#define SEND_FLAGS 0
#else
#include <arpa/inet.h>
#include <errno.h>
#include <netdb.h>
#include <netinet/in.h>
#include <netinet/tcp.h>
#include <poll.h>
#include <sys/socket.h>
#include <unistd.h>
#define CLOSESOCKET(s) ::close((int)(s))
#define INVALID_SOCK (-1)
#define SOCK_NATIVE(s) ((int)(s))
#ifdef MSG_NOSIGNAL
#define SEND_FLAGS MSG_NOSIGNAL
#else
#define SEND_FLAGS 0
#endif
#endif

namespace studio_ws {

    namespace {
        inline uint32_t rol32(uint32_t v, int bits) {
            return (v << bits) | (v >> (32 - bits));
        }

        std::array<uint8_t, 20> sha1(const std::string& input) {
            std::vector<uint8_t> msg(input.begin(), input.end());
            uint64_t bitLen = static_cast<uint64_t>(msg.size()) * 8ULL;
            msg.push_back(0x80);
            while ((msg.size() % 64) != 56) {
                msg.push_back(0x00);
            }
            for (int i = 7; i >= 0; --i) {
                msg.push_back(static_cast<uint8_t>((bitLen >> (i * 8)) & 0xFF));
            }

            uint32_t h0 = 0x67452301;
            uint32_t h1 = 0xEFCDAB89;
            uint32_t h2 = 0x98BADCFE;
            uint32_t h3 = 0x10325476;
            uint32_t h4 = 0xC3D2E1F0;

            for (size_t offset = 0; offset < msg.size(); offset += 64) {
                uint32_t w[80];
                for (int i = 0; i < 16; ++i) {
                    size_t idx = offset + i * 4;
                    w[i] = (static_cast<uint32_t>(msg[idx]) << 24) |
                           (static_cast<uint32_t>(msg[idx + 1]) << 16) |
                           (static_cast<uint32_t>(msg[idx + 2]) << 8) |
                           static_cast<uint32_t>(msg[idx + 3]);
                }
                for (int i = 16; i < 80; ++i) {
                    w[i] = rol32(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
                }

                uint32_t a = h0, b = h1, c = h2, d = h3, e = h4;
                for (int i = 0; i < 80; ++i) {
                    uint32_t f = 0, k = 0;
                    if (i < 20) {
                        f = (b & c) | ((~b) & d);
                        k = 0x5A827999;
                    }
                    else if (i < 40) {
                        f = b ^ c ^ d;
                        k = 0x6ED9EBA1;
                    }
                    else if (i < 60) {
                        f = (b & c) | (b & d) | (c & d);
                        k = 0x8F1BBCDC;
                    }
                    else {
                        f = b ^ c ^ d;
                        k = 0xCA62C1D6;
                    }
                    uint32_t temp = rol32(a, 5) + f + e + k + w[i];
                    e = d;
                    d = c;
                    c = rol32(b, 30);
                    b = a;
                    a = temp;
                }
                h0 += a;
                h1 += b;
                h2 += c;
                h3 += d;
                h4 += e;
            }

            std::array<uint8_t, 20> digest{};
            uint32_t hs[5] = { h0, h1, h2, h3, h4 };
            for (int i = 0; i < 5; ++i) {
                digest[i * 4 + 0] = static_cast<uint8_t>((hs[i] >> 24) & 0xFF);
                digest[i * 4 + 1] = static_cast<uint8_t>((hs[i] >> 16) & 0xFF);
                digest[i * 4 + 2] = static_cast<uint8_t>((hs[i] >> 8) & 0xFF);
                digest[i * 4 + 3] = static_cast<uint8_t>(hs[i] & 0xFF);
            }
            return digest;
        }

        std::string base64Encode(const uint8_t* data, size_t len) {
            static const char kTable[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
            std::string out;
            out.reserve(((len + 2) / 3) * 4);
            for (size_t i = 0; i < len; i += 3) {
                uint32_t b = static_cast<uint32_t>(data[i]) << 16;
                if (i + 1 < len) b |= static_cast<uint32_t>(data[i + 1]) << 8;
                if (i + 2 < len) b |= static_cast<uint32_t>(data[i + 2]);
                out.push_back(kTable[(b >> 18) & 0x3F]);
                out.push_back(kTable[(b >> 12) & 0x3F]);
                out.push_back((i + 1 < len) ? kTable[(b >> 6) & 0x3F] : '=');
                out.push_back((i + 2 < len) ? kTable[b & 0x3F] : '=');
            }
            return out;
        }

        std::string trim(const std::string& s) {
            size_t start = 0;
            while (start < s.size() && (s[start] == ' ' || s[start] == '\t' || s[start] == '\r' || s[start] == '\n')) {
                start++;
            }
            size_t end = s.size();
            while (end > start && (s[end - 1] == ' ' || s[end - 1] == '\t' || s[end - 1] == '\r' || s[end - 1] == '\n')) {
                end--;
            }
            return s.substr(start, end - start);
        }

        std::string toLower(std::string s) {
            std::transform(s.begin(), s.end(), s.begin(), [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
            return s;
        }
    } // namespace

    struct WsServer::ClientConn {
        uint64_t id = 0;
        intptr_t sock = INVALID_SOCK;
        std::mutex writeMtx;
        std::atomic<bool> alive{ true };
    };

    WsServer::WsServer() {
#ifdef _WIN32
        WSADATA wsa;
        WSAStartup(MAKEWORD(2, 2), &wsa);
#endif
    }

    WsServer::~WsServer() {
        stop();
#ifdef _WIN32
        WSACleanup();
#endif
    }

    bool WsServer::start(const std::string& host, int port, MessageHandler onMessage) {
        if (running.load()) {
            stop();
        }

        messageHandler = std::move(onMessage);
        hostStr = host.empty() ? "127.0.0.1" : host;
        portNum = port;

        struct addrinfo hints{};
        hints.ai_family = AF_INET;
        hints.ai_socktype = SOCK_STREAM;
        hints.ai_protocol = IPPROTO_TCP;
        hints.ai_flags = AI_PASSIVE;

        struct addrinfo* res = nullptr;
        std::string portStr = std::to_string(portNum);
        int rc = getaddrinfo(hostStr.c_str(), portStr.c_str(), &hints, &res);
        if (rc != 0 || !res) {
            flog::error("studio_bridge: getaddrinfo failed for {0}:{1}", hostStr, portNum);
            return false;
        }

        intptr_t sock = static_cast<intptr_t>(::socket(res->ai_family, res->ai_socktype, res->ai_protocol));
        if (sock == INVALID_SOCK) {
            freeaddrinfo(res);
            flog::error("studio_bridge: failed to create listen socket");
            return false;
        }

        int opt = 1;
        setsockopt(SOCK_NATIVE(sock), SOL_SOCKET, SO_REUSEADDR, reinterpret_cast<const char*>(&opt), sizeof(opt));

        if (::bind(SOCK_NATIVE(sock), res->ai_addr, static_cast<socklen_t>(res->ai_addrlen)) != 0) {
            CLOSESOCKET(sock);
            freeaddrinfo(res);
            flog::error("studio_bridge: bind failed on {0}:{1}", hostStr, portNum);
            return false;
        }
        freeaddrinfo(res);

        if (::listen(SOCK_NATIVE(sock), 16) != 0) {
            CLOSESOCKET(sock);
            flog::error("studio_bridge: listen failed on {0}:{1}", hostStr, portNum);
            return false;
        }

        listenSock = sock;
        running.store(true);
        acceptThread = std::thread(&WsServer::acceptLoop, this);
        flog::info("studio_bridge: WebSocket/HTTP server listening on {0}:{1}", hostStr, portNum);
        return true;
    }

    void WsServer::stop() {
        bool wasRunning = running.exchange(false);
        if (listenSock != INVALID_SOCK) {
            CLOSESOCKET(listenSock);
            listenSock = INVALID_SOCK;
        }

        if (acceptThread.joinable()) {
            acceptThread.join();
        }

        std::vector<std::shared_ptr<ClientConn>> snapshot;
        {
            std::lock_guard<std::mutex> lck(clientsMtx);
            for (auto& [id, conn] : clients) {
                conn->alive.store(false);
                snapshot.push_back(conn);
            }
            clients.clear();
        }

        for (auto& conn : snapshot) {
            if (conn->sock != INVALID_SOCK) {
                CLOSESOCKET(conn->sock);
                conn->sock = INVALID_SOCK;
            }
        }

        for (auto& th : clientThreads) {
            if (th.joinable()) {
                th.join();
            }
        }
        clientThreads.clear();

        if (wasRunning) {
            flog::info("studio_bridge: WebSocket server stopped");
        }
    }

    bool WsServer::isRunning() const {
        return running.load();
    }

    int WsServer::clientCount() const {
        std::lock_guard<std::mutex> lck(clientsMtx);
        return static_cast<int>(clients.size());
    }

    int WsServer::boundPort() const {
        return portNum;
    }

    std::string WsServer::boundHost() const {
        return hostStr;
    }

    void WsServer::acceptLoop() {
        while (running.load()) {
#ifndef _WIN32
            struct pollfd pfd{};
            pfd.fd = static_cast<int>(listenSock);
            pfd.events = POLLIN;
            int pr = ::poll(&pfd, 1, 200);
            if (pr <= 0) {
                continue;
            }
#endif
            struct sockaddr_in addr{};
            socklen_t addrLen = sizeof(addr);
            intptr_t clientSock = static_cast<intptr_t>(::accept(SOCK_NATIVE(listenSock), reinterpret_cast<struct sockaddr*>(&addr), &addrLen));
            if (clientSock == INVALID_SOCK) {
                if (!running.load()) break;
                continue;
            }

            int flag = 1;
            setsockopt(SOCK_NATIVE(clientSock), IPPROTO_TCP, TCP_NODELAY, reinterpret_cast<const char*>(&flag), sizeof(flag));
#ifdef SO_NOSIGPIPE
            setsockopt(SOCK_NATIVE(clientSock), SOL_SOCKET, SO_NOSIGPIPE, reinterpret_cast<const char*>(&flag), sizeof(flag));
#endif

            auto conn = std::make_shared<ClientConn>();
            conn->id = nextClientId.fetch_add(1);
            conn->sock = clientSock;

            std::lock_guard<std::mutex> lck(clientsMtx);
            clientThreads.emplace_back(&WsServer::clientLoop, this, conn);
        }
    }

    void WsServer::clientLoop(std::shared_ptr<ClientConn> client) {
        std::string reqBuf;
        reqBuf.reserve(2048);
        char tmp[1024];

        while (running.load() && client->alive.load()) {
#ifndef _WIN32
            struct pollfd pfd{};
            pfd.fd = static_cast<int>(client->sock);
            pfd.events = POLLIN;
            int pr = ::poll(&pfd, 1, 200);
            if (pr == 0) continue;
            if (pr < 0) {
                CLOSESOCKET(client->sock);
                client->sock = INVALID_SOCK;
                return;
            }
#endif
            int n = ::recv(SOCK_NATIVE(client->sock), tmp, sizeof(tmp), 0);
            if (n <= 0) {
                CLOSESOCKET(client->sock);
                client->sock = INVALID_SOCK;
                return;
            }
            reqBuf.append(tmp, static_cast<size_t>(n));
            if (reqBuf.find("\r\n\r\n") != std::string::npos) {
                break;
            }
            if (reqBuf.size() > 16384) {
                CLOSESOCKET(client->sock);
                client->sock = INVALID_SOCK;
                return;
            }
        }

        if (!running.load()) {
            if (client->sock != INVALID_SOCK) CLOSESOCKET(client->sock);
            return;
        }

        // Parse HTTP request line + headers
        std::istringstream iss(reqBuf);
        std::string requestLine;
        std::getline(iss, requestLine);
        std::string method, path;
        {
            std::istringstream rls(requestLine);
            rls >> method >> path;
        }

        std::string wsKey;
        std::string upgradeHdr;
        std::string line;
        while (std::getline(iss, line)) {
            size_t colon = line.find(':');
            if (colon == std::string::npos) continue;
            std::string key = toLower(trim(line.substr(0, colon)));
            std::string val = trim(line.substr(colon + 1));
            if (key == "sec-websocket-key") wsKey = val;
            if (key == "upgrade") upgradeHdr = toLower(val);
        }

        // Plain HTTP health endpoint
        if (upgradeHdr != "websocket" || wsKey.empty()) {
            std::ostringstream body;
            body << "{\"ok\":true,\"service\":\"sdrstudio-bridge\",\"clients\":" << clientCount() << "}";
            std::string bodyStr = body.str();
            std::ostringstream resp;
            resp << "HTTP/1.1 200 OK\r\n"
                 << "Content-Type: application/json\r\n"
                 << "Access-Control-Allow-Origin: *\r\n"
                 << "Connection: close\r\n"
                 << "Content-Length: " << bodyStr.size() << "\r\n\r\n"
                 << bodyStr;
            std::string respStr = resp.str();
            sendAll(client->sock, reinterpret_cast<const uint8_t*>(respStr.data()), respStr.size());
            CLOSESOCKET(client->sock);
            client->sock = INVALID_SOCK;
            return;
        }

        // WebSocket handshake
        static const char* kWsMagic = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
        auto digest = sha1(wsKey + kWsMagic);
        std::string acceptKey = base64Encode(digest.data(), digest.size());

        std::ostringstream hs;
        hs << "HTTP/1.1 101 Switching Protocols\r\n"
           << "Upgrade: websocket\r\n"
           << "Connection: Upgrade\r\n"
           << "Sec-WebSocket-Accept: " << acceptKey << "\r\n\r\n";
        std::string hsStr = hs.str();
        if (!sendAll(client->sock, reinterpret_cast<const uint8_t*>(hsStr.data()), hsStr.size())) {
            CLOSESOCKET(client->sock);
            client->sock = INVALID_SOCK;
            return;
        }

        {
            std::lock_guard<std::mutex> lck(clientsMtx);
            clients[client->id] = client;
        }

        // Frame reader loop
        std::string fragmented;
        uint8_t fragmentedOpcode = 0;

        while (running.load() && client->alive.load()) {
            uint8_t hdr[2];
            if (!recvExact(client->sock, hdr, 2, running)) {
                break;
            }
            bool fin = (hdr[0] & 0x80) != 0;
            uint8_t opcode = hdr[0] & 0x0F;
            bool masked = (hdr[1] & 0x80) != 0;
            uint64_t payloadLen = hdr[1] & 0x7F;

            if (payloadLen == 126) {
                uint8_t ext[2];
                if (!recvExact(client->sock, ext, 2, running)) break;
                payloadLen = (static_cast<uint64_t>(ext[0]) << 8) | ext[1];
            }
            else if (payloadLen == 127) {
                uint8_t ext[8];
                if (!recvExact(client->sock, ext, 8, running)) break;
                payloadLen = 0;
                for (int i = 0; i < 8; ++i) {
                    payloadLen = (payloadLen << 8) | ext[i];
                }
            }

            if (payloadLen > 4 * 1024 * 1024) {
                break;
            }

            uint8_t maskKey[4] = { 0, 0, 0, 0 };
            if (masked) {
                if (!recvExact(client->sock, maskKey, 4, running)) break;
            }

            std::string payload(static_cast<size_t>(payloadLen), '\0');
            if (payloadLen > 0) {
                if (!recvExact(client->sock, reinterpret_cast<uint8_t*>(&payload[0]), static_cast<size_t>(payloadLen), running)) {
                    break;
                }
                if (masked) {
                    for (size_t i = 0; i < payload.size(); ++i) {
                        payload[i] = static_cast<char>(static_cast<uint8_t>(payload[i]) ^ maskKey[i % 4]);
                    }
                }
            }

            if (opcode == 0x8) { // Close
                sendFrame(client, 0x8, nullptr, 0);
                break;
            }
            else if (opcode == 0x9) { // Ping -> Pong
                sendFrame(client, 0xA, reinterpret_cast<const uint8_t*>(payload.data()), payload.size());
                continue;
            }
            else if (opcode == 0xA) { // Pong
                continue;
            }

            if (opcode != 0x0) {
                fragmentedOpcode = opcode;
                fragmented = std::move(payload);
            }
            else {
                fragmented.append(payload);
            }

            if (fin && fragmentedOpcode == 0x1 && messageHandler) {
                messageHandler(client->id, fragmented);
                fragmented.clear();
                fragmentedOpcode = 0;
            }
        }

        removeClient(client->id);
    }

    void WsServer::removeClient(uint64_t clientId) {
        std::shared_ptr<ClientConn> removed;
        {
            std::lock_guard<std::mutex> lck(clientsMtx);
            auto it = clients.find(clientId);
            if (it != clients.end()) {
                removed = it->second;
                clients.erase(it);
            }
        }
        if (removed) {
            removed->alive.store(false);
            if (removed->sock != INVALID_SOCK) {
                CLOSESOCKET(removed->sock);
                removed->sock = INVALID_SOCK;
            }
        }
    }

    bool WsServer::sendText(uint64_t clientId, const std::string& text) {
        std::shared_ptr<ClientConn> target;
        {
            std::lock_guard<std::mutex> lck(clientsMtx);
            auto it = clients.find(clientId);
            if (it == clients.end()) return false;
            target = it->second;
        }
        if (!sendFrame(target, 0x1, reinterpret_cast<const uint8_t*>(text.data()), text.size())) {
            removeClient(clientId);
            return false;
        }
        return true;
    }

    void WsServer::broadcastText(const std::string& text) {
        std::vector<std::shared_ptr<ClientConn>> list;
        {
            std::lock_guard<std::mutex> lck(clientsMtx);
            for (auto& [id, conn] : clients) list.push_back(conn);
        }
        for (auto& conn : list) {
            if (!sendFrame(conn, 0x1, reinterpret_cast<const uint8_t*>(text.data()), text.size())) {
                removeClient(conn->id);
            }
        }
    }

    void WsServer::broadcastBinary(const uint8_t* data, size_t len) {
        std::vector<std::shared_ptr<ClientConn>> list;
        {
            std::lock_guard<std::mutex> lck(clientsMtx);
            for (auto& [id, conn] : clients) list.push_back(conn);
        }
        for (auto& conn : list) {
            if (!sendFrame(conn, 0x2, data, len)) {
                removeClient(conn->id);
            }
        }
    }

    bool WsServer::sendFrame(const std::shared_ptr<ClientConn>& client, uint8_t opcode, const uint8_t* data, size_t len) {
        if (!client || !client->alive.load() || client->sock == INVALID_SOCK) return false;

        std::lock_guard<std::mutex> lck(client->writeMtx);
        if (!client->alive.load() || client->sock == INVALID_SOCK) return false;

        std::vector<uint8_t> header;
        header.reserve(10);
        header.push_back(static_cast<uint8_t>(0x80 | (opcode & 0x0F)));
        if (len <= 125) {
            header.push_back(static_cast<uint8_t>(len));
        }
        else if (len <= 65535) {
            header.push_back(126);
            header.push_back(static_cast<uint8_t>((len >> 8) & 0xFF));
            header.push_back(static_cast<uint8_t>(len & 0xFF));
        }
        else {
            header.push_back(127);
            for (int i = 7; i >= 0; --i) {
                header.push_back(static_cast<uint8_t>((static_cast<uint64_t>(len) >> (i * 8)) & 0xFF));
            }
        }

        if (!sendAll(client->sock, header.data(), header.size())) return false;
        if (len > 0 && data != nullptr) {
            if (!sendAll(client->sock, data, len)) return false;
        }
        return true;
    }

    bool WsServer::recvExact(intptr_t sock, uint8_t* buf, size_t len, const std::atomic<bool>& stopFlag) {
        size_t got = 0;
        while (got < len && stopFlag.load()) {
#ifndef _WIN32
            struct pollfd pfd{};
            pfd.fd = static_cast<int>(sock);
            pfd.events = POLLIN;
            int pr = ::poll(&pfd, 1, 200);
            if (pr == 0) continue;
            if (pr < 0) return false;
#endif
            int n = ::recv(SOCK_NATIVE(sock), reinterpret_cast<char*>(buf + got), static_cast<int>(len - got), 0);
            if (n <= 0) return false;
            got += static_cast<size_t>(n);
        }
        return got == len;
    }

    bool WsServer::sendAll(intptr_t sock, const uint8_t* data, size_t len) {
        size_t sent = 0;
        while (sent < len) {
            int n = ::send(SOCK_NATIVE(sock), reinterpret_cast<const char*>(data + sent), static_cast<int>(len - sent), SEND_FLAGS);
            if (n <= 0) return false;
            sent += static_cast<size_t>(n);
        }
        return true;
    }

} // namespace studio_ws
