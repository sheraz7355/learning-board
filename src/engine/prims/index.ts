// Primitive id → renderer. ~16 parameterized primitives draw every flavor in the registry.

import type { Prim } from '../types';
import { XY_PRIMS } from './xy';
import { PART_PRIMS } from './part';
import { GRAPH_PRIMS } from './graph';
import { SPACE_PRIMS } from './space';
import { LEARN_PRIMS } from './learn';

export const PRIMS: Record<string, Prim> = { ...XY_PRIMS, ...PART_PRIMS, ...GRAPH_PRIMS, ...SPACE_PRIMS, ...LEARN_PRIMS };
