// Systems & diagram primitives: layered graphs, loops, radial networks, event bus, trees, sequences,
// swimlanes, black box, chains. Variants are params, not separate components.

import type { Prim } from '../types';
import { Layered } from './graph-layered';
import { Ring } from './graph-ring';
import { Bus, Radial } from './graph-radial';
import { TreePrim } from './graph-tree';
import { Chain, Io, Lanes, Seq } from './graph-flow';

export const GRAPH_PRIMS: Record<string, Prim> = {
  'graph-layered': Layered as Prim,
  'graph-ring': Ring as Prim,
  'graph-radial': Radial as Prim,
  'graph-bus': Bus as Prim,
  'graph-tree': TreePrim as Prim,
  'graph-seq': Seq as Prim,
  'graph-lanes': Lanes as Prim,
  'graph-io': Io as Prim,
  'graph-chain': Chain as Prim,
};
