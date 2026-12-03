# Environment follow-up: references and boundaries

- [FHWA toll plaza guidance](https://mutcd.fhwa.dot.gov/rpt/tcstoll/chapter443.htm)
  discusses lane and island clearances. The preview keeps booths and supports
  outside the **authored full carriageway** and lifts signage above truck height;
  it does not simulate a widened, multi-lane toll plaza, barriers or toll booths
  as collision objects. The actual toll gameplay remains unchanged.
- [FHWA roadway lighting](https://highways.dot.gov/safety/other/visibility/roadway-visibility-research-needs-assessment/appendix-roadway-lighting)
  discusses placement, uniformity and glare. Existing staggered pole positions
  now have road-facing arms and luminaires; there is no photometric light model.
- [FHWA bridge drainage](https://www.fhwa.dot.gov/engineering/hydraulics/library_arc.cfm?pub_number=21&id=46)
  and [scour guidance](https://www.fhwa.dot.gov/engineering/hydraulics/policymemo/t514023.cfm)
  describe issues not simulated here. Road deck width follows its lane and the
  existing physics-backed elevation profile; river ribbons use authored widths.
  The flat terrain is not carved, and the water is not hydrodynamically modeled.
- [FHWA pavement distress](https://www.fhwa.dot.gov/publications/research/infrastructure/pavements/ltpp/13092/001.cfm)
  distinguishes potholes from cracking and rutting. Potholes have irregular
  visual edges and retain the existing simplified station-window jolt/grip
  response; their visible shape is not an exact tire-contact patch.
  [FHWA traffic calming](https://highways.dot.gov/safety/speed-management/traffic-calming-eprimer/module-3-part-2)
  describes speed humps around 12 ft long and 3–4 in high on low-speed roads.
  They are not the same as potholes; no raised speed humps have been added until
  road geometry and wheel contact can represent their height consistently.
- [Plantlife verge management](https://www.plantlife.org.uk/learning-resource/road-verge-green-space-management-best-practice/)
  describes short safety cuts near roads stepping up to longer meadow and
  structural grassland farther back. Tuft lengths follow that principle; these
  are procedural approximations, not region-specific botanical species.
  [GPU Gems tree motion](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-6-gpu-generated-procedural-wind-animations-trees)
  describes hierarchical branch motion; the current crown sway and asymmetric
  crowns remain a simplified visual approximation, not a wind simulation.
- [NOAA cloud types](https://www.noaa.gov/jetstream/clouds/ten-basic-clouds)
  and the [WMO cloud atlas](https://cloudatlas.wmo.int/en/stratocumulus-may-form.html)
  describe relatively flat-based, domed cumulus and layered stratocumulus.
  Procedural flattened lobes and weather-dependent banks are still stylized,
  not volumetric clouds at real-world altitude.

These references inform visual cues and approximate dimensions, not an
engineering certification or a claim of photorealism. Full terrain and water
geometry, contact-aware humps, calibrated lighting, and higher-fidelity
vegetation/cloud assets remain future work.
