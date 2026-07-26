# Survival

Top-down browser survival prototype built with **Vite + TypeScript + HTML Canvas** (no game engine). Single-player for now; simulation is kept separate from rendering so multiplayer can be added later.

## Setup

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

| Script | Description |
|--------|-------------|
| `npm run dev` | Local dev server with HMR |
| `npm run build` | Typecheck + production build → `dist/` |
| `npm run preview` | Preview the production build |
| `npm run assets:placeholders` | Regenerate tiny placeholder PNGs in `public/assets/` |

## Controls

### Play

| Action | Input |
|--------|--------|
| Move | WASD / arrow keys |
| Swing / chop | Hold LMB or Space |
| Toggle Dev mode | `P` |

Objects do not break when chopped; they shake and grant a small amount of wood / stone / ore.

### Dev — place (`P`, then place tool)

| Action | Input |
|--------|--------|
| Select type | `1` Tree · `2` Rock · `3` Mineral |
| Place | LMB |
| Remove | RMB |
| Vine brush | `V` |
| Hitbox editor | `H` |
| Save map | `O`, `F5`, or `Ctrl+S` |
| Load map | `I`, `F9`, or `Ctrl+L` |

### Dev — vine brush (`V`)

Draw cubic Bézier vines for a jungle look. Click **four points** in order: start → control 1 → control 2 → end. Use the side panel for **color** and **width**. `Esc` / RMB cancels an in-progress draft; RMB with no draft deletes the nearest vine. Vines save with the map.

### Dev — hitbox editor (`H`)

Each placeable type uses **two circle hitboxes** (local offset + radius). Edit them live in the side panel, then **Save** to persist presets in `localStorage`. **Copy JSON** exports the current type’s preset.

## Art

Custom art lives under [`src/assets/`](src/assets/):

| Asset | Path |
|-------|------|
| Tree (layered) | `tree1-layer1.png` … `tree1-layer4.png` (+ optional `tree1.png` composite for shadows) |
| Rock | `rocc.png`, `rocc2.png`, `rocc3.png` |
| Ground detail | `backgrounddetail.png` … `backgrounddetail4.png` |

Black export backgrounds are keyed out on load. Object size / mine settings: [`src/data/objectTypes.ts`](src/data/objectTypes.ts). Hitbox defaults: [`src/data/hitboxes.ts`](src/data/hitboxes.ts).

Legacy placeholders still exist under `public/assets/` (player, mineral).

## Local data

Browser `localStorage` (not committed):

- Map save (`survival-map-v4`, includes vines)
- Hitbox presets (`survival-hitboxes-v1`)

Clear site data or bump those keys in [`src/config.ts`](src/config.ts) / [`src/data/hitboxes.ts`](src/data/hitboxes.ts) if you need a fresh start.

## License

Private prototype — add a license before making the repo public if you want one.
