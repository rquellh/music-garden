/**
 * Harmony: two plants standing near each other whose notes land on the same beat are linked. Each shared beat
 * strengthens the link, and links fade over a few seconds without one.
 */

/** What the harmony needs to know of a plant. */
export interface Player {
  id: number;
  type: string;
  x: number;
  z: number;
}

export interface Link<P extends Player> {
  a: P;
  b: P;
  /** 0 to 1. */
  strength: number;
}

/** How near (in island units) two plants must stand to link. */
export const LINK_RANGE = 2.6;
/** What one shared beat adds to a link. */
const GAIN = 0.3;
/** Seconds for a link to fade to about a third. */
const FADE = 3;
/** A link between two plants of one kind counts this much towards the bloom. */
const SAME_KIND = 0.1;

export class Harmony<P extends Player> {
  readonly #last = new Map<number, { p: P; at: number }>();
  readonly #links = new Map<string, Link<P>>();

  /** A note from `p` sounded at `at` seconds; notes from others within `window` seconds link with it. */
  note(p: P, at: number, window: number): void {
    for (const { p: q, at: then } of this.#last.values()) {
      if (q.id === p.id || at - then > window) {
        continue;
      }
      if (Math.hypot(p.x - q.x, p.z - q.z) > LINK_RANGE) {
        continue;
      }
      const key = p.id < q.id ? `${p.id}:${q.id}` : `${q.id}:${p.id}`;
      const link = this.#links.get(key) ?? { a: p, b: q, strength: 0 };
      link.strength = Math.min(1, link.strength + GAIN);
      this.#links.set(key, link);
    }
    this.#last.set(p.id, { p, at });
  }

  /** Fades every link, and drops those to plants that are gone (`alive` says which are still here). */
  update(dt: number, alive: (p: P) => boolean): void {
    const k = Math.exp(-dt / FADE);
    for (const [key, link] of this.#links) {
      link.strength *= k;
      if (link.strength < 0.02 || !alive(link.a) || !alive(link.b)) {
        this.#links.delete(key);
      }
    }
    for (const [id, { p }] of this.#last) {
      if (!alive(p)) {
        this.#last.delete(id);
      }
    }
  }

  links(): IterableIterator<Link<P>> {
    return this.#links.values();
  }

  /** The links' summed strength, counting only those both of whose plants pass `counts`; same-kind links count less. */
  weight(counts: (p: P) => boolean): number {
    let sum = 0;
    for (const { a, b, strength } of this.#links.values()) {
      if (counts(a) && counts(b)) {
        sum += strength * (a.type === b.type ? SAME_KIND : 1);
      }
    }
    return sum;
  }

  clear(): void {
    this.#last.clear();
    this.#links.clear();
  }
}
