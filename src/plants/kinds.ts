/** Every plant type, by name. */
import type { PlantType } from '../types.ts';
import { bell } from './bell.ts';
import { cactus } from './cactus.ts';
import { chime } from './chime.ts';
import type { PlantKind } from './common.ts';
import { drum } from './drum.ts';
import { geode } from './geode.ts';
import { lily } from './lily.ts';
import { moss } from './moss.ts';
import { reed } from './reed.ts';
import { vine } from './vine.ts';

export const KINDS: Record<PlantType, PlantKind> = {
  bell,
  moss,
  reed,
  drum,
  vine,
  chime,
  geode,
  cactus,
  lily,
};
