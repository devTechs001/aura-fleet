#pragma once
// ECS-lite: sparse-set component storage with generational entity handles.
// Scoped for Phase 1 (dozens of vehicles/props, single-threaded systems) -
// the API is deliberately tiny: create/destroy, add/get/has, each<T>().
//
//   * Entity handles are (generation << 32 | index); stale handles fail
//     alive() checks, so recycled slots can never alias old references.
//   * Destroying an entity removes its components from every pool.
//   * each<T>() iterates the dense array - do NOT create/destroy entities
//     or add/remove components of type T while iterating.
#include <cassert>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <typeindex>
#include <unordered_map>
#include <vector>

namespace aura::rt {

using Entity = std::uint64_t;
inline constexpr Entity kInvalidEntity = 0;

namespace detail {

inline constexpr std::uint64_t kIndexMask = 0xFFFFFFFFull;

inline std::uint32_t idxOf(Entity e) { return static_cast<std::uint32_t>(e & kIndexMask); }
inline std::uint32_t genOf(Entity e) { return static_cast<std::uint32_t>(e >> 32); }
inline Entity makeHandle(std::uint32_t idx, std::uint32_t gen) {
    return (static_cast<Entity>(gen) << 32) | idx;
}

struct EntityMeta {
    std::uint32_t generation{0};
    bool alive{false};
};

class IPool {
public:
    virtual ~IPool() = default;
    virtual void removeIfPresent(std::uint32_t idx) = 0;
    virtual std::size_t size() const = 0;
};

template <typename C>
class Pool final : public IPool {
public:
    static constexpr std::uint32_t kInvalid = 0xFFFFFFFFu;

    // sparse[idx] -> dense position; dense arrays are packed (swap-pop erase).
    std::vector<std::uint32_t> sparse;
    std::vector<Entity> denseEntities;    // full handles (generation included)
    std::vector<C> denseComponents;

    bool contains(std::uint32_t idx) const {
        return idx < sparse.size() && sparse[idx] != kInvalid;
    }

    C* find(std::uint32_t idx) {
        if (!contains(idx)) return nullptr;
        return &denseComponents[sparse[idx]];
    }

    const C* find(std::uint32_t idx) const {
        if (!contains(idx)) return nullptr;
        return &denseComponents[sparse[idx]];
    }

    C& put(std::uint32_t idx, Entity handle, C comp) {
        if (contains(idx)) {
            C& slot = denseComponents[sparse[idx]];
            slot = std::move(comp);
            return slot;
        }
        if (idx >= sparse.size()) sparse.resize(static_cast<std::size_t>(idx) + 1, kInvalid);
        sparse[idx] = static_cast<std::uint32_t>(denseComponents.size());
        denseEntities.push_back(handle);
        denseComponents.push_back(std::move(comp));
        return denseComponents.back();
    }

    void removeIfPresent(std::uint32_t idx) override {
        if (!contains(idx)) return;
        const std::uint32_t denseIdx = sparse[idx];
        const std::uint32_t lastIdx = static_cast<std::uint32_t>(denseComponents.size() - 1);
        if (denseIdx != lastIdx) {
            denseComponents[denseIdx] = std::move(denseComponents[lastIdx]);
            denseEntities[denseIdx] = denseEntities[lastIdx];
            sparse[idxOf(denseEntities[denseIdx])] = denseIdx;
        }
        denseComponents.pop_back();
        denseEntities.pop_back();
        sparse[idx] = kInvalid;
    }

    std::size_t size() const override { return denseComponents.size(); }
};

} // namespace detail

class Registry {
public:
    Entity create() {
        std::uint32_t idx;
        if (!freeList_.empty()) {
            idx = freeList_.back();
            freeList_.pop_back();
        } else {
            idx = static_cast<std::uint32_t>(meta_.size());
            meta_.push_back(detail::EntityMeta{});
        }
        meta_[idx].generation++;
        meta_[idx].alive = true;
        return detail::makeHandle(idx, meta_[idx].generation);
    }

    void destroy(Entity e) {
        const std::uint32_t idx = detail::idxOf(e);
        if (!alive(e)) return;
        meta_[idx].alive = false;
        freeList_.push_back(idx);
        for (auto& [type, pool] : pools_) pool->removeIfPresent(idx);
    }

    bool alive(Entity e) const {
        const std::uint32_t idx = detail::idxOf(e);
        return idx < meta_.size() && meta_[idx].alive &&
               meta_[idx].generation == detail::genOf(e);
    }

    std::size_t aliveCount() const {
        std::size_t n = 0;
        for (const auto& m : meta_) n += m.alive ? 1 : 0;
        return n;
    }

    template <typename C, typename... Args>
    C& add(Entity e, Args&&... args) {
        assert(alive(e));
        return pool<C>().put(detail::idxOf(e), e, C(std::forward<Args>(args)...));
    }

    template <typename C>
    C& get(Entity e) {
        C* c = tryGet<C>(e);
        assert(c && "get<T> on entity without component T");
        return *c;
    }

    template <typename C>
    C* tryGet(Entity e) {
        detail::Pool<C>* p = findPool<C>();
        return p ? p->find(detail::idxOf(e)) : nullptr;
    }

    template <typename C>
    const C* tryGet(Entity e) const {
        const detail::Pool<C>* p = findPool<C>();
        return p ? p->find(detail::idxOf(e)) : nullptr;
    }

    template <typename C>
    bool has(Entity e) const {
        return tryGet<C>(e) != nullptr;
    }

    template <typename C>
    std::size_t count() const {
        const detail::Pool<C>* p = findPool<C>();
        return p ? p->size() : 0;
    }

    // Iterate entities that own component C: f(Entity, C&).
    template <typename C, typename Fn>
    void each(Fn&& f) {
        detail::Pool<C>* p = findPool<C>();
        if (!p) return;
        const std::size_t n = p->denseEntities.size();
        for (std::size_t i = 0; i < n; ++i) f(p->denseEntities[i], p->denseComponents[i]);
    }

    template <typename C, typename Fn>
    void each(Fn&& f) const {
        const detail::Pool<C>* p = findPool<C>();
        if (!p) return;
        const std::size_t n = p->denseEntities.size();
        for (std::size_t i = 0; i < n; ++i)
            f(p->denseEntities[i], static_cast<const C&>(p->denseComponents[i]));
    }

private:
    template <typename C>
    detail::Pool<C>& pool() {
        auto& ptr = pools_[typeid(C)];
        if (!ptr) ptr = std::make_unique<detail::Pool<C>>();
        return *static_cast<detail::Pool<C>*>(ptr.get());
    }

    template <typename C>
    detail::Pool<C>* findPool() {
        const auto it = pools_.find(typeid(C));
        return it == pools_.end()
                   ? nullptr
                   : static_cast<detail::Pool<C>*>(it->second.get());
    }

    template <typename C>
    const detail::Pool<C>* findPool() const {
        const auto it = pools_.find(typeid(C));
        return it == pools_.end()
                   ? nullptr
                   : static_cast<const detail::Pool<C>*>(it->second.get());
    }

    std::vector<detail::EntityMeta> meta_;
    std::vector<std::uint32_t> freeList_;
    std::unordered_map<std::type_index, std::unique_ptr<detail::IPool>> pools_;
};

} // namespace aura::rt
