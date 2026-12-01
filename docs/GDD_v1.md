# 🚛 AuraFleet 3D: Realistic Vehicle Simulation

**Document:** Game Design Document (GDD) v1.0 (captured from design brief)
**Genre:** Realistic Driving / Logistics Simulation
**Target Platform:** PC (Windows/Linux) / Console
**Core Pillars:** Authentic Physics, Fleet Management, Immersive Exploration
**Technical companion:** [research](research/technology_choices.md) · [architecture](ARCHITECTURE.md) · [roadmap](ROADMAP.md)

---

## 1. Executive Summary (The Pitch)

**The Problem:** Most driving games focus solely on racing or arcade drifting. Realistic simulation games (like *Euro Truck Simulator 2* or *The Bus*) often lack deep vehicle operation mechanics (like opening doors, interacting with complex dashboards) or a cohesive world that blends city, village, and challenging off-road routes seamlessly.

**The Solution:** **AuraFleet 3D** is a holistic simulation experience. It combines the long-haul logistics of trucking with the passenger management of a bus simulator. It features a **1:1 scale world** where players can seamlessly transition from a bustling city highway to a rural village dirt road. The game emphasizes **vehicle operation realism**—from turning the ignition key to interacting with specific dashboard buttons—and a **fleet management** system that allows players to build a logistics empire.

## 2. Technical Architecture (The Engine)

To achieve the required realism, physics fidelity, and visual quality, the following stack is recommended:

* **Game Engine:** **Unreal Engine 5 (UE5)**. UE5's **Chaos Vehicle** physics system is the industry standard for creating realistic wheel, suspension, and drivetrain simulations. Its Nanite and Lumen systems will handle the massive detailed 3D models and dynamic lighting (day/night, weather) required for the environment.
* **Physics Core:** Beyond Chaos, the game will use a **Rigid-Body Dynamics** model. This is essential for simulating articulated trucks (tractor-trailer combinations) and the unique physics of buses. It must support:
  * **Tyre Physics:** Modeling different tyre pressure, wear, and blow-outs.
  * **3D Collision:** For accurate wheel-to-ground interaction, avoiding the common "wheel clipping" issue in older simulators.
* **UI & Logic:** **C++** for the core physics and performance-critical systems, with **Blueprint** visual scripting for rapid iteration of gameplay logic (missions, economy, UI).

> **Engineering note (2026-12-01):** research found Chaos Vehicles' tire model too shallow for the GDD's pressure/thermal/blow-out requirements. The adopted stack keeps UE5 (or Godot) as the presentation shell and owns the vehicle simulation in an engine-agnostic C++ core — see [research §3–4](research/technology_choices.md).

## 3. The Vehicle Roster (Flavours & Skins)

The game will feature officially inspired vehicle classes, with detailed interior and exterior models based on real-world counterparts.

* **Buses (Coach & City):**
  * **Mercedes-Benz Tourrider:** A premium high-deck coach. Details include the "V-shaped" black cover panel and integrated LED headlamps. Interior features a virtual glass dash with unlimited gauge configurations.
  * **Scania Touring:** Known for its clear Scania identity and modern design. The dashboard features a central MIDI screen operated by steering wheel buttons.
  * **Isuzu Journey:** A reliable midibus/minibus. The interior will be functional and spacious, designed for city routes.
* **Trucks (Haulage & Logistics):**
  * **3-Axle Sleeper Cab:** For long-haul highway routes. Features a programmable weight distribution, center of gravity, and options for manual or automatic transmissions (e.g., Eaton Fuller 9 & 13-speed).
  * **Rigid Truck:** For urban deliveries and smaller jobs.
* **Cars (Utility & Traffic):** Standard sedans, SUVs, and vans for player use or to populate the world as AI traffic.

**Sim status:** coach + rigid-truck parameter sets exist today (`defaultCoach()`, `defaultRigidTruck()` in `src/aura/sim/vehicle_params.cpp`); the roster becomes data files in Phase 1.

## 4. World & Route Design (The Environment)

The world is a **seamless open map** (World Partition in UE5) that transitions naturally without loading screens.

* **City Life:** Dense urban areas with complex intersections, traffic lights, and pedestrian AI. The city is the hub for bus routes and urban deliveries.
* **Villages & Outskirts:** Quiet, rural areas connected by two-lane highways. These routes offer scenic views but can have unpredictable hazards (e.g., livestock or slow-moving farm vehicles).
* **Forests & Off-Road:** Challenging terrain for heavy trucks. This includes muddy trails, steep inclines, and rocky paths where 4x4 control is essential.
* **Highways:** Multi-lane roads for high-speed cruising. This is where the truck's programmable torque and horsepower curves are most appreciated.

**Sim status:** surfaces are already parameterized (`muSurface`), so biome grip differences compose automatically with weather; road-network tooling is Phase 4.

## 5. Simulation & Physics Systems (The Realism)

This is the core of the game. It goes beyond simple driving.

* **Vehicle Operation:**
  * **Interactions:** Players can physically open/close doors, pop the trunk, and operate wipers. The interior is fully interactive with clickable switches, knobs, and buttons.
  * **Driving Controls:** Full support for force-feedback steering wheels, pedals, and shifters. Features like **ABS and traction control** can be toggled on/off for a more raw experience.
* **Hazard Simulation:** Real-world emergency scenarios are simulated, including sudden tyre blow-outs, engine fires, and side impacts. Weather systems include rain, snow, and fog, drastically reducing visibility and changing road grip.
* **The "Living" World:** AI traffic is governed by a complex rule set. They follow lanes, stop at red lights, honk at the player if they block the road, and react to accidents by stopping with their hazards on.

**Sim status:** ABS/TC toggles ✅ (per-step `enableAbs`/`enableTc` inputs), blow-outs ✅ (thermal+pressure model), surface-μ hazards ✅; cockpit interaction and traffic AI are Phases 4–6.

## 6. Gameplay Loop & Career Mode

* **The Hub:** The player owns a **Garage** (the central base) where they can manage their fleet.
* **Vehicle Management:** Vehicles require maintenance. Players must visit **Fuel Points**, a **Wash Park** (to keep the bus/truck clean for passenger satisfaction), and the **Garage** for repairs.
* **Career Progression:** Players start as a single driver and eventually hire AI drivers to expand their logistics empire. They can accept jobs with specific cargo types and deadlines, managing route planning across the open world.

## 7. Sample Reference Images

To visualize the "look and feel," here are descriptions of real-world references you can use to guide the 3D modeling team:

* **Mercedes-Benz Tourrider (Coach Bus):** Look for the "Tourrider Premium" model. Note the elegant, hanging integral mirrors and the continuous character line that sweeps around the front door.
* **Scania Touring (Coach Bus):** Reference the "Scania K410CB6/Higer Touring" coach. Pay attention to the modern, clear Scania front fascia and the driver's dashboard layout with the central MIDI screen.
* **Environment (City/Highway):** Games like *American Truck Simulator* showcase the level of detail required for highway signage, road markings, and city depots. For off-road, reference *Truck Simulator Offroad 3* for the muddy terrain and rocky mountain passes.

## 8. Pitch Script

> *"AuraFleet 3D is not just a driving game; it is a full-scale logistics and passenger transport simulation. Built on Unreal Engine 5 and the Chaos Physics engine, it simulates the complex articulation of a tractor-trailer and the heavy inertia of a coach bus. Players will experience a seamless world—from dense city gridlock to treacherous forest trails—where they must manage a fleet, maintain their vehicles in interactive garages, and handle realistic emergencies like tyre blow-outs. It is the ultimate test of driving skill and business acumen."*

> **Revised pitch line (post-research):** *"...built on our own deterministic vehicle-dynamics core (Pacejka tires, thermal blow-outs, ABS/TC you can switch off) with Unreal Engine 5 rendering the seamless world around it."*
