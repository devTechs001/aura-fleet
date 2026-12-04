/* Sun-only presentation plumbing. ENU is core authority; Three is east/up/south.
 * Does not calculate an ephemeris, refraction, shadows or a lunar orbit.
 */
(function (root) {
  'use strict';
  function direction(tod) {
    const solar = tod && tod.solar;
    const enu = solar && solar.directionENU;
    if (!solar || !solar.valid || solar.model !== 'noaa-fractional-year' ||
        !Array.isArray(enu) || enu.length !== 3 || !enu.every(Number.isFinite)) return null;
    const length = Math.hypot(...enu);
    if (Math.abs(length - 1) > 0.01) return null;
    return [enu[0] / length, enu[2] / length, -enu[1] / length];
  }
  function applySun(light, solarDirection, x, north, distance = 180) {
    // Target follows the player so the world-space light direction does not
    // rotate toward the world origin when traveling across a source cell.
    if (!solarDirection) return false;
    light.target.position.set(x, 0, -north);
    light.position.set(x + solarDirection[0] * distance,
      solarDirection[1] * distance, -north + solarDirection[2] * distance);
    light.target.updateMatrixWorld();
    return true;
  }
  const api = {direction, applySun};
  root.AuraSolarLighting = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
