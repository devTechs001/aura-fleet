#!/usr/bin/env python3
"""Plot Pacejka tire curves from `aura_sim_cli tire-curve --csv` output.

Usage:
    python3 tools/tire_curves.py tire_curve.csv docs/assets/tire_curves.png

Single source of truth: the curves are computed by the C++ simulation core;
this tool only visualizes them, so plots can never drift from the sim.
"""
import csv
import sys
from collections import defaultdict

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__)
        return 1
    src, dst = sys.argv[1], sys.argv[2]

    lateral = {"slip": [], "fy": [], "fx": []}
    longitudinal = {"slip": [], "fy": [], "fx": []}
    meta = {}
    with open(src, newline="") as f:
        for row in csv.DictReader(f):
            kind = row["kind"]
            store = lateral if kind == "lateral" else longitudinal
            store["slip"].append(float(row["slip"]))
            store["fy"].append(float(row["Fy"]))
            store["fx"].append(float(row["Fx"]))
            meta = {"Fz": float(row["Fz"]), "mu": float(row["mu"])}

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11, 4.2))
    fig.suptitle(
        f"AuraFleet Phase-0 tire model (Pacejka MF + Kamm ellipse)  "
        f"—  Fz={meta.get('Fz', 0):.0f} N, mu={meta.get('mu', 0):.2f}"
    )

    ax1.plot([a * 57.2958 for a in lateral["slip"]], lateral["fy"], lw=2, color="#1565c0")
    ax1.set_xlabel("slip angle (deg)")
    ax1.set_ylabel("lateral force Fy (N)")
    ax1.set_title("Lateral: Fy vs slip angle")
    ax1.grid(alpha=0.3)

    ax2.plot(longitudinal["slip"], longitudinal["fx"], lw=2, color="#c62828")
    ax2.set_xlabel("slip ratio kappa (-)")
    ax2.set_ylabel("longitudinal force Fx (N)")
    ax2.set_title("Longitudinal: Fx vs slip ratio")
    ax2.grid(alpha=0.3)

    fig.tight_layout()
    fig.savefig(dst, dpi=140)
    print(f"wrote {dst}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
