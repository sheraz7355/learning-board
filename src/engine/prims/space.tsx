// Mental-model, layered, positioning, set and time primitives.

import type { Prim } from '../types';
import { Layers } from './space-layers';
import { Plane, Scale } from './space-pos';
import { Forces, Sets } from './space-forces';
import { Time } from './space-time';

export const SPACE_PRIMS: Record<string, Prim> = {
  'space-layers': Layers as Prim,
  'space-plane': Plane as Prim,
  'space-scale': Scale as Prim,
  'space-forces': Forces as Prim,
  'space-sets': Sets as Prim,
  'space-time': Time as Prim,
};
