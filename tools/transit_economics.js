/* Transit economics, simplified: one clear fare/cost model grounded in 2026
 * Kenya coach fares (researched) — Coast Bus Nairobi–Mombasa KSh 1,200
 * Regular / 2,500 VIP (=> ~2.5 KSh/km Regular, VIP x2.08), WaterBus minimum
 * fare KSh 450, Easy Coach/Ena April-2026 post-fuel-hike fares KSh 1,700-3,000.
 * ASSUMPTIONS (documented, unsourced): diesel KSh 140/L at 2.8 km/L,
 * crew KSh 300/h, maintenance KSh 8/km. Units: KSh. */
(function(root){'use strict';
const clamp=(v,a,b)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):a;
const CLASS={regular:{label:'Regular',mul:1.0},vip:{label:'VIP',mul:2.08}};
function create(cfg={}){
 const perKm=clamp(cfg.farePerKmKsh||2.5,0.1,20);      // Regular fare KSh/km
 const minFare=clamp(cfg.minFareKsh||450,0,2000);      // researched floor
 const diesel=clamp(cfg.dieselKshPerL||140,10,500);    // assumption
 const kmPerL=clamp(cfg.kmPerL||2.8,0.5,12);           // assumption
 const crew=clamp(cfg.crewKshPerHour||300,0,10000);    // assumption
 const maint=clamp(cfg.maintKshPerKm||8,0,1000);       // assumption
 function fareKsh(km,cls='regular'){
  const c=CLASS[cls]||CLASS.regular;
  return Math.round(Math.max(minFare,perKm*Math.max(0,km))*c.mul);
 }
 function trip({km=0,boardings=0,cls='regular',hours=0,seats=53}={}){
  const distance=Math.max(0,Number.isFinite(km)?km:0);
  const pax=Math.max(0,Math.round(Number.isFinite(boardings)?boardings:0));
  const fare=fareKsh(distance,cls);
  const revenue=pax*fare;
  const fuel=distance/kmPerL*diesel;
  const crewCost=Math.max(0,Number.isFinite(hours)?hours:0)*crew;
  const maintCost=distance*maint;
  const cost=fuel+crewCost+maintCost;
  return {
   km:distance,boardings:pax,cls,fareKsh:fare,revenueKsh:revenue,
   costKsh:Math.round(cost),fuelKsh:Math.round(fuel),crewKsh:Math.round(crewCost),maintKsh:Math.round(maintCost),
   netKsh:Math.round(revenue-cost),
   occupancy:seats>0?Math.min(1,pax/seats):0
  };
 }
 return {fareKsh,trip,config:{perKm,minFare,diesel,kmPerL,crew,maint,CLASS}};
}
const api={create,CLASS};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AuraTransitEconomics=api;
})(typeof globalThis!=='undefined'?globalThis:this);
