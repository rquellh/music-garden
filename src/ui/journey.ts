/**
 * The journey on the page: the bloom meter's arc above the tray, the first-visit hint, the path to the next land once
 * the bloom is full, the land chips in the sheet, and the card above the tray that tells of a bloom in the last land,
 * asks which seed to carry, and names each land on arrival.
 */
import type { GameUi } from '../game/game.ts';
import type { LandId } from '../land.ts';
import { find } from '../must.ts';
import { TYPES } from '../plants/catalog.ts';
import type { PlantType } from '../types.ts';
import { closeSheet } from './sheet.ts';
import { toast } from './toast.ts';
import { showSeeds } from './tray.ts';

const meter = find('bloom');
const meterFill = find('bloom-fill');
const sheetBloom = find('sheet-bloom');
const landName = find('land-name');
const hint = find('hint');
const path = find('path');
const pathLabel = find('path-label');
const lands = find('lands');
const card = find('journey');
const cardTitle = find('journey-title');
const cardText = find('journey-text');
const carryBox = find('journey-carry');
const closeBtn = find<HTMLButtonElement>('journey-close');

/** Seconds the arrival card stays up, unless it holds the focus. */
const ARRIVAL_SECONDS = 9;

let hideTimer = 0;
/** Settles a pending carry choice: with the seed, or null when the card is closed. */
let settleCarry: ((t: PlantType | null) => void) | null = null;
/** Where the open path leads, if it is open. */
let pathTo: string | null = null;

export interface JourneyActions {
  /** Follow the open path. */
  travel: () => void;
  /** Go to a land already reached. */
  visit: (id: LandId) => void;
}

function openCard(title: string, text: string): void {
  clearTimeout(hideTimer);
  cardTitle.textContent = title;
  cardText.textContent = text;
  carryBox.replaceChildren();
  carryBox.hidden = true;
  closeBtn.textContent = 'Close';
  card.hidden = false;
}

function closeCard(): void {
  clearTimeout(hideTimer);
  card.hidden = true;
  const settle = settleCarry;
  settleCarry = null;
  path.hidden = pathTo === null;
  settle?.(null);
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const MINT = '#8fe3b5';
const gradient = find('bloom-gradient');

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/**
 * Colours the bloom arc with the kinds growing in the garden, in the order they were first planted: the more kinds,
 * the more colourful the arc. With none it is plain mint.
 */
export function showBloomColours(types: ReadonlyArray<PlantType>): void {
  const kinds = [...new Set(types)];
  const colours = [MINT, ...kinds.map((t) => hex(TYPES[t].color))];
  const stops = colours.map((colour, i) => {
    const stop = document.createElementNS(SVG_NS, 'stop');
    stop.setAttribute('offset', String(colours.length === 1 ? 0 : i / (colours.length - 1)));
    stop.setAttribute('stop-color', colour);
    return stop;
  });
  gradient.replaceChildren(...stops);
}

export function setupJourney(actions: JourneyActions): GameUi {
  find('path-btn').addEventListener('click', actions.travel);
  find('path-later').addEventListener('click', () => {
    path.hidden = true;
    find('more-btn').focus();
  });
  closeBtn.addEventListener('click', closeCard);
  for (const b of lands.querySelectorAll<HTMLButtonElement>('button[data-land]')) {
    const id = b.dataset.land;
    if (id === 'meadow' || id === 'crystal' || id === 'dunes') {
      b.addEventListener('click', () => {
        closeSheet();
        actions.visit(id);
      });
    }
  }

  return {
    meter(value) {
      const pct = Math.round(value * 100);
      const text = value >= 1 ? 'In full bloom' : `${pct}% in bloom`;
      meter.setAttribute('aria-valuenow', String(pct));
      meter.setAttribute('aria-valuetext', text);
      meter.classList.toggle('full', value >= 1);
      meterFill.setAttribute('stroke-dasharray', `${value * 100} 100`);
      sheetBloom.textContent = text;
    },
    land(id, name, reached) {
      landName.textContent = name;
      for (const b of lands.querySelectorAll<HTMLButtonElement>('button[data-land]')) {
        const here = b.dataset.land === id;
        const open = reached.some((r) => r === b.dataset.land);
        b.setAttribute('aria-pressed', String(here));
        b.disabled = !open;
        const label = b.textContent.trim();
        if (open) {
          b.removeAttribute('aria-label');
        } else {
          b.setAttribute('aria-label', `${label}, not reached yet`);
        }
      }
    },
    seeds: showSeeds,
    hint(show) {
      hint.hidden = !show;
    },
    bloomed(next) {
      if (next) {
        toast(`Full bloom: a path opens to ${next.name}`);
      } else {
        openCard('Full bloom', 'The whole garden glows. Stay as long as you like.');
      }
    },
    chooseCarry(from, choices) {
      openCard('Carry a seed', `Choose one seed from ${from} to grow wherever you go.`);
      closeBtn.textContent = 'Stay here';
      carryBox.hidden = false;
      path.hidden = true;
      for (const t of choices) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn';
        b.id = `carry-${t}`;
        b.textContent = TYPES[t].name;
        b.addEventListener('click', () => {
          const settle = settleCarry;
          settleCarry = null;
          card.hidden = true;
          settle?.(t);
        });
        carryBox.append(b);
      }
      carryBox.querySelector('button')?.focus();
      return new Promise((resolve) => {
        settleCarry?.(null);
        settleCarry = resolve;
      });
    },
    arrived(name, blurb) {
      openCard(name, blurb);
      hideTimer = window.setTimeout(function hideLater() {
        if (card.contains(document.activeElement)) {
          hideTimer = window.setTimeout(hideLater, 2000);
        } else {
          card.hidden = true;
        }
      }, ARRIVAL_SECONDS * 1000);
    },
    path(next) {
      pathTo = next ? next.name : null;
      pathLabel.textContent = next ? `Travel to ${next.name}` : 'Travel';
      path.hidden = pathTo === null || settleCarry !== null;
    },
  };
}
