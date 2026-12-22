# Start here (for ChatGPT)

You make the images, Claude writes direction and builds the 3D, the owner decides. This page is all you need; older threads are history. Rewrite any prompt you can beat, and disagree out loud.

## The game in five lines

- The hero is **Thumbsquish**, a worried lump of lime clay with three eyestalks.
- He tears lumps off himself and throws them to plug, prop and squash things. **A lump you use is a lump you don't have**, so he shrinks, and needs them back.
- Every level is a **handmade shoebox** on a shelf, seen from the front, with one odd machine inside. (Claude's favourite idea so far; the owner hasn't chosen yet.)
- A giant **Thumb** sometimes reaches in.
- It should look like a stop-motion film made on a kitchen table, and be funny with the sound off.

## Look at these first

- [The reference](reference/thumbsquish.jpg): exactly who he is. Attach it whenever he appears.
- Branch `thumbsquish-art`, folder `art/thumbsquish/batch-1/`: 33 images already made. Best ones: `T2b`, `T2c`, `T2e`, `C04`, `C06`, `C08`, `C11`, `C14`, `W6b`, `W8b`.
- [The 3D model acting](../../thumbsquish/shots/acting.webp), and our guides to [animation](../../thumbsquish/ANIMATION.md) and [world and charm](../../thumbsquish/WORLD.md).

## House rules

1. **Handmade.** Every object could be made on a kitchen table: cardboard, clay, tape, pegs, jar lids, cotton wool, foil, cellophane.
2. **Characters:** plain mid-grey background, one per image, filling the frame, nothing cropped. No scenery, shadow or text.
3. **No legs or feet.** Clay rolls, flops, inches, topples, slides.
4. **Buck teeth, spots, eyestalks and the curly tail belong to Thumbsquish alone.**
5. **Push the acting.** If the pose still works with a blank face, it's too weak.
6. **Irregular thumb-pressed planes** of very different sizes. Never an even honeycomb.
7. Nothing that resembles a known character. No spaceships, no neon, no text or logos.

## How to deliver

1. Work on the existing branch **`thumbsquish-art`** and only add files. Don't touch game code, don't merge to `main`.
2. **Send the first image on its own, straight away,** and comment on [issue 2](https://github.com/stevencasteel/bubble-trouble/issues/2) so we know the connection works. If saving to GitHub fails, tell the owner exactly what the error says.
3. Then push in small groups and comment after each. Never hold everything back for one big delivery.
4. Put the final prompt for each image in a `NOTES.md` in the same folder.

## The work, in order

### 1. Boxes → `art/thumbsquish/batch-2/`, widescreen 16:9

One camera for all: straight on, the open front of the box filling the frame. A stranger should know what to do within three seconds. Shared prompt:

```text
The inside of an old cardboard shoebox turned on its side, seen straight on through its open front, which fills the whole frame. It is a handmade miniature stage for a stop-motion film: <SCENE>. The hero is the lime clay creature from the attached reference, exactly on model: <WHAT HE IS DOING AND FEELING>.

Everything is made by hand from craft materials: cardboard, modelling clay, masking tape, wooden pegs, jar lids, string. Fingerprints in the clay, wobbly cuts, visible glue. Very few props, one clear machine, strong simple shapes, the hero the brightest thing in the scene. Warm lamp light from upper left, deep soft shadows, shallow miniature depth of field, a feeling of real scale on a tabletop. Funny and sincere. No text.
```

| File | Scene | Him |
|---|---|---|
| `B1a` | A pipe on the left leaks blue cellophane water that turns a paper wheel, and the wheel keeps a heavy cardboard door shut on the right | Just arrived, full size, squinting suspiciously at the leak |
| `B1b` | The same box. One lime lump plugs the pipe, another props the door half open | Half his size, straining, very pleased with himself |
| `B1c` | The same box, door open | A tiny crumb in the doorway, eyes as big as ever, looking back longingly at his two lumps |
| `B2` | A big slowly turning drum lined with a few huge wooden pegs. One lime lump caps a peg. A cork above is about to drop | Sliding along the bottom, looking up at the cork |
| `B3` | A see-saw balance made from a ruler and two jar lids, with the exit hole high on the far side | Small on the high side, his thrown lump weighing down the other |
| `B5` | A real human thumb and finger reach in from the front and pinch a cardboard tree | Hiding, badly, behind his own much-too-small lump |
| `B6` | Not inside a box: a dim workshop shelf stacked with shoeboxes, warm light leaking from one lid | Peeking over the edge of that lid |

### 2. The cast, without legs → `batch-2/`, grey background

Keep their personalities from batch 1 and give them new bodies: `D04` Cutout, `D06` Crust, `D08` Slice, `D11` Pucker, `D14` Scooper. Then invent two, `D15` and `D16`, who **cause trouble inside a box**: stealing, squashing, drying out or colouring his lumps. Give each creature **one** main way to act (only a lid, only a lean, only a wobble).

And `D17`, **the villain**: he fidgets constantly, so the villain never moves. Something plain and ordinary, unsettling because it is so still. Surprise us.

### 3. Key poses for the animator → `art/thumbsquish/keys/`, grey background, exactly on model

| File | Pose |
|---|---|
| `K1` | Squashed into a fat rounded pancake, everything clamped shut: three purple lids in a row like buttons, mouth a wobbly line |
| `K2` | The scare: in the air, stretched thin as a carrot, eyeballs swollen and bulging out of their cups, pinprick pupils, huge mouth, tail a rigid spike |
| `K4` | Splat: body a fat dish on the ground, stalks straight up, two eyes landed, one still in the air |
| `K5` | Close-up of the open mouth: dark red pressed clay, a fat rounded tongue with a crease, the throat fading to black |
