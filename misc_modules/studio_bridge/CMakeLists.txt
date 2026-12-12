cmake_minimum_required(VERSION 3.13)
project(studio_bridge)

file(GLOB SRC "src/*.cpp")

include(${SDRPP_MODULE_CMAKE})

find_package(Threads REQUIRED)
target_link_libraries(studio_bridge PRIVATE Threads::Threads)

target_include_directories(studio_bridge PRIVATE "src/")
target_include_directories(studio_bridge PRIVATE "../recorder/src")
target_include_directories(studio_bridge PRIVATE "../../decoder_modules/radio/src")

if (WIN32)
    target_compile_definitions(studio_bridge PRIVATE NOMINMAX WIN32_LEAN_AND_MEAN)
    target_link_libraries(studio_bridge PRIVATE ws2_32)
endif ()
