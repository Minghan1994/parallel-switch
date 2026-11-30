# Front / Parallel

A night scene in three.js with two machines, a Japanese drinks vending machine and a claw crane game, and an
orthographic camera that switches between a flat Front elevation and a 45° Parallel (axonometric) view.

**Live demo:** https://minghan1994.github.io/parallel-switch/

| Front | Parallel |
|---|---|
| ![Front view](docs/front.jpg) | ![Parallel view](docs/parallel.jpg) |

## Run

ES modules and textures need a local server (opening `index.html` from disk won't work):

```bash
python3 -m http.server 5178
```

Then open http://localhost:5178. URL options: `?view=parallel`, `?machine=crane`. No build step; three.js and
three-bvh-csg load from jsDelivr via the import map in `index.html`.

## Layout

| File | What it does |
|---|---|
| `src/config.js` | **Every look knob** (light strengths, bloom, vignette, grain, fog, timing) and the two camera poses (`VIEWS`) |
| `src/textures.js` | Texture-sheet rects (`SHEET`), loading, cropping, canvas-drawn textures |
| `src/materials.js` | Shared materials and mesh helpers |
| `src/machines/machine.js` | A machine = a mesh group to show/hide + its lights (dimmed, never removed) |
| `src/machines/vending/` | Vending machine: `layout`, `catalog` (drinks and prices), `body` (CSG), `cabinet`, `controls`, `decals` |
| `src/machines/crane/` | Crane game: `layout`, `body` (exterior), `cabinet` (gantry, claw, lights), `plush` (toys and pile) |
| `src/lighting.js` | Shared lights: moon, off-screen street lamp, face fill |
| `src/ground.js` | Floor (with its light-limit shader patch) and grid |
| `src/batching.js` | Merges static meshes by material to cut draw calls |
| `src/post.js` | Bloom, then a film pass (vignette + grain) |
| `src/views.js` | Front ↔ Parallel interpolation |
| `src/main.js` | Wires it together; render loop; buttons |

## Tuning

- Brightness/mood: `LOOK` in `config.js`. Display lighting is under `LOOK.display`.
- Camera framing and per-view floor look: `VIEWS` in `config.js`. Any numeric field you add to both poses is
  interpolated automatically; apply it in `applyPose` in `main.js`.
- New drinks: add a label rect to `SHEET` and use its name in `machines/vending/catalog.js`.
- Plush pile: the `PILE` list in `machines/crane/plush.js`; new animals go in `TYPES`.
- New machine: a `build(ctx)` that adds meshes with `ctx.add` and lights with `ctx.light`, registered in
  `BUILDERS` in `main.js`, plus a button with `data-machine`.
- The crane has no artwork yet (plain colours); prompts for its textures are in
  `prompts/crane-textures.md`.

## Gotchas

- **Shadows are static.** `shadowMap.autoUpdate` is off. After moving a light or object, set
  `renderer.shadowMap.needsUpdate = true`.
- **Static meshes are merged** after the scene is built, so you can't move individual parts afterwards. Mark a
  mesh `userData.noBatch = true` to keep it separate.
- **Lights are never hidden or removed.** That changes three's light count and recompiles every shader. An
  inactive machine's lights are dimmed to 0 instead, which means every machine's lights cost something all the
  time.
- **The floor only sees the first N area lights**, where N is the number of outward glass lights (all machines). They live in
  `floorLights`, which must stay the scene's first child; `ground.js` asserts this. The patch rewrites a three.js
  shader chunk and warns if a three upgrade changes it.
- **Never set Front's `el` to exactly 0.** Dead-on, the area-light specular (LTC) degenerates and Front renders
  darker.
- **Needs three ≥ 0.172** for `renderer.transmissionResolutionScale`.
- Frame cost is dominated by the transmissive bottles (an extra scene pass); the scene only re-renders while the
  camera moves.
- The page honours `prefers-reduced-motion` (the view switch jumps instead of animating), shows "Loading…"
  until the first frame, and shows a message if WebGL or the textures fail.
