# BLIND BEARING — 3D ASCII Model Studio (`3D models/`)

Visual 3D ASCII preview & component verification studio for **BLIND BEARING** (ships, aircraft, carriers, and custom `.glb`/`.gpb`/`.gltf`/`.obj`/`.stl`/`.ply` assets), running one-click locally on **Windows 10/11** or online via **GitHub Pages**.

---

## 1. Quick Launch on Windows / Online

1. Pull the latest repository updates (`git pull`).
2. Open `fun\self-made\blind-bearing\3D models\` and **double-click**:
   **`Launch ASCII Model Viewer.bat`**
3. The launcher automatically picks Python 3, Node.js, or built-in Windows PowerShell and opens `viewer.html`.
   - Default language is **English**; switch anytime between **English / Tiếng Việt / 简体中文** using the top-right **Language** selector.

> **Direct GitHub Pages Link:**  
> https://hoanganhdinhngoc.github.io/fun/self-made/blind-bearing/3D%20models/viewer.html

---

## 2. Controls & Keyboard Shortcuts

- **Camera Mouse:** Left-Drag = 360° Orbit · Right-Drag (or Middle / `Shift` + Left-Drag) = Pan · Mouse Wheel = Zoom
- **On-Screen Camera & Model Controls:** Dedicated `Zoom +/-`, `Cam ↶/↷/▲/▼`, `Reset Cam`, `Nose ↑/↓`, `Turn ←/→`, `+90°`, `Flip 180°`, and `Level Model` buttons inside the control panel.
- **Arrow Keys (`↑ ↓ ← →`):** Pitch model nose up/down and turn model left/right during inspection.

---

## 3. Model-Specific Controls

- **Aircraft (`bomber-plane.glb`, `fighter.glb`, etc.):**
  - Radar and ship turrets are **disabled/hidden by default**.
  - **Propeller Aircraft:** Toggle **Propeller Rotation (`OFF / IDLE / CRUISE / FULL`)**, adjust **Prop RPM**, toggle **Wingtip Trails**, and **Flight Motion**.
  - **Fighter Jets:** Toggle **Afterburner Flame (`OFF / CRUISE / AFTERBURNER`)**, adjust **Flame Power**, wingtip trails, and flight motion.
- **Aircraft Carriers (`aircraft-carrier.glb`, etc.):**
  - Automatically renders the live **`fighter.glb`** squadron scaled cleanly to fit the carrier flight deck.
  - Side-apron off-runway parking when `Parked`; **100% clear flight deck** during **Takeoff**, **Landing**, and **Cycle** animations.
- **Warships & Submarines:**
  - Optional Radar Tower (`OFF / SPIN / CURSOR` + Sweep Cone), Naval Turrets (`OFF / SWEEP / CURSOR` + `Fire Broadside Salvo`), Torpedo Launch, and `Submerge (-2.2)` subsurface layer preview.
