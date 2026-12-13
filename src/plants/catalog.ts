/** The seed types, as the tray and popover name them. */
import type { PlantType } from '../types.ts';

export const TYPES: Record<PlantType, { name: string; color: number }> = {
  bell: { name: 'Bell flower', color: 0xff_c4_6b },
  moss: { name: 'Moss pad', color: 0x6f_f0_bf },
  reed: { name: 'Pulse reed', color: 0xd4_f5_8a },
  drum: { name: 'Root drum', color: 0xff_9d_63 },
  vine: { name: 'Firefly vine', color: 0x9a_f5_e4 },
};

export const MAX_PLANTS = 16;

export function isPlantType(value: string | undefined): value is PlantType {
  return value !== undefined && Object.hasOwn(TYPES, value);
}
