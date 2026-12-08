// Appearance tuning only. A surface tag selects a material family, never proof
// of its current condition. Unknown and generic paved surfaces stay distinct
// from asphalt; no dirt surface is inferred merely from highway=path/track.
export const ROAD_MATERIALS = {
  asphalt: {color: '#343b3b', grain: .13},
  concrete: {color: '#999e97', grain: .05},
  paved: {color: '#747d79', grain: .07},
  unknown: {color: '#666b67', grain: .10},
  dirt: {color: '#9a8060', grain: .15},
  gravel: {color: '#8d8975', grain: .22},
  pavers: {color: '#8d8c80', grain: .08},
  construction: {color: '#ad8b65', grain: .16},
};

export function materialKey(road) {
  if (road.highway === 'construction') return 'construction';
  const surface = road.surface;
  if (surface === 'asphalt') return 'asphalt';
  if (['concrete', 'concrete:plates', 'concrete:lanes'].includes(surface)) return 'concrete';
  if (surface === 'paved') return 'paved';
  if (['paving_stones', 'sett', 'cobblestone'].includes(surface)) return 'pavers';
  if (['gravel', 'fine_gravel', 'compacted', 'pebblestone'].includes(surface)) return 'gravel';
  if (['ground', 'earth', 'dirt', 'unpaved', 'mud', 'sand'].includes(surface)) return 'dirt';
  return 'unknown';
}
