# SHATTERBAR // Protocol Bounce

A high-tension browser arena-defense + Meta-UI physics + base-building game built for **Hack Club Harvest** (Theme: **"Bounce Back!"**).

## Controls
- **Move:** `WASD` or Arrow Keys
- **Aim & Fire:** Mouse + `Left Click` (hold for auto-fire; shots ricochet off walls & Fences!)
- **Kinetic Dash:** `Shift` (invincible burst that smashes enemies and bats detached HUD shards)
- **Kinetic Parry:** `Right Click` or `Space` (deflects enemy projectiles back at 2.5× speed)
- **Base Building (Clash-Style):**
  - `[1]` **Cultivator (`25⚙`)** — Farms **Flux (`⚡`)** and pops **Heal Orbs**
  - `[2]` **Turret Foundry (`40⚙ 15⚡`)** — Auto-turret that also upgrades your **Player Guns** (`Double-Loaded → Tri-Bounce → Hyper Rail`)
  - `[3]` **Kinetic Fence (`20⚙`)** — Blocks/zaps enemies and reflects your bullets & HUD shards
  - `[F]` **Repair All (`15⚙`)** — Repairs damaged structures & heals the Core
  - Click any built structure pad to **Upgrade (`Lv.1 → Lv.3`)** or **Salvage**.

## Run Locally & Export to itch.io
```bash
python -m http.server 8080
```
Open `http://localhost:8080`. To upload to itch.io, ZIP the contents of this folder with `index.html` at the root, select **Kind = HTML**, tick **"This file will be played in the browser"**, and set viewport to `1120 × 660` (or `1280 × 754`).
