/* Cabin acoustics: outside noise inside the vehicle when the screens are
 * closed (like World Bus Driving Simulator's interior isolation).
 * Research anchors:
 * - Closed cabin airborne isolation ~22 dB (typical passenger vehicle body +
 *   glazing NVH; ASSUMPTION documented in tests).
 * - A half-inch window gap adds +5-8 dB via vortex shedding (CarInterior
 *   2026); modelled as gapPenalty = 5 + 13*aperture dB once aperture > 0.
 * - Acoustic laminated glazing: up to -6 dB high band (SAE 2008-36-0507).
 * - Engine rumble is STRUCTURE-BORNE: window state barely affects it (SAE
 *   2009-01-2138) - isolation fixed ~18 dB regardless of screens.
 * - Rain exterior levels (broadband, LF <500 Hz + 1-4 kHz peak): drizzle
 *   40-45, light 45-50, moderate 50-55, heavy 55-60, violent 60-65 dB;
 *   band midpoints used.
 * - Wet roads add +4 dB traffic noise overall (Univ. Minho motorway study). */
(function(root){'use strict';
const RAIN_EXT_DB={drizzle:42.5,light:47.5,moderate:52.5,heavy:57.5,violent:62.5};
const CLASSES=['drizzle','light','moderate','heavy','violent'];
function rainDbFor(cls){return RAIN_EXT_DB[cls]!=null?RAIN_EXT_DB[cls]:RAIN_EXT_DB.moderate;}
function isolationAirborne(aperture){
 const ap=Math.max(0,Math.min(1,Number.isFinite(aperture)?aperture:0));
 return ap<=0?22:Math.max(4,22-(5+13*ap)); // gap penalty researched 5-8 dB
}
const kIsolationEngine=18; // structure-borne: fixed, screens do not change it
function dbToGain(db,ref){return Math.pow(10,(db-(Number.isFinite(ref)?ref:80))/20);}
function energySumDb(parts){
 let e=0;for(const l of parts){if(Number.isFinite(l))e+=Math.pow(10,l/10);}
 return e<=0?-Infinity:10*Math.log10(e);}
function create(opts={}){
 let aperture=Math.max(0,Math.min(1,Number.isFinite(opts.aperture)?opts.aperture:0));
 let acousticGlass=Boolean(opts.acousticGlass);
 return {
  setAperture(a){aperture=Math.max(0,Math.min(1,Number.isFinite(a)?a:aperture));return aperture;},
  getAperture(){return aperture;},
  setAcousticGlass(on){acousticGlass=Boolean(on);},
  levels(o={}){
   const rainDb=Number.isFinite(o.rainDb)?o.rainDb:0;
   const trafficDb=Number.isFinite(o.trafficDb)?o.trafficDb:0;
   const engineDb=Number.isFinite(o.engineDb)?o.engineDb:0;
   const speedKmh=Number.isFinite(o.speedKmh)?o.speedKmh:0;
   const wet=Boolean(o.wet);
   const isoAir=isolationAirborne(aperture)+(acousticGlass?6:0);
   const windDb=speedKmh>0?38+22*Math.log10(Math.max(10,speedKmh)/50):0;
   // glass re-radiates splashes: cabin hears rain at isolation-6 dB
   const sRain=Math.max(0,rainDb-isoAir+6);
   const sTraffic=Math.max(0,trafficDb+(wet?4:0)-isoAir);
   const sWind=Math.max(0,windDb-isoAir);
   // engine noise = airborne part (window-sensitive) + structure-borne drone
   // (fixed floor; SAE 2009-01-2138: glass does not stop the rumble)
   const eAir=engineDb>0?engineDb+10*Math.log10(0.6):-1e9;
   const eStruct=engineDb>0?engineDb+10*Math.log10(0.4):-1e9;
   const sEngine=engineDb>0?energySumDb([eAir-isoAir,eStruct-kIsolationEngine]):0;
   const cabinDb=energySumDb([sRain,sTraffic,sWind,sEngine]);
   return {cabinDb,isolationAirborne:isoAir,isolationEngine:kIsolationEngine,
    sources:{rain:sRain,traffic:sTraffic,wind:sWind,engine:sEngine},
    wet,aperture,acousticGlass,
    gains:{rain:dbToGain(sRain),traffic:dbToGain(sTraffic),wind:dbToGain(sWind),engine:dbToGain(sEngine)}};
  },
  dispose(){}
 };
}
const api={create,rainDbFor,RAIN_EXT_DB,isolationAirborne,energySumDb,dbToGain,kIsolationEngine};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraCabinAcoustics=api;
})(typeof globalThis!=='undefined'?globalThis:this);
