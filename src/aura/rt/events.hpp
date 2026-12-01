#pragma once
// Deferred typed event bus: systems publish during a step; consumers dispatch
// (typically at frame end) to keep simulation steps free of re-entrancy.
// Handlers must not assume ordering between event types.
#include <cstddef>
#include <functional>
#include <memory>
#include <typeindex>
#include <unordered_map>
#include <utility>
#include <vector>

namespace aura::rt {

class EventBus {
public:
    template <typename E>
    void publish(E evt) {
        queue<E>().push_back(std::move(evt));
    }

    template <typename E>
    void subscribe(std::function<void(const E&)> handler) {
        handlers<E>().push_back(std::move(handler));
    }

    // Delivers every event currently queued for E. Events published by
    // handlers stay queued for the NEXT dispatch (no re-entrancy).
    template <typename E>
    void dispatch() {
        auto& q = queue<E>();
        const std::size_t n = q.size();
        if (n == 0) return;
        auto& hs = handlers<E>();
        for (std::size_t i = 0; i < n; ++i) {
            for (const auto& h : hs) h(q[i]);
        }
        if (q.size() == n) {
            q.clear();
        } else {
            q.erase(q.begin(), q.begin() + static_cast<std::ptrdiff_t>(n));
        }
    }

    template <typename E>
    std::size_t queued() const {
        const auto it = queues_.find(typeid(E));
        if (it == queues_.end()) return 0;
        const auto* q = static_cast<const std::vector<E>*>(it->second.get());
        return q->size();
    }

    void clearQueues() { queues_.clear(); }

private:
    template <typename E>
    std::vector<E>& queue() {
        auto ptr = std::static_pointer_cast<std::vector<E>>(queues_[typeid(E)]);
        if (!ptr) {
            ptr = std::make_shared<std::vector<E>>();
            queues_[typeid(E)] = ptr;
        }
        return *ptr;
    }

    template <typename E>
    std::vector<std::function<void(const E&)>>& handlers() {
        auto ptr = std::static_pointer_cast<std::vector<std::function<void(const E&)>>>(
            handlers_[typeid(E)]);
        if (!ptr) {
            ptr = std::make_shared<std::vector<std::function<void(const E&)>>>();
            handlers_[typeid(E)] = ptr;
        }
        return *ptr;
    }

    std::unordered_map<std::type_index, std::shared_ptr<void>> queues_;
    std::unordered_map<std::type_index, std::shared_ptr<void>> handlers_;
};

} // namespace aura::rt
