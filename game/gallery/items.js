// Everything in the gallery. [id, title, what it is, { ref: pictures it came from, said: what the owner has already said about it }]
// An id is also the name of its film (clips/), its sound (sound/) or its picture (ref/), and the key its comment is kept under: never change one.
const SECTIONS = [
  ['tunes', 'New: climbing music, three ways', 'sound', [
    ['tune-jig', 'The jig', 'Folk and Celtic. Tin whistle, fiddle, plucked strings and a hand drum.', { said: 'Something catchier. Transform it into more folk and Celtic ideas.' }],
    ['tune-air', 'The long view', 'New Age. The same tune slowed down, with thumb piano, a low whistle and warm air.', { said: 'New Age ideas. Really play with the melodies more.' }],
    ['tune-kitchen', 'The kitchen', 'Folktronica. Buckets, tins, pans, bottles and small voices pile up on the same tune.', { said: 'More folktronica, with all the banging of pans and tins, all the extra layers.' }],
  ]],
  ['moves', 'Thumbsquish moves', 'clip', [
    ['hero-run', 'Run', 'He gallops on his hands. No legs, no walk cycle.', { ref: ['T1b', 'original'] }],
    ['hero-idle', 'Standing about', 'What he does when you leave him alone.', { ref: ['T1a'] }],
    ['hero-jump', 'Jump', 'Quick and a bit sticky.', {}],
    ['hero-spring', 'Spring', 'Press flat, then jump. This is one of the two ways to bounce high; the sponge is the other.', { said: 'I think I bounced high somehow, maybe using a piece of me as a spring boost? I like that idea.' }],
    ['hero-press', 'Press flat and crawl', 'Fits under things and sticks to things.', { ref: ['K1', 'T2b'] }],
    ['hero-slam', 'Slam', 'Press in mid-air.', {}],
    ['hero-throw', 'Tear and throw', 'Each throw is a pinch of himself.', { ref: ['T2c'], said: 'I like how the thrown pieces of you look when thrown and splatted.' }],
    ['hero-call', 'Call the pieces back', 'They hop home and he swallows them.', { said: 'I really love the combo of egg throwing and call back of your pieces.' }],
    ['hero-sizes', 'Five sizes', 'From whole to one last pinch. His eyes hardly shrink.', { ref: ['T2e'] }],
    ['hero-small', 'The small one', 'All that is left of him, on the move.', { ref: ['T2e'], said: 'I like “little mario”, the damaged small version of yourself. Very cute.' }],
    ['hero-ow', 'Ow!', 'The wire takes a pinch off him.', { ref: ['T2a', 'K2'], said: 'The little “ow!” very cute.' }],
    ['hero-splat', 'A long fall', 'Flat, a look at you, and he peels himself off.', { ref: ['K4'] }],
  ]],
  ['acting', 'Thumbsquish acts', 'clip', [
    ['act-asleep', 'Asleep', '', {}], ['act-wake', 'Waking up', 'One eye after the other.', { ref: ['K4'] }], ['act-wonder', 'Wonder', 'Looking up at something he wants.', {}], ['act-peek', 'Peeking', '', { ref: ['T2b'] }], ['act-cheer', 'Cheering', '', { ref: ['T2d'] }],
    ['act-sad', 'Sad', '', { ref: ['T2e'] }], ['act-effort', 'Straining', '', { ref: ['T2c'] }], ['act-pretend', 'Pretending to be an ornament', '', {}], ['act-thumb', 'The thumb is coming', '', { ref: ['W5'] }], ['act-squished', 'Squished, and happy', 'The last picture of the game.', { ref: ['K4'] }],
  ]],
  ['others', 'The others', 'clip', [
    ['crust-need', 'Crust, waiting', 'Dried out, cracked and grumpy.', { ref: ['C06', 'defensive-snarl'], said: 'I really like the rock guy who we put ourself in his forehead.' }],
    ['crust-ask', 'Crust asks', 'He looks away while his hand does the asking.', { ref: ['C06'] }],
    ['crust-glad', 'Crust, mended', '', { ref: ['C06'] }],
    ['crust-give', 'Giving Crust a piece of you', 'Your throw, as it happens while you play.', {}],
    ['cutout-need', 'Cutout, waiting', 'A flat sheet with a star cut out of it.', { ref: ['C04'], said: 'I don’t like the flat guy we put a star into, but he is animated very well.' }],
    ['cutout-ask', 'Cutout asks', '', { ref: ['C04'] }], ['cutout-glad', 'Cutout, mended', '', { ref: ['C04'] }],
    ['slice-need', 'Slice, waiting', 'Cut in half, and cheerful about it.', { ref: ['C08', 'nervous-grin'] }], ['slice-ask', 'Slice asks', '', { ref: ['C08'] }], ['slice-glad', 'Slice, mended', '', { ref: ['C08'] }],
    ['finial', 'The white one', 'She never moves, and leaves white glaze where she stood.', { said: 'I like the white paint thinner thing, very ominous and executed well, but we won’t use a pawn piece.' }],
  ]],
  ['play', 'Things to play with', 'clip', [
    ['plate', 'The dish and the lift', 'Leave a piece on the dish and the step stays up.', { ref: ['W7'], said: 'I liked standing on the plate to lift a platform.' }],
    ['step', 'A piece of you as a step', 'Thrown up, it holds on to the wall.', { ref: ['W3'] }],
    ['ridge', 'Pulling a ridge', 'Run and press on wet clay and the ground rises under you.', { ref: ['W1'] }],
    ['sponge', 'The sponge', 'Bounces you high. Higher if you hold jump.', {}],
    ['wire', 'The cutting wire', '', {}], ['fall', 'The slip fall', 'Liquid clay that drags you down.', {}],
    ['tools', 'Tools stuck in the clay', 'The brush, the rib and other things left behind.', { ref: ['W4'] }],
    ['label', 'The paper label', 'Your checkpoint. He stamps it.', {}],
    ['moth', 'The pale moth', 'It sits where you should go next.', { said: 'I like the little butterfly flying around.' }],
    ['water', 'The water inside', 'Only his eyes stay above it.', {}],
  ]],
  ['places', 'Places', 'clip', [
    ['place-whole', 'The whole pot', 'The world so far, all the way round.', { ref: ['W1', 'W3'], said: 'I don’t like being in the human world and the pottery theme. I like the tilt shift.' }],
    ['place-front', 'The front', 'Where you start.', {}], ['place-handle', 'The handle side', '', {}], ['place-dry', 'The dry side', 'Everything gives way here.', {}], ['place-slip', 'The wet side', '', {}],
    ['place-inside', 'Inside', 'Dark, with an echo.', { ref: ['W2', 'W8'], said: 'I like the music and stuff changing inside the pot area. Very cool and very vibey.' }],
    ['place-moon', 'The moonbeam', '', {}], ['place-neck', 'The neck', '', {}], ['place-under', 'Under the wheel', '', {}], ['place-shelf', 'The top shelf', '', {}],
  ]],
  ['drawings', 'Drawings on the wall', 'clip', [
    ['draw-goat', 'The goats', 'They leap when you run.', { said: 'I like your little animated doodles on the wall. Very polished and great animations.' }], ['draw-herd', 'The herd', '', {}], ['draw-fish', 'Fish', '', {}], ['draw-birds', 'Birds', '', {}], ['draw-runner', 'The runner', '', {}], ['draw-hands', 'Hands', '', {}],
    ['draw-making', 'Being made', 'A small lump gets three eyes.', {}], ['draw-forgotten', 'Left behind', '', {}], ['draw-shelf', 'The finished ones', '', {}], ['draw-wheel', 'The wheel', '', {}], ['draw-friends', 'Three friends', '', {}], ['draw-finial', 'Her', 'Never in the one you are looking at.', {}], ['draw-night', 'Moons', '', {}],
  ]],
  ['signs', 'Drawings that teach a move', 'clip', [
    ['sign-run', 'Run', '', {}], ['sign-jump', 'Jump', '', {}], ['sign-press', 'Press', '', {}], ['sign-crawl', 'Crawl', '', {}], ['sign-spring', 'Spring', '', {}], ['sign-slam', 'Slam', '', {}], ['sign-throwUp', 'Throw a step', '', {}], ['sign-call', 'Call back', '', {}], ['sign-plate', 'The dish', '', {}], ['sign-gift', 'Give a piece', '', {}], ['sign-pull', 'Pull a ridge', '', {}], ['sign-wire', 'Mind the wire', '', {}], ['sign-where', 'Where this hole comes out', '', {}],
  ]],
  ['memories', 'Hidden thumbprint memories', 'clip', [
    ['memory-maker', 'How he was made', '', {}], ['memory-sun', 'Every evening', '', {}], ['memory-cat', 'The cat', '', {}], ['memory-balloon', 'The balloon', '', {}], ['memory-snail', 'The snail', '', {}], ['memory-flower', 'The flower', '', {}], ['memory-hedgehog', 'The hedgehog', '', {}], ['memory-whale', 'The whale', '', {}], ['memory-snowman', 'The snowman', '', {}], ['memory-bag', 'The bag', '', {}], ['memory-clock', 'Birthdays', '', {}], ['memory-moon', 'Keeping watch', '', {}], ['memory-called', 'The last evening', '', {}],
  ]],
  ['story', 'Story scenes', 'clip', [
    ['story-wake', 'Waking on the wheel', '', {}], ['story-lookup', 'So far up', '', {}], ['story-outline', 'Three empty outlines', '', {}], ['story-gift-crust', 'Crust’s gift', '', { ref: ['C06'] }], ['story-gift-cutout', 'Cutout’s gift', '', { ref: ['C04'] }], ['story-gift-slice', 'Slice’s gift', '', { ref: ['C08'] }], ['story-finished', 'Glazed white', 'What happens when you touch her.', {}], ['story-pedal', 'One, two, three on the pedal', '', {}], ['story-rise', 'The pot rises', '', { ref: ['W1'] }], ['story-wobble', 'She wobbles', '', {}], ['story-shelf', 'Among the finished ones', '', {}], ['story-mirror', 'He sees himself', '', {}], ['story-lookback', 'Looking back', '', {}], ['story-thumb', 'The thumb', '', { ref: ['W5'] }], ['story-squish', 'Squish', '', { ref: ['W5', 'K4'] }], ['story-end', 'The end', '', {}],
  ]],
  ['music', 'Music', 'sound', [
    ['music-climb', 'Climbing', 'The main waltz, played on clay instruments.', { said: 'I like your music and sound fx. The new music makes me feel something too.' }], ['music-climb-friends', 'Climbing, with friends', 'Each friend adds a player.', {}], ['music-inside', 'Inside', 'Slow, deep, with a long echo.', { said: 'I like the music and EQ changing inside the pot area.' }], ['music-radio', 'The radio at the start', '', {}], ['music-rise', 'The pot rises', '', {}], ['music-shelf', 'The shelf', 'A music box.', {}], ['music-end', 'The end', '', {}], ['music-lullaby', 'The lullaby', 'Whole only once you find every thumbprint.', {}],
  ]],
  ['sounds', 'Sounds', 'sound', [
    ['sound-ow', 'Ow!', '', { said: 'The little “ow!” very cute.' }], ['sound-voice', 'His voice', 'Asking, oh, yay, hmm, eep, wow, straining, sad.', {}], ['sound-jump', 'Jump, spring, sponge', '', {}], ['sound-land', 'Landing, slam, splat, peeling off', '', {}], ['sound-throw', 'Tear, throw, stick', '', {}], ['sound-call', 'Call back and swallow', '', {}], ['sound-world', 'The world', 'Dish, wire, cracks, crumbling, water, a hole.', {}], ['sound-china', 'The white one rings', '', {}], ['sound-friends', 'Crust, Cutout and Slice', '', {}],
  ]],
  ['ref-hero', 'Reference: Thumbsquish', 'ref', [
    ['original', 'The original picture', '', {}], ['T1a', 'Front', '', {}], ['T1b', 'Side', '', {}], ['T1c', 'Back', '', {}], ['T2a', 'Startled', '', {}], ['T2b', 'Sly', '', {}], ['T2c', 'Tearing a piece off', '', {}], ['T2d', 'Triumph', '', {}], ['T2e', 'Only a crumb left', '', {}],
    ['K1', 'Winding up', '', {}], ['K2', 'The scream', '', {}], ['K3', 'The hang', '', {}], ['K4', 'The splat', '', {}], ['K5', 'His mouth', '', {}],
  ]],
  ['ref-cast', 'Reference: other characters', 'ref', [
    ['C02', 'Slab', 'You kept this one.', {}], ['C05b', 'Marble', 'You kept this one.', {}], ['C07', 'Crumbs', 'You kept this one.', {}], ['C09', 'Armature', 'You kept this one.', {}], ['C10', 'Glaze', 'You kept only the face.', {}], ['C13', 'Pleat', 'You kept only the face.', {}],
    ['sideways-glance', 'Sideways glance', 'Kept for the acting only.', {}], ['nervous-grin', 'Nervous grin', 'Kept for the acting only.', {}], ['defensive-snarl', 'Defensive snarl', 'Kept for the acting only.', {}],
    ['C06', 'Crust', 'Taken out of the art folder, but the rock guy in the game came from it.', {}], ['C04', 'Cutout', 'Taken out of the art folder. The flat guy came from it.', {}], ['C08', 'Slice', 'Taken out of the art folder. Slice in the game came from it.', {}],
  ]],
  ['ref-world', 'Reference: worlds', 'ref', [
    ['W1', 'The wheel', '', {}], ['W2', 'The cutaway', '', {}], ['W3', 'The climb', '', {}], ['W4', 'Bench country', '', {}], ['W5', 'The thumb', '', {}], ['W6', 'Shoebox theatre', '', {}], ['W6b', 'Shoebox theatre, second one', '', {}], ['W7', 'The scales', '', {}], ['W8', 'The spiked barrel', '', {}],
  ]],
];
