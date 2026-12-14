/**
 * The page: builds the world and the garden, wires the controls, starts the sound on the first tap (on the island, the
 * tray or the More button: the browser plays sound only after one), and runs the loop.
 */
import { Vector3 } from 'three';
import { createGame } from './game/game.ts';
import type { Game } from './game/game.ts';
import { reduced } from './math.ts';
import type { Listener, Sound } from './music/transport.ts';
import { find } from './must.ts';
import { MAX_PLANTS, TYPES } from './plants/catalog.ts';
import { Garden } from './plants/garden.ts';
import { prewarmWhenIdle } from './plants/prewarm.ts';
import { gardenReport } from './report.ts';
import type { Burst, Plant, PlantType } from './types.ts';
import { setupJourney, showBloomColours } from './ui/journey.ts';
import { setupPointer } from './ui/pointer.ts';
import { closePopover, openPopover, placePopover, setupPopover, showMuted } from './ui/popover.ts';
import {
  closeSheet,
  isSheetOpen,
  setupSheet,
  sheetValues,
  showPlants,
  showPlaying,
  showTimeOfDay,
} from './ui/sheet.ts';
import { toast } from './ui/toast.ts';
import { setupTray, showSeed } from './ui/tray.ts';
import { createBloomFx } from './world/bloomfx.ts';
import { addFireflies, createBurst } from './world/fireflies.ts';
import { createIsland, islandRadius, topHeight } from './world/island.ts';
import type { Island } from './world/island.ts';
import { createLandLook } from './world/land.ts';
import { addLights } from './world/lights.ts';
import type { Lights } from './world/lights.ts';
import { createGovernor, startTier } from './world/quality.ts';
import { addRings } from './world/rings.ts';
import type { Rings } from './world/rings.ts';
import { addRocks } from './world/rocks.ts';
import { TIME } from './world/shared.ts';
import { addSky } from './world/sky.ts';
import type { Stage } from './world/stage.ts';
import { applyTimeOfDay, timeOfDay } from './world/timeOfDay.ts';

interface World {
  lights: Lights;
  island: Island;
  burst: Burst;
  updateRocks: (dt: number, t: number) => void;
  rings: Rings;
}

/** Everything around the plants, added in the prototype's order. */
function buildWorld(stage: Stage): World {
  const { scene } = stage;
  addSky(scene);
  const lights = addLights(scene);
  const island = createIsland();
  scene.add(island.group);
  addFireflies(scene, stage.pointScale, stage.dpr);
  const burst = createBurst(scene, stage.pointScale);
  const updateRocks = addRocks(scene);
  const rings = addRings(scene);
  return { lights, island, burst, updateRocks, rings };
}

/** Which plant is selected, with its popover and ring. */
class Selection {
  plant: Plant | null = null;
  readonly #stage: Stage;
  readonly #ring: Rings['selected'];

  constructor(stage: Stage, rings: Rings) {
    this.#stage = stage;
    this.#ring = rings.selected;
  }

  select(p: Plant): void {
    this.plant = p;
    openPopover(p);
    this.#ring.visible = true;
    this.place();
  }

  deselect(): void {
    this.plant = null;
    closePopover();
    this.#ring.visible = false;
  }

  /** Keeps the popover and ring on the selected plant. */
  place(): void {
    const p = this.plant;
    if (!p) {
      return;
    }
    placePopover(p, this.#stage.camera);
    this.#ring.position.set(p.x, p.group.position.y + 0.04, p.z);
  }
}

/** The app's moving parts, as the controls need them. */
interface Parts {
  stage: Stage;
  world: World;
  garden: Garden;
  sound: Sound;
  selection: Selection;
}

/** The sound starting, while it does: a second tap meanwhile waits for the same start. */
let beginning: Promise<void> | null = null;

/**
 * Starts the sound, if it has not started. Call it straight from the tap's own event, before anything is awaited, so
 * that the browser counts the tap as the user's activation and lets the audio start.
 */
function begin(sound: Sound): Promise<void> {
  if (sound.started()) {
    return Promise.resolve();
  }
  beginning ??= (async () => {
    if (await sound.begin(sheetValues.tempo(), sheetValues.volume())) {
      showPlaying(true);
    } else {
      toast('Audio could not start');
    }
    beginning = null;
  })();
  return beginning;
}

/** Planting where tapped, and choosing what grows here. */
interface Planting {
  plantAt: (x: number, z: number) => void;
  /** The seeds that grow here changed; the chosen one goes back to the bell flower if it is not among them. */
  seedsChanged: (types: ReadonlyArray<PlantType>) => void;
}

/** Seeds: choosing one, and planting it where tapped or, from the keyboard, somewhere open. */
function setupPlanting({ world, garden, sound }: Parts, planted: () => void): Planting {
  let seedType: PlantType = 'bell';
  function setSeed(type: PlantType): void {
    seedType = type;
    showSeed(type);
    world.rings.hover.material.color.setHex(TYPES[type].color);
  }
  function plantAt(x: number, z: number, fromKeyboard: boolean): void {
    if (!garden.freeSpot(x, z, 0.5)) {
      toast('Too close to another plant');
      return;
    }
    if (!sound.started()) {
      void begin(sound);
    }
    garden.createPlant(seedType, x, z, (Math.random() * 1e9) | 0, 0);
    world.burst.spawn(
      new Vector3(x, topHeight(x, z) + 0.1, z),
      TYPES[seedType].color,
      18,
      0.9,
      0.5,
    );
    if (garden.plants.length >= MAX_PLANTS) {
      toast('The garden is full: each new seed replaces the oldest');
    } else if (fromKeyboard) {
      toast(`${TYPES[seedType].name} planted`);
    }
    planted();
  }
  function plantRandom(): void {
    for (let k = 0; k < 60; k++) {
      const th = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * islandRadius(th) * 0.8;
      const x = Math.cos(th) * r;
      const z = Math.sin(th) * r;
      if (garden.freeSpot(x, z, 0.7)) {
        plantAt(x, z, true);
        return;
      }
    }
    toast('No open spot left');
  }
  setupTray((type, fromKeyboard) => {
    if (!sound.started()) {
      void begin(sound);
    }
    setSeed(type);
    if (fromKeyboard) {
      plantRandom();
    }
  });
  setSeed('bell');
  return {
    plantAt: (x, z) => plantAt(x, z, false),
    seedsChanged: (types) => {
      if (!types.includes(seedType)) {
        setSeed('bell');
      }
    },
  };
}

function setupControls({ stage, world, garden, sound, selection }: Parts): void {
  setupPopover(() => selection.plant, {
    mute: (p) => {
      garden.setMuted(p, !p.muted);
      showMuted(p.muted);
    },
    reseed: (p) => {
      garden.reseed(p);
      toast('New phrase');
    },
    remove: (p) => garden.removePlant(p),
  });
  setupSheet({
    opened: () => {
      if (!sound.started()) {
        void begin(sound);
      }
      selection.deselect();
    },
    play: () => {
      if (sound.started()) {
        showPlaying(sound.togglePlay());
      } else {
        void begin(sound);
      }
    },
    tempo: (bpm) => sound.setTempo(bpm),
    volume: (percent) => sound.setVolume(percent),
    timeOfDay: (t) => applyTimeOfDay(t, stage, world.lights),
    undo: () => {
      const last = garden.newest();
      if (last) {
        garden.removePlant(last);
      }
    },
    clear: () => {
      if (garden.plants.length === 0) {
        return;
      }
      for (const [i, p] of [...garden.plants].entries()) {
        setTimeout(() => garden.removePlant(p, true), i * 70);
      }
      toast('Garden cleared');
    },
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !closeSheet()) {
      selection.deselect();
    }
  });
  window.addEventListener('resize', () => stage.resize());
}

/** The bloom meter, the threads between plants in harmony, and travel between lands. */
function setupGame(
  { stage, world, garden, sound }: Parts,
  planting: Planting,
): Game & { threads: () => number } {
  const fx = createBloomFx(stage.scene, stage);
  let threads = 0;
  const ui = setupJourney({
    travel: () => void game.travel(),
    visit: (id) => void game.travel(id),
  });
  const game = createGame({
    garden,
    tempo: sheetValues.tempo,
    sound,
    look: createLandLook(stage.scene, stage, world.lights, world.island),
    fx: {
      ...fx,
      setThreads: (pairs) => {
        threads = pairs.length;
        fx.setThreads(pairs);
      },
    },
    ui: {
      ...ui,
      seeds: (types) => {
        ui.seeds(types);
        planting.seedsChanged(types);
      },
    },
  });
  return {
    ...game,
    update: (dt, now) => {
      game.update(dt, now);
      fx.update(dt, TIME.value);
    },
    threads: () => threads,
  };
}

function main(stage: Stage, createSound: Edges['createSound']): void {
  const world = buildWorld(stage);
  const selection = new Selection(stage, world.rings);
  let game: Game | null = null;
  const garden = new Garden({
    scene: stage.scene,
    burst: world.burst,
    onChange: () => {
      showPlants(garden.plants.length);
      showBloomColours(garden.plants.filter((p) => !p.wilting).map((p) => p.type));
    },
    onRemove: (p) => {
      if (selection.plant === p) {
        selection.deselect();
      }
    },
    onNote: (p) => game?.note(p),
  });
  const parts: Parts = { stage, world, garden, sound: createSound(garden), selection };
  const planting = setupPlanting(parts, () => game?.planted());
  setupControls(parts);
  const play = setupGame(parts, planting);
  game = play;
  window.gardenReport = () =>
    gardenReport({
      garden,
      journey: () => play.journey(),
      tempo: sheetValues.tempo,
      timeOfDay,
      threads: () => play.threads(),
    });
  const { controls } = stage;
  const pointer = setupPointer({
    canvas: stage.renderer.domElement,
    camera: stage.camera,
    controls,
    ground: world.island.top,
    rings: world.rings,
    garden,
    selected: () => selection.plant,
    select: (p) => selection.select(p),
    deselect: () => selection.deselect(),
    plantAt: planting.plantAt,
    blocked: isSheetOpen,
  });

  const governor = createGovernor(
    startTier(window.devicePixelRatio || 1, window.matchMedia('(pointer: coarse)').matches),
    (tier) => {
      stage.setQuality(tier);
      world.island.setGrassShare(tier.grass);
    },
  );
  // Any pointer, wheel or key activity brings the full frame rate back at once.
  let active = performance.now();
  for (const type of ['pointermove', 'pointerdown', 'wheel', 'keydown'] as const) {
    window.addEventListener(type, () => (active = performance.now()), { passive: true });
  }
  /** Nothing moves but the slow turn and sway: draw every other frame. */
  const resting = (now: number): boolean =>
    !garden.playing &&
    !selection.plant &&
    !isSheetOpen() &&
    !pointer.isDown() &&
    now - Math.max(active, pointer.lastInteract()) > 8000;

  let last = performance.now();
  let skipped = false;
  let shown = false;
  function frame(now: number): void {
    requestAnimationFrame(frame);
    if (resting(now)) {
      governor.pause();
      if (!skipped) {
        skipped = true;
        return;
      }
    } else {
      governor.frame(now);
    }
    // A frame skipped while resting still counts: up to two frames' time.
    const dt = Math.min(skipped ? 0.1 : 0.05, Math.max(0, (now - last) / 1000));
    skipped = false;
    last = now;
    TIME.value += dt;
    if (selection.plant) {
      // Hold the view still so the popover's buttons stay where they are.
      controls.autoRotate = false;
    } else if (!reduced && !pointer.isDown() && now - pointer.lastInteract() > 5000) {
      controls.autoRotate = true;
    }
    controls.update(dt);
    garden.update(dt, now);
    play.update(dt, now);
    world.burst.update(dt, TIME.value);
    world.updateRocks(dt, TIME.value);
    world.island.group.position.y = reduced ? 0 : Math.sin(TIME.value * 0.35) * 0.06;
    if (world.rings.hover.visible) {
      world.rings.hover.scale.setScalar(1 + Math.sin(TIME.value * 4) * 0.06);
    }
    if (selection.plant) {
      selection.place();
      world.rings.selected.scale.setScalar(1 + Math.sin(TIME.value * 3) * 0.04);
    }
    stage.composer.render();
    if (!shown) {
      shown = true;
      prewarmWhenIdle(stage.renderer, stage.scene, stage.camera);
    }
  }

  showTimeOfDay(applyTimeOfDay(sheetValues.timeOfDay(), stage, world.lights));
  showPlants(garden.plants.length);
  stage.resize();
  showPlaying(false);
  requestAnimationFrame(frame);
}

/** The page's edges: what draws the picture and what makes the sound. `main.ts` passes the real ones; tests, fakes. */
export interface Edges {
  createStage: (canvas: HTMLCanvasElement) => Stage | null;
  createSound: (garden: Listener) => Sound;
}

export function startApp(edges: Edges): void {
  const stage = edges.createStage(find<HTMLCanvasElement>('scene'));
  if (stage) {
    main(stage, edges.createSound);
  } else {
    const hint = find('hint');
    hint.textContent = 'WebGL is not available in this browser.';
    hint.hidden = false;
  }
}
