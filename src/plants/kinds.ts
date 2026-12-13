/** Every plant type, by name. */
import type { PlantType } from '../types.ts';
import { bell } from './bell.ts';
import type { PlantKind } from './common.ts';
import { drum } from './drum.ts';
import { moss } from './moss.ts';
import { reed } from './reed.ts';
import { vine } from './vine.ts';

export const KINDS: Record<PlantType, PlantKind> = { bell, moss, reed, drum, vine };
