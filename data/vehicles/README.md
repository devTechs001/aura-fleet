# Vehicle Definitions (19-Vehicle Modular Fleet)

Validated JSON vehicle definitions consumed by `aura::rt::loadVehicleDef` and
checked by `./build/aura_sim_cli vehicles`.

## Buses & Coaches (Mercedes, Scania & Isuzu)
- `mercedes_tourismo.json` — **Mercedes-Benz Tourismo M/3 16 RHD 6x2** (`rear` OM470 LA 10.7L I6 335 kW/2,200 Nm, GO 250-8 PowerShift, integral spaceframe, ECAS air, 13.115 m, 6.09 m wheelbase + 1.35 m tag, 21.43 m turning circle, GVW 24.75 t, 55 seats; production order 001)
- `city_bus.json` — **Mercedes-Benz Citaro O530** (`rear` OM936h 7.7L I6, 6-speed urban automatic, low-floor portal chassis, 39 seats)
- `scania_touring.json` — **Scania Touring HD 13.7 m 6x2\*4** (`rear` Scania DC13 163 12.7L I6 302 kW/2,150 Nm @900–1,340, GRS895R 12-speed Opticruise, steered tag axle, AM700D IFS, 59 seats; production order 002)
- `man_lions_coach.json` — **MAN Lion's Coach L R08 13.901 m 6x2** (real L-variant length, [Bus & Coach Buyer launch review](docs/research/scania_man_brand_research.md)) (`rear` MAN D2676 LOH 12.4L I6 375 kW/2,400 Nm, TipMatic 12-speed, 57 seats; production order 003)
- `speed_coach.json` — **Scania Irizar i8 V8 Coach 6x2** (`rear` Scania DC16 16.4L V8, 10-speed, VIP Onyx cabin, 48 seats)
- `isuzu_mv123.json` — **Isuzu MV123 Safari Bus** (`front` Isuzu 6HK1-TCS 7.8L I6, 6-speed synchromesh, heavy ladder frame + leaf springs + full-length propshaft, 62 seats)
- `journey_midibus.json` — **Isuzu NQR 81 Shuttle Bus** (`front` Isuzu 4HK1-TCS 5.2L I4, 6-speed, light ladder frame, 29 seats)
- `coach.json` — **Intercity Coach 18t** (`rear` D2676LOH 12.8L I6, 8-speed, baseline deterministic preset, 53 seats)

## Heavy Trucks, Heritage Classic & 8x4 Crane
- `actros_mp4.json` — **Mercedes-Benz Actros 1851 GigaSpace** (`cab_over` OM471 LA 12.8L I6, 12-speed)
- `scania_r730.json` — **Scania 880S Super V8** (`cab_over` DC16 90° V8 16.4L, 10-speed)
- `man_tgx.json` — **MAN TGX 18.510 Euro 6** (`cab_over` D3876 LF12 15.2L I6, 10-speed)
- `daf_xf.json` — **DAF XF 530 Super Space** (`cab_over` PACCAR MX-13 12.9L I6, 12-speed)
- `renault_t.json` — **Renault T-High 520** (`cab_over` DTI 13 12.8L I6, 10-speed)
- `sleeper_tractor.json` — **Sleeper Tractor 6x4** (`cab_over` DC13 165 12.7L I6, twin-drive 6x4 tandem bogie)
- `rigid_truck.json` — **Rigid Truck 19t** (`front` D2666OF 12.1L I6, baseline deterministic preset)
- `retro_classic.json` — **Mercedes L-1113 Classic 1968** (`front` bonneted OM352 5.7L I6, 5-speed)
- `crane_utility.json` — **Liebherr LTM 8x4 Mobile Crane** (`mid` carrier D9408 V8 16.2L, 8x4 twin-steer/twin-drive, hydropneumatic suspension, ECOS + EKS 5 cab)

## Cars & 4x4 SUVs (Mercedes & Isuzu)
- `luxury_cruiser.json` — **Mercedes-Benz S 500 L Saloon** (`front` M256 3.0L Twin-Turbo I6, 6400 rpm, 9G-TRONIC, double-wishbone AIRMATIC, walnut/cognac cabin)
- `mercedes_amg_gt.json` — **Mercedes-AMG GT 63 S V8** (`front` AMG M177 4.0L Hot-V Biturbo V8, 6800 rpm, 900 Nm, 9-speed MCT)
- `isuzu_mux.json` — **Isuzu MU-X 3.0 Ddi 4x4** (`front` Isuzu 4JJ3-TCX 3.0L VGS I4 turbodiesel, 6-speed Rev-Tronic, body-on-frame coil 4x4, 7 seats)
