#include "aura/core/log.hpp"

#include <cstdarg>
#include <cstdio>

namespace aura::core {

namespace {
LogLevel g_level = LogLevel::Info;

const char* levelTag(LogLevel level) {
    switch (level) {
        case LogLevel::Trace: return "TRACE";
        case LogLevel::Debug: return "DEBUG";
        case LogLevel::Info:  return "INFO ";
        case LogLevel::Warn:  return "WARN ";
        case LogLevel::Error: return "ERROR";
    }
    return "?";
}
} // namespace

void setLogLevel(LogLevel level) { g_level = level; }
LogLevel logLevel() { return g_level; }

void logMessage(LogLevel level, const char* fmt, ...) {
    if (level < g_level) return;
    std::va_list args;
    va_start(args, fmt);
    std::fprintf(stderr, "[aura %s] ", levelTag(level));
    std::vfprintf(stderr, fmt, args);
    std::fputc('\n', stderr);
    va_end(args);
}

} // namespace aura::core
