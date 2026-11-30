# Crane texture prompts

Artwork for the crane, which is currently plain colours with no textures.

There are three kinds of image:
- **Panels (P1–P5)**: one image per surface, at that surface's exact proportions, mapped straight on (no cropping).
- **Sticker sheet (S1)**: small items on black, auto-cropped.
- **Materials (M1)**: seamless swatches.

Save them in `textures/crane/` with the file names given below.

## Style block (paste in front of every prompt)

```text
Style: cute Japanese arcade "Hoshizora Crane" (hoshizora = starry sky). Clean flat vector print art, like a
printed vinyl wrap on a real arcade cabinet. Crisp edges, no gradients except where stated, no drop shadows,
no 3D, no perspective, no mockup, no lighting or reflections baked in, no texture noise. Fills the whole frame
edge to edge, no border, no margin. Palette only: sunflower yellow #FFC40A (base), warm orange #FF8A1C,
cream #FFF2D6, pale butter #FFE7A8, brown text #8A3A12.
```

## Panels

Each panel's base is flat #FFC40A, so it blends into the yellow body around it.

**P1 · Marquee sign, front** · `marquee-front.png` · **4.6 : 1** (e.g. 2300 × 500) · backlit
```text
A wide backlit sign panel. Cream #FFF2D6 background. Left: one large four-point sparkle in orange with two tiny
ones beside it. Centre: the words "Hoshizora" and "Crane" on two lines, a heavy rounded bold italic typeface in
brown #8A3A12, "Crane" indented to the right under "Hoshizora", text filling about 60% of the height.
Bottom right: a small Mount Fuji in orange with a white snowcap. Along the bottom edge: an orange wave that
sweeps up towards the right, covering the bottom 15–25%.
```

**P2 · Marquee, side** · `marquee-side.png` · **2.5 : 1** (e.g. 2000 × 800)
```text
Flat sunflower yellow #FFC40A panel. A wide cream wave band crossing from the lower left to the middle right,
about 20% of the height thick. Upper right: one four-point cream sparkle. Nothing else, no text.
```

**P3 · Lower body, front** · `lower-front.png` · **1.26 : 1** (e.g. 1900 × 1500)
```text
Flat sunflower yellow #FFC40A panel, mostly empty. Decoration only in these places:
- a soft cream wave band running across the full width at about 70–82% of the height, gently rising to the
  left, with a thinner pale butter #FFE7A8 wave just below it;
- two cream four-point sparkles (one large, one small) in the left 12% at about 45–55% height;
- two cream sparkles (one medium, one small) at about 65% across and 40% height.
Leave the top 30% completely plain yellow, and the area from 18% to 62% across and 40% to 90% down plain
too (a prize door covers it). No text, no logos.
```

**P4 · Lower body, side** · `lower-side.png` · **0.87 : 1** (e.g. 1300 × 1500)
```text
Flat sunflower yellow #FFC40A panel. A cream wave band about 10% of the height thick crossing at around 55%
height, rising from left to right, with a thinner pale butter wave just below it. A large cream four-point
sparkle at the upper right (about 78% across, 12% down) and a small one below and left of it. Bottom right
corner: a ventilation grille of eight horizontal black slots with rounded ends, about 28% of the width.
Leave the upper left 55% × 45% plain yellow (instruction cards go there). No text.
```

**P5 · Prize door** · `prize-door.png` · **1.09 : 1** (e.g. 1100 × 1000)
```text
A square-ish flap door. Background a vertical gradient from warm orange #D9791F at the top to deep orange
#9C4A12 at the bottom, with soft rounded inner corners. Centre: "PRIZE" above "OUT" in a heavy rounded bold
sans-serif in cream #FFF2D6, a small cream down-chevron below. No border.
```

## S1 · Sticker sheet · `stickers.png` · 1536 × 1024

Black background, so each item can be cut out automatically.

```text
A flat sticker sheet on a pure black #000000 background. Every item separate, with at least 40 px of black
between items and around the edges, laid out in a tidy grid, front-on, no shadows, no mockup.
1. "How to Play / 遊び方" card, 16:9.5: cream card with rounded corners and an orange title bar;
   three numbered steps with simple orange line icons: coin "コインを入れる / Insert coin", joystick
   "レバーで動かす / Move the claw", gift "景品をゲット! / Win a prize!".
2. "Caution / ご注意" card, same size: cream card, yellow-orange title bar with a warning triangle; three
   rows with round red-outlined prohibition icons: "機械をゆすらないでください / Do not shake the machine",
   "中に手を入れないでください / Do not put your hand inside", "景品の交換はできません / No prize exchange".
3. A small LCD screen, 8:3: deep blue with "1 PLAY ¥100" in pale blue segmented digits.
4. Kawaii die-cut stickers, each with a thick white outline: orange paw print, pink paw print, shiba dog
   face, white polar bear face with an orange scarf, white bunny face, penguin face, yellow star, orange
   shooting star, lilac Mount Fuji with a snowcap.
```

## M1 · Materials · one square image each, 1024 × 1024, seamless and tileable

```text
A seamless tileable texture, perfectly flat and evenly lit, viewed straight on, filling the frame, no
objects, no vignette, no text:
```
Then add one of:
- `mat-yellow.png`: `glossy sunflower-yellow #FFC40A powder-coated sheet metal, very fine orange-peel texture`
- `mat-alu.png`: `brushed aluminium, fine horizontal grain, light grey`
- `mat-interior.png`: `dark charcoal grey matte painted metal, faint fine speckle`
- `fur-white.png`: `short-pile white plush toy fur, close-up, soft fibres`
- `fur-grey.png`: `short-pile grey plush toy fur, close-up, soft fibres`
- `fur-orange.png`: `short-pile orange plush toy fur, close-up, soft fibres`

## Tips

- If the generator can't output an exact ratio, go a little wider or taller and I'll crop to the centre.
- If text comes out misspelled, ask for the panel without text; I can typeset "Hoshizora Crane" and
  "PRIZE OUT" myself.
