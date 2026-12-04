# G0158: FLOOD ESCAPE

A 2D vertical survival platformer built with **HTML5**, **CSS3**, **Vanilla JavaScript**, and the **HTML5 Canvas API**.

Ascend through flooded multi-story building shafts, outclimb the continuously rising floodwater, complete emergency objectives, and reach the rooftop escape hatch before the surge catches you.

---

## Running the Game Locally

### Option 1: Open Directly
Double-click `index.html` (or open it in any modern desktop browser such as Chrome, Edge, or Firefox). All visuals and audio are self-contained and require no external servers or assets.

### Option 2: Local Static Server (Recommended)
From the project root (`d:\Flood Escape`):

```bash
python -m http.server 8080
```
Then open `http://localhost:8080` in your browser.

---

## Controls

| Key | Action |
| :--- | :--- |
| `A` / `←` | Move Left |
| `D` / `→` | Move Right |
| `Space` | Jump (hold for higher jump) |
| `W` / `↑` | Climb Ladders / Move Upward |
| `S` / `↓` | Climb Down / Drop Through Thin Catwalks |
| `R` | Quick Restart Current Level |
| `ESC` | Pause / Resume |

---

## Levels

1. **Level 1 — Flood Warning**: Introduces the rising-water survival loop inside a flooded maintenance tower with static obstacles, narrow ledges, ladders, and the **Stairwell Override** objective that unlocks the upper bulkhead toward the Roof Emergency Hatch.
2. **Level 2 — Flood Crisis**: Increases water pressure and adds moving platforms, timed plasma/steam barriers, rotating turbine saws, and moving security blocks. Features **dual simultaneous objectives** (**West Power Relay** & **East Hydraulic Valve**) that both must be activated to unseal the central airlock and reach the Rooftop Helipad.

---

## Project Architecture

```text
Flood Escape/
├── index.html          # Semantic UI screens, HUD & Canvas shell
├── style.css           # Industrial emergency survival UI & HUD styling
├── README.md           # Documentation & run instructions
└── js/
    ├── storage.js      # Persistent localStorage save data & settings
    ├── audioManager.js # Procedural Web Audio synthesizer (music + SFX)
    ├── inputManager.js # Keyboard input tracking without duplicate listeners
    ├── physics.js      # Math helpers & AABB/circle collision utilities
    ├── waterSystem.js  # Rising floodwater simulation, waves, caustics & splashes
    ├── hazards.js      # Moving platforms, timed barriers, rotating & moving hazards
    ├── objectiveSystem.js # Consoles, locked barriers & escape doors
    ├── scoreSystem.js  # Survival timer & anti-farm altitude/bonus scoring
    ├── player.js       # Delta-time platformer physics & procedural character animations
    ├── levels.js       # Level 1 & Level 2 vertical layouts & building renderer
    ├── ui.js           # Menu navigation, settings controls & live HUD/gauge
    ├── game.js         # Core RAF loop, finite state machine & camera
    └── main.js         # Entry point bootstrap
```
