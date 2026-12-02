// Part-to-whole, flow, radial and grid primitives (fork "part").
//   part-hier   tree    → treemap | icicle | sunburst | pack          (params.layout)
//   part-units  values  → waffle | pictogram | parliament            (params.mode, params.glyph)
//   part-radial values/series → donut | radial-bar | radar          (params.mode)
//   part-flow   flows   → sankey | alluvial | chord                  (params.mode)
//   part-grid   matrix/calendar → heatmap | dsm | calendar | marimekko (params.mode)
//   part-scale  values  → sizes | funnel                             (params.mode)

import type { Prim } from '../types';
import { PartHier } from './part-hier';
import { PartUnits } from './part-units';
import { PartRadial } from './part-radial';
import { PartFlow } from './part-flow';
import { PartGrid } from './part-grid';
import { PartScale } from './part-scale';

export const PART_PRIMS: Record<string, Prim> = {
  'part-hier': PartHier as Prim,
  'part-units': PartUnits as Prim,
  'part-radial': PartRadial as Prim,
  'part-flow': PartFlow as Prim,
  'part-grid': PartGrid as Prim,
  'part-scale': PartScale as Prim,
};
