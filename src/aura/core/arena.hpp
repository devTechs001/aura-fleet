#pragma once
// Linear bump allocator for per-frame and per-scenario scratch data.
// Allocation is O(1), free is "reset everything" - the classic frame-arena
// pattern. Individual frees are deliberately not supported: use dedicated
// pools if object lifetimes are interleaved.
#include <cstddef>
#include <cstdlib>
#include <new>
#include <utility>

namespace aura::core {

class Arena {
public:
    explicit Arena(std::size_t bytes)
        : size_(bytes) {
        // Over-allocate and align the base to 64 bytes so every aligned
        // request is honored in absolute terms, not just relative to the
        // (malloc-arbitrary) block start.
        raw_ = std::malloc(bytes + 64);
        if (!raw_) throw std::bad_alloc();
        const auto addr = reinterpret_cast<std::uintptr_t>(raw_);
        base_ = reinterpret_cast<std::byte*>((addr + 63) & ~std::uintptr_t{63});
    }
    ~Arena() { std::free(raw_); }

    Arena(const Arena&) = delete;
    Arena& operator=(const Arena&) = delete;

    void* allocate(std::size_t n, std::size_t align = 16) {
        const std::size_t p = (used_ + (align - 1)) & ~(align - 1);
        if (p + n > size_) return nullptr;
        used_ = p + n;
        return base_ + p;
    }

    template <typename T, typename... Args>
    T* create(Args&&... args) {
        void* m = allocate(sizeof(T), alignof(T));
        return m ? new (m) T(std::forward<Args>(args)...) : nullptr;
    }

    std::size_t used() const { return used_; }
    std::size_t capacity() const { return size_; }
    void reset() { used_ = 0; }

private:
    void* raw_{nullptr};
    std::byte* base_{nullptr};
    std::size_t size_{0};
    std::size_t used_{0};
};

} // namespace aura::core
