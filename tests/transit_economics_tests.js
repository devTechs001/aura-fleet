/* Simplified transit economics bounds: researched fares (Nairobi-Mombasa
 * Regular ~2.5 KSh/km, VIP x2.08, KSh 450 floor) and monotone revenue/cost. */
const assert=require('assert');
const E=require('../tools/transit_economics');

{
  const e=E.create();
  // Researched anchors (2026 Kenya coach fares).
  const mombasa=e.fareKsh(485,'regular');
  assert.ok(mombasa>=1150&&mombasa<=1350,'Nairobi–Mombasa Regular ≈ 1200: '+mombasa);
  const vip=e.fareKsh(485,'vip');
  assert.ok(Math.abs(vip/2500-1)<0.06,'Nairobi–Mombasa VIP ≈ 2500: '+vip);
  assert.equal(e.fareKsh(1,'regular'),450,'minimum fare floor (WaterBus KSh 450)');
  const kisumu=e.fareKsh(340,'regular');
  assert.ok(kisumu>=850&&kisumu<=1900,'Nairobi–Kisumu plausible band: '+kisumu);
}
{
  const e=E.create();
  let last=0;
  for(let km=50;km<=600;km+=50){const f=e.fareKsh(km);assert.ok(f>=last,'fare monotone in km');last=f;}
  const t0=e.trip({km:485,boardings:40,hours:9});
  const t1=e.trip({km:485,boardings:41,hours:9});
  assert.ok(t1.netKsh>t0.netKsh,'net monotone in boardings');
  assert.ok(t0.revenueKsh===40*t0.fareKsh,'revenue = pax × fare');
  assert.ok(t0.costKsh>0&&t0.fuelKsh>0&&t0.crewKsh>0&&t0.maintKsh>0,'costs itemised');
  assert.ok(t0.occupancy>0.7&&t0.occupancy<0.85,'40/53 occupancy plausible: '+t0.occupancy.toFixed(2));
  // Full coach on the researched corridor is profitable at Regular fares.
  const full=e.trip({km:485,boardings:53,hours:9});
  assert.ok(full.netKsh>0,'full Regular coach nets positive on Nairobi–Mombasa: '+full.netKsh);
}
{
  const e=E.create({farePerKmKsh:0.01});
  const cheap=e.trip({km:485,boardings:53,hours:9});
  assert.ok(cheap.fareKsh===450,'fare floor holds under min pricing');
  const e2=E.create({kmPerL:0.001});
  const thirsty=e2.trip({km:485,boardings:1,hours:0});
  assert.ok(thirsty.netKsh<0,'absurd fuel economy still bounded, negative net');
}
console.log('PASS: transit economics — researched 2026 Kenya fares (1200/2500 corridor anchors, 450 floor), monotone revenue/net, itemised bounded costs');
