const { hardwareConcurrency = 8, deviceMemory = 8 } = (
  typeof navigator === "undefined" ? {} : navigator
) as { hardwareConcurrency?: number; deviceMemory?: number };

/** Perangkat berinti atau bermemori sedikit: gambarnya diringankan. */
export const LIGHT = hardwareConcurrency <= 4 || deviceMemory <= 4;
export const DPR: [number, number] = LIGHT ? [1, 1.25] : [1, 2];
const SHADOW = LIGHT ? 512 : 1024;
export const SHADOW_MAP: [number, number] = [SHADOW, SHADOW];
