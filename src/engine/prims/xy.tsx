// The xy primitives: cartesian and distribution charts. Flavors pick a prim and a `mode` param.

import type { Prim } from '../types';
import { XyBar, XyGroup } from './xy-bar';
import { XyDist } from './xy-dist';
import { XyLine } from './xy-line';
import { XyScatter } from './xy-scatter';
import { XyBullet, XyCandle, XyPair, XyRange } from './xy-special';

export const XY_PRIMS: Record<string, Prim> = {
  'xy-line': XyLine as Prim,
  'xy-bar': XyBar as Prim,
  'xy-group': XyGroup as Prim,
  'xy-pair': XyPair as Prim,
  'xy-range': XyRange as Prim,
  'xy-bullet': XyBullet as Prim,
  'xy-candle': XyCandle as Prim,
  'xy-scatter': XyScatter as Prim,
  'xy-dist': XyDist as Prim,
};
