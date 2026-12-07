// Draws one block's visual: looks up its flavor and primitive, measures the available width, and catches a
// primitive that throws so one bad block never blanks the board.

import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import { FLAVOR_BY_ID } from '../flavors';
import { PRIMS } from '../prims';
import type { Block, Palette } from '../types';
import { DARK, LIGHT } from '../theme';

export const palFor = (dark: boolean) => (dark ? DARK : LIGHT);

/** The palette as CSS variables for `.lbx-doc` (HTML blocks and the shell read these). */
export function paletteVars(pal: Palette): Record<string, string> {
  const v: Record<string, string> = {};
  for (const [k, x] of Object.entries(pal)) if (typeof x === 'string') v[`--x-${k}`] = x;
  return v;
}

/** Width of an element, tracked (starts at `initial` so the first render is already laid out). */
export function useWidth<T extends HTMLElement>(initial = 680) {
  const ref = useRef<T>(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => {
      const next = Math.max(280, Math.min(712, Math.floor(e.contentRect.width)));
      setW((cur) => (Math.abs(cur - next) > 4 ? next : cur));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

class Boundary extends Component<{ children: ReactNode; label: string }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  render() {
    if (!this.state.err) return this.props.children;
    return <p className="lbx-issue error"><span><b>{this.props.label} could not be drawn.</b> {this.state.err.message}</span></p>;
  }
}

export function BlockVisual({ block, pal, width, still, stateKey }: { block: Block; pal: Palette; width: number; still?: boolean; stateKey?: string }) {
  const flavor = FLAVOR_BY_ID.get(block.flavor);
  const Prim = flavor && PRIMS[flavor.prim];
  if (!flavor || !Prim) return <p className="lbx-issue error"><span><b>No renderer for “{block.flavor}”.</b></span></p>;
  return (
    <Boundary label={flavor.name} key={`${block.flavor}:${pal.dark}`}>
      <Prim data={block.data} params={flavor.params ?? {}} pal={pal} width={width} still={still} stateKey={stateKey} />
    </Boundary>
  );
}
