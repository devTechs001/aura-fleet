#pragma once
// Lightweight leveled logging. Runtime diagnostics only - the deterministic
// simulation layer must never branch on log state, so logging is fire-and-
// forget to stderr and can be compiled out later without touching call sites.
namespace aura::core {

enum class LogLevel { Trace, Debug, Info, Warn, Error };

void setLogLevel(LogLevel level);
LogLevel logLevel();

#if defined(__GNUC__) || defined(__clang__)
void logMessage(LogLevel level, const char* fmt, ...) __attribute__((format(printf, 2, 3)));
#else
void logMessage(LogLevel level, const char* fmt, ...);
#endif

} // namespace aura::core

#define LOG_TRACE(...) ::aura::core::logMessage(::aura::core::LogLevel::Trace, __VA_ARGS__)
#define LOG_DEBUG(...) ::aura::core::logMessage(::aura::core::LogLevel::Debug, __VA_ARGS__)
#define LOG_INFO(...)  ::aura::core::logMessage(::aura::core::LogLevel::Info, __VA_ARGS__)
#define LOG_WARN(...)  ::aura::core::logMessage(::aura::core::LogLevel::Warn, __VA_ARGS__)
#define LOG_ERROR(...) ::aura::core::logMessage(::aura::core::LogLevel::Error, __VA_ARGS__)
