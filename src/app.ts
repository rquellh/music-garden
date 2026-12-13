/** The page: builds the world and the garden, wires the controls, starts the sound on the first tap, and runs the loop. */
import { Vector3 } from 'three';
import { reduced } from './math.ts';
import { createSound } from './music/transport.ts';
import type { Sound } from './music/transport.ts';
import { find } from './must.ts';
import { MAX_PLANTS, TYPES } from './plants/catalog.ts';
import { Garden } from './plants/garden.ts';
import type { Burst, Plant, PlantType } from './types.ts';
import { hideOverlay, setupOverlay } from './ui/overlay.ts';
import {
  closePanel,
  panelValues,
  setupPanel,
  showCount,
  showPlaying,
  showTimeOfDay,
} from './ui/panel.ts';
import { setupPointer } from './ui/pointer.ts';
import { closePopover, openPopover, placePopover, setupPopover, showMuted } from './ui/popover.ts';
import { toast } from './ui/toast.ts';
import { setupTray, showSeed } from './ui/tray.ts';
import { addFireflies, createBurst } from './world/fireflies.ts';
import { createIsland, islandRadius, topHeight } from './world/island.ts';
import type { Island } from './world/island.ts';
import { addLights } from './world/lights.ts';
import type { Lights } from './world/lights.ts';
import { addRings } from './world/rings.ts';
import type { Rings } from './world/rings.ts';
import { addRocks } from './world/rocks.ts';
import { TIME } from './world/shared.ts';
import { addSky } from './world/sky.ts';
import { createStage } from './world/stage.ts';
import type { Stage } from './world/stage.ts';
import { applyTimeOfDay } from './world/timeOfDay.ts';

/** The garden you find on arrival: type, x, z, seed, and how many seconds ago it was planted. */
const STARTERS: Array<[PlantType, number, number, number, number]> = [
  ['moss', -0.7, 0.35, 11, 26],
  ['bell', 1.25, -0.85, 23, 19],
  ['reed', -1.9, -1.2, 5, 13],
  ['drum', 1.0, 1.75, 41, 9],
  ['vine', -1.5, 1.95, 77, 4.5],
  ['bell', 2.45, 0.85, 9, 1.2],
];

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

/** Starts the sound, if it has not started, and hides the cover. */
async function begin(sound: Sound): Promise<void> {
  hideOverlay();
  if (sound.started()) {
    return;
  }
  if (await sound.begin(panelValues.tempo(), panelValues.volume())) {
    showPlaying(true);
  } else {
    toast('Audio could not start');
  }
}

/** Seeds: choosing one, and planting it where tapped or, from the keyboard, somewhere open. */
function setupPlanting({ world, garden, sound }: Parts): (x: number, z: number) => void {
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
    garden.createPlant(seedType, x, z, (Math.random() * 1e9) | 0, 0);
    world.burst.spawn(
      new Vector3(x, topHeight(x, z) + 0.1, z),
      TYPES[seedType].color,
      18,
      0.9,
      0.5,
    );
    if (fromKeyboard) {
      toast(`${TYPES[seedType].name} planted`);
    }
    if (!sound.started()) {
      void begin(sound);
    }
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
    setSeed(type);
    if (fromKeyboard) {
      plantRandom();
    }
  });
  setSeed('bell');
  return (x, z) => plantAt(x, z, false);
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
  setupPanel({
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
  setupOverlay(() => void begin(sound));
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') {
      return;
    }
    if (selection.plant) {
      selection.deselect();
    } else {
      closePanel();
    }
  });
  window.addEventListener('resize', () => stage.resize());
}

function main(stage: Stage): void {
  const world = buildWorld(stage);
  const selection = new Selection(stage, world.rings);
  const garden = new Garden({
    scene: stage.scene,
    burst: world.burst,
    onChange: () => showCount(garden.plants.length, MAX_PLANTS),
    onRemove: (p) => {
      if (selection.plant === p) {
        selection.deselect();
      }
    },
  });
  const parts: Parts = { stage, world, garden, sound: createSound(garden), selection };
  const plantAt = setupPlanting(parts);
  setupControls(parts);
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
    plantAt,
  });

  let last = performance.now();
  function frame(now: number): void {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    TIME.value += dt;
    if (!reduced && !pointer.isDown() && now - pointer.lastInteract() > 5000) {
      controls.autoRotate = true;
    }
    controls.update();
    garden.update(dt, now);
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
  }

  showTimeOfDay(applyTimeOfDay(panelValues.timeOfDay(), stage, world.lights));
  stage.resize();
  showPlaying(false);
  for (const [type, x, z, seed, age] of STARTERS) {
    garden.createPlant(type, x, z, seed, age);
  }
  requestAnimationFrame(frame);
}

const stage = createStage(find<HTMLCanvasElement>('scene'));
if (stage) {
  main(stage);
} else {
  find('hint').textContent = 'WebGL is not available in this browser.';
}
