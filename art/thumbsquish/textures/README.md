# Level one materials

[Level direction](../LEVEL-ONE.md) · [Finale paintover](../look-1/L7.png) · [Source PNGs](source/) · [GPT Image prompts](PROMPTS.md) · [Processed WebPs](tiles/)

## Surface picks

| Canyon wall | Walking lip | Deep clay | Moss |
|---|---|---|---|
| ![brick](tiles/brick/color.webp) | ![ochre](tiles/ochre/color.webp) | ![oxblood](tiles/oxblood/color.webp) | ![moss](tiles/moss/color.webp) |
| **Wood** | **Rope** | **Berry** | **Giant skin** |
| ![wood](tiles/wood/color.webp) | ![rope](tiles/rope/color.webp) | ![berry](tiles/berry/color.webp) | ![skin](tiles/skin/color.webp) |
| **Cargo** | **Eye** | **Iris decal** | **Dish** |
| ![mass](tiles/mass/color.webp) | ![eye](tiles/eye/color.webp) | ![iris](tiles/iris/color.webp) | ![copper](tiles/copper/color.webp) |
| **Shore stone** | **Amber jelly** | **Water height** | **Foam opacity** |
| ![shorestone](tiles/shorestone/color.webp) | ![jelly](tiles/jelly/color.webp) | ![water](tiles/water/height.webp) | ![foam](tiles/foam/opacity.webp) |

## Three.js handoff

Start with one 1024 × 1024 tile per three world units. Repeat both axes for triplanar projection. Use sRGB for color and skies. Read height, opacity and roughness as linear data. Load selected maps only. The source PNGs are masters.

- **[Clay Canyon](../look-1/L1.png).** Sculpt the bands and scatter the moss in code. Use brick, ochre and oxblood independently. Wood and rope run vertically. Apply rope to individual strands before twisting. Use skin for the big walker and berry for the little growths.
- **[Inside the Rock](../look-1/L5.png).** Darken the same clays in the wet recesses. Multiply roughness down near water and add the daylight shaft in the scene so the moving eye can block it. Project the iris once on the eye using a circular mask of radius 0.48 in centered UV units. Keep the glint dynamic. Sample mass in local space and anchor the purple spots to its deformation as clay comes and goes.
- **[Night shore](../look-1/L7.png).** Use shorestone on the banks, cup and hanging ledge. Use jelly with warm emission and transmission on the stalks and giant. Animate two water height samples at different scales and speeds, with foam opacity confined to the contact line. Let the cup and three bulbs brighten on delivery.

Alternates include plain basalt, russet hide, diagonal rope, horizontal wood and pre-banded strata. Reserve strata for distant terrain where the repeated pattern is less obvious.

## Skies

Repeat horizontally and clamp vertically. Add the dim moon separately. Each processed panorama is 2016 × 672.

![Canyon sky](tiles/sky-canyon.webp)
![Shore sky](tiles/sky-shore.webp)

## Rebuild

Run `node bake.mjs` here with Node 20+ and ImageMagick 6 with WebP support. Pass material names to process a subset. `NORMALS=1 node bake.mjs brick` also emits a tangent-space normal for preview.

The bake overlaps opposite edges with cosine weights before deriving detail. Height is an estimate from local brightness differences, white high. Unlike measured scans, pigment can affect it. Keep relief subtle. Roughness maps are starting estimates for wettable surfaces. Set wetness by location in the scene. The iris is a single decal, foam is an opacity mask and water is a height field.
