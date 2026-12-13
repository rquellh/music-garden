// Runs before every unit test file. There is no page in Node, but a few modules ask the window one thing as they
// load: whether to reduce motion (math.ts) and the pixel ratio (world/shared.ts).
import { vi } from 'vitest';

vi.stubGlobal('window', { matchMedia: () => ({ matches: false }), devicePixelRatio: 1 });
