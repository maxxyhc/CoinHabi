// The piggy bank as plain shapes: drawn from `path`, and measured with
// `contains` so each colour layer covers exactly its share of the pig.

type Shape = { path: string; contains: (x: number, y: number) => boolean };

const ellipse = (cx: number, cy: number, rx: number, ry: number): Shape => ({
  path: `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`,
  contains: (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1,
});

const box = (left: number, top: number, width: number, height: number, radius: number): Shape => ({
  path: `M${left + radius} ${top}h${width - 2 * radius}q${radius} 0 ${radius} ${radius}v${height - 2 * radius}q0 ${radius} ${-radius} ${radius}h${2 * radius - width}q${-radius} 0 ${-radius} ${-radius}v${2 * radius - height}q0 ${-radius} ${radius} ${-radius}Z`,
  contains: (x, y) => x >= left && x <= left + width && y >= top && y <= top + height,
});

const triangle = (...points: [number, number][]): Shape => ({
  path: `M${points.map((point) => point.join(" ")).join("L")}Z`,
  contains: (x, y) => {
    const sides = points.map(([ax, ay], index) => {
      const [bx, by] = points[(index + 1) % 3];
      return (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    });
    return sides.every((side) => side >= 0) || sides.every((side) => side <= 0);
  },
});

const shapes = [
  ellipse(222, 206, 142, 112), ellipse(104, 190, 74, 68), box(14, 178, 46, 48, 14),
  triangle([70, 138], [62, 82], [118, 124]), triangle([122, 128], [146, 76], [170, 130]),
  box(128, 270, 46, 88, 14), box(268, 270, 46, 88, 14),
];

export const pigPaths = shapes.map((shape) => shape.path);

const TOP = 70;
const BOTTOM = 362;
const rows = Array.from({ length: (BOTTOM - TOP) / 2 }, (_, index) => {
  const y = TOP + index * 2;
  let width = 0;
  let edge = 0;
  for (let x = 8; x < 372; x += 3) {
    if (shapes.some((shape) => shape.contains(x, y))) { width += 1; edge = x; }
  }
  return { y, width, edge };
});
const area = rows.reduce((sum, row) => sum + row.width, 0);

/** Stacks `shares` (fractions, first at the bottom). `edge` is the pig's right side at the layer's middle. */
export function pigLayers(shares: number[]) {
  let row = rows.length - 1;
  let filled = 0;
  let target = 0;
  let bottom = BOTTOM;
  return shares.map((share, index) => {
    target += share * area;
    while (row > 0 && filled < target) { filled += rows[row].width; row -= 1; }
    const top = index === shares.length - 1 ? TOP - 4 : Math.min(bottom, rows[Math.min(row + 1, rows.length - 1)].y);
    const middle = (top + bottom) / 2;
    const edge = rows.reduce((best, item) => Math.abs(item.y - middle) < Math.abs(best.y - middle) ? item : best).edge;
    const layer = { top, bottom, middle, edge };
    bottom = top;
    return layer;
  });
}
