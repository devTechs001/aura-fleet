#!/usr/bin/env python3
"""Plot scenario telemetry from `aura_sim_cli --csv run.csv` output.

Usage:
    python3 tools/plot_run.py brake.csv docs/assets/brake_run.png
"""
import csv
import sys

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__)
        return 1
    src, dst = sys.argv[1], sys.argv[2]

    cols: dict[str, list[float]] = {}
    with open(src, newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            for k, v in row.items():
                cols.setdefault(k, []).append(float(v))

    t = cols["t"]
    fig, axes = plt.subplots(2, 2, figsize=(12, 7))
    fig.suptitle("AuraFleet Phase-0 vehicle telemetry")

    ax = axes[0][0]
    ax.plot(t, [u * 3.6 for u in cols["u"]], lw=2, color="#1565c0", label="speed km/h")
    ax.set_ylabel("speed (km/h)")
    ax.grid(alpha=0.3)
    ax.legend(loc="best")

    ax2 = ax.twinx()
    ax2.plot(t, cols["rpm"], lw=1, color="#ef6c00", alpha=0.8)
    ax2.set_ylabel("engine rpm", color="#ef6c00")

    ax = axes[0][1]
    ax.plot(t, cols["kappaF"], lw=1.2, label="kappa front")
    ax.plot(t, cols["kappaR"], lw=1.2, label="kappa rear")
    ax.plot(t, cols["alphaF_deg"], lw=1.0, ls="--", label="alpha front (deg)")
    ax.set_xlabel("t (s)")
    ax.set_ylabel("slip")
    ax.grid(alpha=0.3)
    ax.legend(loc="best")

    ax = axes[1][0]
    ax.plot(t, cols["FxF"], lw=1.2, label="Fx front (N)")
    ax.plot(t, cols["FxR"], lw=1.2, label="Fx rear (N)")
    ax.plot(t, cols["FyF"], lw=1.0, ls="--", label="Fy front (N)")
    ax.plot(t, cols["FyR"], lw=1.0, ls="--", label="Fy rear (N)")
    ax.set_xlabel("t (s)")
    ax.set_ylabel("tire force (N)")
    ax.grid(alpha=0.3)
    ax.legend(loc="best")

    ax = axes[1][1]
    ax.plot(t, cols["tempF_C"], lw=1.2, color="#c62828", label="front temp (C)")
    ax.plot(t, cols["tempR_C"], lw=1.2, color="#2e7d32", label="rear temp (C)")
    ax2 = ax.twinx()
    ax2.plot(t, cols["pressF_kPa"], lw=1.0, ls=":", color="#c62828")
    ax2.plot(t, cols["pressR_kPa"], lw=1.0, ls=":", color="#2e7d32")
    ax2.set_ylabel("pressure (kPa)")
    ax.set_xlabel("t (s)")
    ax.set_ylabel("temperature (C)")
    ax.grid(alpha=0.3)
    ax.legend(loc="best")

    fig.tight_layout()
    fig.savefig(dst, dpi=140)
    print(f"wrote {dst}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
