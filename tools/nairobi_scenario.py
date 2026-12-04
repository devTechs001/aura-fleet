"""Artistic driving-study setup over unchanged source geometry, not legal navigation."""
import heapq
import math


def setup(world):
    lanes = world["lanes"]
    # Stable source identity, not an array index that could silently move on reimport.
    starts = [l for l in lanes if l["source"]["wayId"] == 4741911
              and l["source"]["nodeIds"][0] == 280120799
              and l["source"]["direction"] == 1]
    if len(starts) != 1:
        raise ValueError("Nairobi start source segment changed; review scenario")
    start = starts[0]["id"]
    lengths = [sum(math.dist(a, b) for a, b in zip(l["points"], l["points"][1:])) for l in lanes]
    if lengths[start] < 60:
        raise ValueError("Nairobi start has insufficient clearance")
    world["spawn"] = {"lane": start, "s": 40.0}
    # Dijkstra only follows the compiler's exact shared-node directed edges.
    best = {start: (0.0, [start])}
    queue = [(0.0, start)]
    while queue:
        cost, lane = heapq.heappop(queue)
        if cost != best[lane][0]:
            continue
        for nxt in lanes[lane]["next"]:
            candidate = cost + lengths[lane]
            if nxt not in best or candidate < best[nxt][0]:
                best[nxt] = (candidate, best[lane][1] + [nxt])
                heapq.heappush(queue, (candidate, nxt))
    routes = []
    for name in ["City Hall Way", "Harambee Avenue", "Moi Avenue"]:
        targets = [l["id"] for l in lanes if l["source"]["tags"].get("name") == name and l["id"] in best]
        if not targets:
            raise ValueError(f"No source-connected candidate to {name}")
        target = min(targets, key=lambda n: (best[n][0], n))
        routes.append({"name": f"Kenyatta Avenue → {name}", "lanes": best[target][1],
                       "lengthM": round(best[target][0] + lengths[target] - 40, 1)})
    world["scenario"] = {
        "title": "Nairobi CBD · driving study",
        "start": "Kenyatta Avenue · authored road start, not a depot or factory",
        "spawn": world["spawn"], "routes": routes,
        "notice": "Historical source roads; candidate turns unreviewed, not legal navigation. Textures are artistic. Factory site not selected.",
        "expansion": "Future corridor studies: Nairobi–Mombasa and Nairobi–Nakuru. Gaps retained; not drivable connections."
    }
