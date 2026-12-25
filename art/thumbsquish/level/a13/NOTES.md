# A-13 Seamless materials: Rope, Feet, and Sleeper

Five 1:1 seamless clay material tiles (1024×1024), their matched height maps (1024×1024 grayscale), and 3×3 tiled verification sheets (1390×972, < 290 KB each).

## Pipeline (matching `art/thumbsquish/textures/bake.mjs`)
1. Generated 1:1 flat-lit overhead photogrammetry-style modeling-clay tiles via Nano Banana (`generate_image`), attaching only a look-1 painting as a palette/material sample (matching `art/thumbsquish/textures/PROMPTS.md`).
2. Applied `bake.mjs`'s raised-cosine edge overlap (`t = (1 - cos(pi * x / overlap)) / 2`) across both axes to guarantee mathematical wrap-around continuity (`overlap = 32` where raw Nano Banana output was already seamlessly wrapped, and single-rib-aligned `oy = 51` for `bone-horn` so horizontal ribs align without ghosting).
3. Derived each height map using the exact `bake.mjs` multi-radius local-average subtraction (`luminance = 0.25*R + 0.60*G + 0.15*B`, subtracting the 8-direction mean at radii `d ∈ {2, 5, 13, 29}`, scaled by `128 + 350 * (h - avg)`), separating fine physical clay relief from broad pigment drift.
4. Verified every tile in a 3×3 tiled contact sheet alongside its 1×1 color tile and 1×1 height map.

Note: These files live in `art/thumbsquish/level/a13/` as reviewable material masters; `src/journey/materials/textures/` and `tools/textures.py` were not modified.

---

## 1. `bone-horn` (Rope lift — curved arches)
- **Files:** `bone-horn.jpg` (1024×1024, 267.9 KB), `bone-horn-height.jpg` (1024×1024, 261.9 KB), `bone-horn-sheet.jpg` (1390×972, 266.9 KB)
- **Reference attached (palette/material only):** `art/thumbsquish/look-1/L8.png`
- **Runs:** 2 (Run 1 produced smooth thumb-dented cream clay that looked too close to `pale-trodden-ledge`; Run 2 added explicit weathered horizontal horn-growth ribs and flutes, matching `L8.png`'s arches.)
- **Seamless bake:** `ox=32`, single-rib-period-aligned `oy=51` (initial `oy=153` caused a faint blurred horizontal band across the 3×3 seam; reducing to `oy=51` eliminated it completely).
- **QA:** Pass. Clean horizontal bone-horn ribs with visible fingerprints, chalky pores, and fine vertical dry cracks; zero visible seam in the 3×3 preview and strong crisp relief in the height map.
- **Full prompt (Run 2):**
```text
A photograph, not an illustration: a strict overhead perpendicular macro photogrammetry scan of a flat, continuous, hand-pressed modeling clay surface for a 3D stop-motion material tile. Square 1:1, seamless tileable repeating texture on both axes. The attached image is ONLY a palette and material sample; do not copy its scene, shapes or layout.

Surface material: weathered grooved bone-horn modeling clay from the giant curved arches in the reference. Sun-bleached warm bone-ivory, dusty tan and dry umber-in-the-crevices clay sculpted into continuous parallel HORIZONTAL weathered horn-growth ribs and flutes running edge-to-edge across the square, with fine vertical hairline dry cracks, porous bone-like chalky pitting, subtle dark-tan dust tucked inside the parallel rib grooves, and faint hand-sculpted tool drags. Uniform rib density edge-to-edge with no isolated knots, no dark blotches, no border, no vignette and no central feature that would repeat visibly when tiled 3 by 3.

Even, flat, neutral diffuse illumination from straight overhead: zero directional light, zero cast shadows, zero specular glare or hot spots. Preserve near-photoreal tactile fine clay detail, fingerprints and pores.

No painted brush strokes, no outlines, no cel shading, no airbrushed gradients, no smooth plastic, no concept-art haze. No table, no workbench, no studio, no edge of the set, nothing left lying about. No people, hands, tools, buildings, pottery, Earth animals, Earth plants, text or logos. No lime green, yellow-green or strong purple.
```

---

## 2. `banded-clay` (Rope lift — stratified cliffs)
- **Files:** `banded-clay.jpg` (1024×1024, 238.8 KB), `banded-clay-height.jpg` (1024×1024, 268.5 KB), `banded-clay-sheet.jpg` (1390×972, 257.8 KB)
- **Reference attached (palette/material only):** `art/thumbsquish/look-1/L8.png`
- **Runs:** 1
- **Seamless bake:** `ox=32`, `oy=32` (raw edge diff 6.2 / 8.7 -> baked 4.1 / 4.6).
- **QA:** Pass (with honest strata note). Seamless on both axes with rich thumb-pressed clay planes, fingerprints, and clean pigment-stripped height relief. As `art/thumbsquish/textures/README.md` notes for pre-banded strata, the lighter ochre band repeats vertically across 3×3 tiles; best mapped at cliff-height scale or reserved for vertical faces/distant cliffs while blending with solid clay on wide plains.
- **Full prompt:**
```text
A photograph, not an illustration: a strict overhead perpendicular macro photogrammetry scan of a flat, continuous, hand-pressed modeling clay surface for a 3D stop-motion material tile. Square 1:1, seamless tileable repeating texture on both axes. The attached image is ONLY a palette and material sample; do not copy its scene, shapes or layout.

Surface material: banded warm terracotta, burnt-sienna, muted ochre and deep rust-umber modeling clay from the stratified cliffs in the reference. Softly undulating continuous horizontal clay bands flowing smoothly across the left and right edges, with hand-pressed thumb planes, tiny grit pores, subtle clay smears where colors meet, and matching muted terracotta tone near the top and bottom edges so both axes tile cleanly. Uniform medium-scale detail with no isolated pebbles, no standout spots, no border, no vignette and no central feature that would repeat visibly when tiled 3 by 3.

Even, flat, neutral diffuse illumination from straight overhead: zero directional light, zero cast shadows, zero specular glare or hot spots. Preserve near-photoreal tactile fine clay detail, fingerprints and pores.

No painted brush strokes, no outlines, no cel shading, no airbrushed gradients, no smooth plastic, no concept-art haze. No table, no workbench, no studio, no edge of the set, nothing left lying about. No people, hands, tools, buildings, pottery, Earth animals, Earth plants, text or logos. No lime green, yellow-green or strong purple.
```

---

## 3. `dusty-wrinkled-skin` (The feet — non-Earth alien clay skin)
- **Files:** `dusty-wrinkled-skin.jpg` (1024×1024, 289.2 KB), `dusty-wrinkled-skin-height.jpg` (1024×1024, 276.4 KB), `dusty-wrinkled-skin-sheet.jpg` (1390×972, 278.5 KB)
- **Reference attached (palette/material only):** `art/thumbsquish/look-1/L9b.png`
- **Runs:** 1
- **Seamless bake:** `ox=32`, `oy=32` (raw edge diff 9.2 / 8.6 -> baked 5.2 / 7.5).
- **QA:** Pass. Warm muted rose-terracotta modeling clay with hand-pressed creases, fine red dust in the folds, and real fingerprints — reads as sculpted alien clay skin with zero elephant/mammal/reptile anatomy. Zero visible seam in 3×3; slight broad thumb-dent rhythm only noticeable when staring at the full 3×3 flat grid and disappears on curved cylindrical legs.
- **Full prompt:**
```text
A photograph, not an illustration: a strict overhead perpendicular macro photogrammetry scan of a flat, continuous, hand-pressed modeling clay surface for a 3D stop-motion material tile. Square 1:1, seamless tileable repeating texture on both axes. The attached image is ONLY a palette and material sample; do not copy its scene, shapes or layout.

Surface material: dusty wrinkled alien clay skin from the colossal striding legs in the reference — belongs to nothing on Earth (no elephant skin, no mammal hide, no reptile scales, no leather). Warm muted rose-terracotta and dry sienna modeling clay with fine hand-pressed overlapping horizontal-leaning soft creases, powdery pale red-ochre dust settled gently in the shallow folds, tiny clay pores and faint thumb-pressed dimples. Completely uniform texture density across the entire square with no isolated dark crevices, no standout blemishes, no border, no vignette and no central feature that would repeat visibly when tiled 3 by 3.

Even, flat, neutral diffuse illumination from straight overhead: zero directional light, zero cast shadows, zero specular glare or hot spots. Preserve near-photoreal tactile fine clay detail, fingerprints and pores.

No painted brush strokes, no outlines, no cel shading, no airbrushed gradients, no smooth plastic, no concept-art haze. No table, no workbench, no studio, no edge of the set, nothing left lying about. No people, hands, tools, buildings, pottery, Earth animals, Earth plants, text or logos. No lime green, yellow-green or strong purple.
```

---

## 4. `cracked-dark-stone-skin` (The sleeper — cracked stone-clay hide)
- **Files:** `cracked-dark-stone-skin.jpg` (1024×1024, 262.1 KB), `cracked-dark-stone-skin-height.jpg` (1024×1024, 271.0 KB), `cracked-dark-stone-skin-sheet.jpg` (1390×972, 283.6 KB)
- **Reference attached (palette/material only):** `art/thumbsquish/look-1/L10.png`
- **Runs:** 1
- **Seamless bake:** `ox=32`, `oy=32` (raw edge diff 10.6 / 10.9 -> baked 6.6 / 7.4).
- **QA:** Pass. Deep smoky charcoal-slate and muted plum-grey clay plates with fingerprints and a completely uniform fine hairline crack network. Zero visible seam and zero standout repeating spot across the 3×3 preview; crisp dark-fissure height map ready for normal/bump derivation.
- **Full prompt:**
```text
A photograph, not an illustration: a strict overhead perpendicular macro photogrammetry scan of a flat, continuous, hand-pressed modeling clay surface for a 3D stop-motion material tile. Square 1:1, seamless tileable repeating texture on both axes. The attached image is ONLY a palette and material sample; do not copy its scene, shapes or layout.

Surface material: cracked dark stone-clay skin of the sleeping mountain in the reference. Deep smoky charcoal-slate and muted weathered plum-grey modeling clay covered edge-to-edge in a uniform fine network of dry hairline fissures, shallow hand-pressed clay plates, faint dusty ash-grey mineral mottling in the micro-pores, and subtle finger-smoothed matte planes. Uniform crack scale and density across the entire square with no single oversized crack, no moss patches, no bright spots, no border, no vignette and no central feature that would repeat visibly when tiled 3 by 3.

Even, flat, neutral diffuse illumination from straight overhead: zero directional light, zero cast shadows, zero specular glare or hot spots. Preserve near-photoreal tactile fine clay detail, fingerprints and pores.

No painted brush strokes, no outlines, no cel shading, no airbrushed gradients, no smooth plastic, no concept-art haze. No table, no workbench, no studio, no edge of the set, nothing left lying about. No people, hands, tools, buildings, pottery, Earth animals, Earth plants, text or logos. No lime green, yellow-green or strong purple.
```

---

## 5. `pale-trodden-ledge` (Walkable pale clean top edge)
- **Files:** `pale-trodden-ledge.jpg` (1024×1024, 199.3 KB), `pale-trodden-ledge-height.jpg` (1024×1024, 231.3 KB), `pale-trodden-ledge-sheet.jpg` (1390×972, 235.7 KB)
- **Reference attached (palette/material only):** `art/thumbsquish/look-1/L8.png`
- **Runs:** 1
- **Seamless bake:** `ox=32`, `oy=32` (raw edge diff 5.3 / 5.6 -> baked 3.2 / 3.9).
- **QA:** Pass. Clean, bright, low-contrast chalk-cream and warm dusty-sand trodden clay with delicate fingerprints and sparse fine pores. Zero visible seam in 3×3; gentle height relief keeps walkable tops readable without visual noise.
- **Full prompt:**
```text
A photograph, not an illustration: a strict overhead perpendicular macro photogrammetry scan of a flat, continuous, hand-pressed modeling clay surface for a 3D stop-motion material tile. Square 1:1, seamless tileable repeating texture on both axes. The attached image is ONLY a palette and material sample; do not copy its scene, shapes or layout.

Surface material: pale trodden walkable ledge clay from the clean light top lips of the cliffs in the reference. Bright, clean, sun-baked warm chalk-cream and pale dusty-sand modeling clay, softly compressed and worn smooth from footsteps, with fine powdery mineral grain, faint wiped tool drags, tiny sparse pin-pores and very gentle pale ivory-to-ochre tonal variation. Clean, even, low-contrast surface with no dark holes, no loose pebbles, no standout spots, no border, no vignette and no central feature that would repeat visibly when tiled 3 by 3.

Even, flat, neutral diffuse illumination from straight overhead: zero directional light, zero cast shadows, zero specular glare or hot spots. Preserve near-photoreal tactile fine clay detail, fingerprints and pores.

No painted brush strokes, no outlines, no cel shading, no airbrushed gradients, no smooth plastic, no concept-art haze. No table, no workbench, no studio, no edge of the set, nothing left lying about. No people, hands, tools, buildings, pottery, Earth animals, Earth plants, text or logos. No lime green, yellow-green or strong purple.
```
