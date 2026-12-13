/**
 * The journey on the page: the bloom meter under the title, the land picker in the panel, and the card above the tray
 * that tells of a full bloom, asks which seed to carry, and names each land on arrival.
 */
import type { GameUi } from '../game/game.ts';
import type { LandId } from '../land.ts';
import { find } from '../must.ts';
import { TYPES } from '../plants/catalog.ts';
import type { PlantType } from '../types.ts';
import { showSeeds } from './tray.ts';

const meter = find('bloom');
const meterFill = find('bloom-fill');
const landName = find('land-name');
const hint = find('bloom-hint');
const pathBtn = find<HTMLButtonElement>('path-btn');
const lands = find('lands');
const card = find('journey');
const cardTitle = find('journey-title');
const cardText = find('journey-text');
const carryBox = find('journey-carry');
const travelBtn = find<HTMLButtonElement>('travel-btn');
const closeBtn = find<HTMLButtonElement>('journey-close');

/** Seconds the arrival card stays up, unless it holds the focus. */
const ARRIVAL_SECONDS = 9;

let hideTimer = 0;
/** Settles a pending carry choice: with the seed, or null when the card is closed. */
let settleCarry: ((t: PlantType | null) => void) | null = null;

export interface JourneyActions {
  /** Follow the open path. */
  travel: () => void;
  /** Go back to a land already reached. */
  visit: (id: LandId) => void;
}

function openCard(title: string, text: string): void {
  clearTimeout(hideTimer);
  cardTitle.textContent = title;
  cardText.textContent = text;
  carryBox.replaceChildren();
  carryBox.hidden = true;
  travelBtn.hidden = true;
  closeBtn.textContent = 'Close';
  card.hidden = false;
}

function closeCard(): void {
  clearTimeout(hideTimer);
  card.hidden = true;
  const settle = settleCarry;
  settleCarry = null;
  settle?.(null);
}

export function setupJourney(actions: JourneyActions): GameUi {
  pathBtn.addEventListener('click', actions.travel);
  travelBtn.addEventListener('click', () => {
    card.hidden = true;
    actions.travel();
  });
  closeBtn.addEventListener('click', closeCard);
  for (const b of lands.querySelectorAll<HTMLButtonElement>('button[data-land]')) {
    const id = b.dataset.land;
    if (id === 'meadow' || id === 'crystal' || id === 'dunes') {
      b.addEventListener('click', () => actions.visit(id));
    }
  }

  return {
    meter(value) {
      const pct = Math.round(value * 100);
      meter.setAttribute('aria-valuenow', String(pct));
      meter.setAttribute('aria-valuetext', value >= 1 ? 'In full bloom' : `${pct}% in bloom`);
      meterFill.style.transform = `scaleX(${value})`;
      meter.classList.toggle('full', value >= 1);
      if (value >= 0.05) {
        hint.hidden = true;
      }
    },
    land(id, name, revisit) {
      landName.textContent = name;
      lands.hidden = !revisit;
      for (const b of lands.querySelectorAll<HTMLButtonElement>('button[data-land]')) {
        b.setAttribute('aria-pressed', String(b.dataset.land === id));
      }
    },
    seeds: showSeeds,
    hint() {
      hint.hidden = false;
    },
    bloomed(next) {
      if (next) {
        openCard('Full bloom', `A path of light opens to ${next.name}.`);
        travelBtn.textContent = `Travel to ${next.name}`;
        travelBtn.hidden = false;
        closeBtn.textContent = 'Later';
      } else {
        openCard('Full bloom', 'The whole garden glows. Stay as long as you like.');
      }
    },
    chooseCarry(from, choices) {
      openCard('Carry a seed', `Choose one seed from ${from} to grow wherever you go.`);
      closeBtn.textContent = 'Stay here';
      carryBox.hidden = false;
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
      pathBtn.hidden = !next;
      pathBtn.textContent = next ? `Travel to ${next.name}` : '';
    },
  };
}
