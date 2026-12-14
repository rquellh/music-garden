<h1 align="center">Music Garden</h1>
<h3 align="center">Plant a seed, and listen to it grow</h3>
<p align="center">
  A glowing night garden on a floating island that plays itself, in your browser, on a phone or a desktop.
  <br />
  <a href="https://rquellh.github.io/music-garden/">Start planting</a>
  ·
  <a href="#about">About</a>
  ·
  <a href="#the-seeds">The seeds</a>
  ·
  <a href="#the-lands">The lands</a>
  ·
  <a href="#in-the-garden">In the garden</a>
  ·
  <a href="#the-music">The music</a>
  ·
  <a href="DEVELOPING.md">Developing</a>
</p>

<p align="center">
  <img src="docs/images/meadow.jpg" alt="A floating grassy island at dusk, with a twisting vine hung with glowing berries, a clump of reeds with lit cattails, glowing bell flowers, and a soft mint cushion of moss. A seed tray sits at the bottom of the screen.">
</p>

## About

The island starts out bare. Pick a seed, tap the grass, and something grows there: a bell flower,
a cushion of moss, a clump of reeds. Each plant plays a short phrase of its own, over and over, and
together they turn into a piece of music that nobody wrote.

There's no way to lose and nothing to hurry for. Plant a few things, drag the island around to look
at them, and leave it playing while you do something else.

## The seeds

Every plant has its own instrument, and its own glow.

- **Bell flower**: soft, struck bells.
- **Moss pad**: slow chords that breathe in and out.
- **Pulse reed**: plucked patterns with a puff of breath.
- **Root drum**: a cluster of mushrooms that thump like a felt mallet on a deep drum.
- **Firefly vine**: high sparkles, and a few sparks thrown off with them.
- **Glass chime**: long-ringing glass, from the Crystal hollow.
- **Geode hum**: a warm low drone, from the Crystal hollow.
- **Moon cactus**: a hollow wooden mallet, from the Moon dunes.
- **Wind lily**: a breathy flute, from the Moon dunes.

Tap a plant to mute it, give it a new tune, or pull it up. Up to sixteen grow at once. Plant a
seventeenth and the oldest makes room.

## The lands

As your plants grow up, they fill the bloom meter, the slim arc above the seeds. Different plants fill it
faster than more of the same, and plants whose notes land together are joined by threads of light.
When it's full, a path opens to the next land. Your seeds come with you.

- **Twilight meadow**: a mossy island where the first seeds take root.
- **Crystal hollow**: frosted moss and ringing glass under a cold blue sky, in a minor key.
- **Moon dunes**: silver sand, a low warm moon, and wind through tall lilies.

<p align="center">
  <img src="docs/images/crystal-hollow.jpg" alt="The Crystal hollow: a blue island fringed with crystals, with two driftwood chimes hung with glass prisms, split-open geodes full of glowing teal crystals, and a cushion of moss." width="49%">
  <img src="docs/images/moon-dunes.jpg" alt="The Moon dunes: a rippled sandy island under a low moon, with glowing white lilies, ribbed cacti with pink flowers, and a clump of reeds." width="49%">
</p>

Every land starts bare. Your plants aren't kept between visits, but the lands you've reached and the seeds you carry are.

## In the garden

Everything but the seeds is tucked away, so there's not much on the screen. You can:

- **Plant.** Pick a seed in the tray, then tap the island. The first tap starts the sound.
- **Look around.** Drag to turn the island, and pinch or scroll to come closer. Leave it alone and it turns slowly by itself.
- **Change a plant.** Tap it to mute it, reseed it with a new tune, or remove it.
- **Open the ⋯ menu.** It has play and pause, undo, the tempo, the time of day (from dusk to deep night), mute, the lands you've reached, and a button to clear the garden.

<p align="center">
  <img src="docs/images/phone.jpg" alt="On a phone: a mushroom cluster, a vine, bell flowers and moss on the island, with the bloom arc above the seed tray in mint, gold and coral." width="32%">
  <img src="docs/images/sheet.jpg" alt="The ⋯ menu open on a phone: Twilight meadow, 0% in bloom, with Pause and Undo plant buttons, tempo and time of day sliders, a mute switch, the three lands, and Clear garden." width="32%">
</p>

## The music

Nothing is recorded. Every note is played live in your browser, from a phrase each plant grows out
of its own seed. Every melodic note is in the land's pentatonic scale, so whatever you plant, it never clashes:
C major in the meadow, A minor in the crystal hollow, and D major in the dunes. When you change
lands, the whole garden drifts into the new key.

## What is drawn

Everything you see is drawn by code as you play: the island, every blade of grass, the plants and
how they grow, the sky and the fireflies. No two plants of the same seed grow quite alike.

## Developing

The site is TypeScript, three.js and Tone.js. [DEVELOPING.md](DEVELOPING.md) covers running it on
your own machine and the tests.

## License

The code is under the [Apache License 2.0](LICENSE).
