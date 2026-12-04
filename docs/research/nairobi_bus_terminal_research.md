# Nairobi bus terminal research (for the spawn terminal build)

_2026-12-04 · precedes the Nairobi Coach Terminal build (`buildNairobiCoachTerminal`
in `tools/web_preview3d.html`) and its construction manual
[docs/BUS_TERMINAL.md](../BUS_TERMINAL.md). Sources listed inline._

## The model: NMS Green Park Terminal (opened 2021–22)

Nairobi's flagship "well-polished" PSV terminus, built by the Nairobi
Metropolitan Services (~KSh 200 million) at the former Lunar Park / Railways
Club grounds along Haile Selassie Avenue next to Uhuru Park:

- **One entrance, one exit** ([Kenyan Digest, 2022-03-25](https://kenyandigest.com/how-citys-green-park-terminus-will-operate/)):
  entrance along Haile Selassie Avenue near the Railways Club, exit near
  Chrisco Church; dedicated entry lane from the Ngong Road direction; marked
  bays; **big information screen**; traffic lights; paved NMT walkways.
- **Design in sync with the old Kenya Railways building, even in colours**
  ([The Star, 2020-12-15](https://www.the-star.co.ke/counties/2020-12-15-green-park-terminus-to-take-a-little-longer-to-complete))
  — NMS negotiated the palette with Kenya Railways (the landowners).
- **Garden beds around the terminus** ("hence the name Green Park"); **solar
  lighting**; sheds **coloured grey and blue to shelter commuters from sun
  and rain** ([The Star, 2021-04-28](https://www.the-star.co.ke/counties/nairobi/2021-04-28-green-park-terminus-offers-more-than-transport-comfort-and-convenience/)).
- **Amenities**: police post on site, dispensary, **two ablution blocks**
  (drop-off and pick-up, disability-friendly), business centre with
  restaurant, small supermarket, trader stalls, taxi rank + boda-boda pick-up
  area off the exit lane (Star 2021; [Business Daily, 2021-05-03](https://www.businessdailyafrica.com/bd/news/counties/green-park-terminus-users-to-pay-service-fees-3386314)).

## The long-distance context: Machakos Country Bus Terminal

Most Nairobi long-distance buses terminate at **Machakos Country Bus**; the
rest rent space from Kenya Railways near the main Railway Station
([terminal-management study PDF](https://eres.architexturez.net/system/files/P_20220622084803_6261.pdf)):
SACCO-owned operators, county management office with **company ticketing
sheds outside it**, on-site police station, six ablution blocks — but
historically **unpaved walkways** (dust) and dangerous verge parking
(Landhies Road). Seven newer long-distance termini (Machakos, Hakati, Desai,
Park Road, Pumwani, Ngara, Murang'a Road) hold 180–250 slots each
([Business Daily, 2020-12-19](https://www.businessdailyafrica.com/bd/corporate/shipping-logistics/new-7-termini-to-drive-upcountry-vehicles-off-cbd--2121366)).

## Design decisions for the in-sim terminal (player spawn)

| Researched feature | In-sim translation (`buildNairobiCoachTerminal`) |
|---|---|
| Polished cabro paving | light-grey apron 62 m × 30 m, subtle two-tone |
| Marked bays, one entrance/exit | 3 nose-in coach bays (white lines + stop bars), boom barrier + bollards at the entry |
| Grey-and-blue sheds | 2 canopy rows with 8 posts + benches each |
| Terminal hall / business centre | glass-front hall, green fascia band, TICKETS doors, "NAIROBI COACH TERMINAL" sign |
| Big information screen | emissive departures screen above the fascia |
| Garden beds ("Green Park") | raised planters + hedges both sides |
| Solar lighting | 4 masts (panel + warm lamp head) |
| Taxi/boda rank | 2 umbrella shades + marked pads by the exit |
| The manufactured fleet on display | the three brand coaches (Tourismo, Touring HD, Lion's Coach L) nose-in at the bays |

The heavy service garage (phase 9.7) remains behind the terminal as the
engineering row. Everything is decorative (uncollidable), deterministic from
the spawn lane tangent/normal, and guarded so a headless boot never breaks.

## Rights

Public press sources are cited for the researched facts; no photos are
copied into the repo for this feature — the terminal is original geometry.
