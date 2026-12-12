import type { DropSpace, ScreenPoint } from '../../adapters/board/board-layout';

// The spaces of `spaces` that can take the anchor of a dragged part whose origin is on `point`,
// the first guess first, as positions in the list (#291, #825). The nearest center gives the space
// under the part, because the side that two neighbors share lies halfway between their centers on
// each figure. The point must also be inside the outline of that space, so a point outside the
// board gives none.
// It is a worklet: the drag calls it on the UI thread for each move of the finger, and on the JS
// thread for the release. So both find the same spaces for the same point.
// Source: AI (Claude Code) wrote this lookup. The record names no outside source
// (docs/ai-usage-log.md, rows of 2026-12-04 and 2026-12-06, #291, and of 2026-12-11, #825).
export function placesAt(spaces: readonly DropSpace[], point: ScreenPoint): number[] {
  'worklet';
  const away = ({ center }: DropSpace) => Math.hypot(point.x - center.x, point.y - center.y);
  let under: DropSpace | undefined;
  for (const space of spaces) {
    if (under === undefined || away(space) < away(under)) under = space;
  }
  if (under === undefined) return [];
  // The outline is convex and clockwise on the screen, so a point inside it is never on the left
  // of a side.
  const { center, outline, takers } = under;
  const x = point.x - center.x;
  const y = point.y - center.y;
  const inside = outline.every((from, index) => {
    const to = outline[(index + 1) % outline.length];
    return (to.x - from.x) * (y - from.y) - (to.y - from.y) * (x - from.x) >= 0;
  });
  if (!inside) return [];
  return [...takers].sort((one, other) => away(spaces[one]) - away(spaces[other]));
}
