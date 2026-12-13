export const PIE_COLOR_TOKENS = [
  "var(--chart-pie-teal)",
  "var(--chart-pie-navy)",
  "var(--chart-pie-orange)",
  "var(--chart-pie-blue)",
  "var(--chart-pie-red)",
  "var(--chart-pie-violet)",
  "var(--chart-pie-green)",
  "var(--chart-pie-pink)",
  "var(--chart-pie-slate)",
  "var(--chart-pie-lime)",
];

export function roundedPercentages(values) {
  const total = values.reduce((sum, value) => sum + value, 0);
  if (!total) return values.map(() => 0);
  const raw = values.map(value => (value / total) * 100);
  const rounded = raw.map(Math.floor);
  let remainder = 100 - rounded.reduce((sum, value) => sum + value, 0);
  const order = raw
    .map((value, index) => ({ index, fraction: value - rounded[index] }))
    .sort((a, b) => b.fraction - a.fraction);
  for (let i = 0; remainder > 0 && order.length; i = (i + 1) % order.length) {
    rounded[order[i].index] += 1;
    remainder -= 1;
  }
  return rounded;
}

export function buildPieSlices(entries, colorTokens = PIE_COLOR_TOKENS) {
  const sorted = entries
    .map((entry, index) => ({ ...entry, value: Number(entry.value) || 0, index }))
    .filter(entry => entry.value > 0)
    .sort((a, b) => b.value - a.value || a.index - b.index);
  const total = sorted.reduce((sum, entry) => sum + entry.value, 0);
  const percentages = roundedPercentages(sorted.map(entry => entry.value));
  let angle = -Math.PI / 4;
  return sorted.map((entry, index) => {
    const startAngle = angle;
    const endAngle = startAngle + (total ? (entry.value / total) * Math.PI * 2 : 0);
    angle = endAngle;
    return {
      ...entry,
      color: entry.color || colorTokens[index % colorTokens.length],
      percentage: percentages[index],
      startAngle,
      endAngle,
      midAngle: (startAngle + endAngle) / 2,
      largest: index === 0,
    };
  });
}

export function ellipsePoint(cx, cy, rx, ry, angle) {
  return { x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry };
}

export function slicePaths(slice, { cx, cy, rx, ry, depth }) {
  const start = ellipsePoint(cx, cy, rx, ry, slice.startAngle);
  const end = ellipsePoint(cx, cy, rx, ry, slice.endAngle);
  const largeArc = slice.endAngle - slice.startAngle > Math.PI ? 1 : 0;
  if (slice.endAngle - slice.startAngle >= Math.PI * 2 - 0.0001) {
    return {
      full: true,
      top: `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 1 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 1 ${cx - rx} ${cy} Z`,
      side: `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} L ${cx + rx} ${cy + depth} A ${rx} ${ry} 0 1 1 ${cx - rx} ${cy + depth} Z`,
    };
  }
  return {
    full: false,
    top: `M ${cx} ${cy} L ${start.x} ${start.y} A ${rx} ${ry} 0 ${largeArc} 1 ${end.x} ${end.y} Z`,
    side: `M ${start.x} ${start.y} A ${rx} ${ry} 0 ${largeArc} 1 ${end.x} ${end.y} L ${end.x} ${end.y + depth} A ${rx} ${ry} 0 ${largeArc} 0 ${start.x} ${start.y + depth} Z`,
    startWall: `M ${cx} ${cy} L ${start.x} ${start.y} L ${start.x} ${start.y + depth} L ${cx} ${cy + depth} Z`,
    endWall: `M ${cx} ${cy} L ${end.x} ${end.y} L ${end.x} ${end.y + depth} L ${cx} ${cy + depth} Z`,
    bottomEdge: `M ${start.x} ${start.y + depth} A ${rx} ${ry} 0 ${largeArc} 1 ${end.x} ${end.y + depth}`,
  };
}

export function layoutPieLabels(slices, { cy, ry, minY, maxY, gap = 70 }) {
  const positioned = slices.map(slice => ({
    key: slice.key,
    side: Math.cos(slice.midAngle) >= 0 ? "right" : "left",
    desiredY: Math.max(minY, Math.min(maxY, cy + Math.sin(slice.midAngle) * (ry + 42))),
  }));
  const result = new Map();
  for (const side of ["left", "right"]) {
    const group = positioned.filter(item => item.side === side).sort((a, b) => a.desiredY - b.desiredY);
    const ys = group.map(item => item.desiredY);
    for (let i = 1; i < ys.length; i += 1) ys[i] = Math.max(ys[i], ys[i - 1] + gap);
    if (ys.length && ys[ys.length - 1] > maxY) {
      const shift = ys[ys.length - 1] - maxY;
      for (let i = 0; i < ys.length; i += 1) ys[i] -= shift;
    }
    for (let i = ys.length - 2; i >= 0; i -= 1) ys[i] = Math.min(ys[i], ys[i + 1] - gap);
    if (ys.length && ys[0] < minY) {
      const shift = minY - ys[0];
      for (let i = 0; i < ys.length; i += 1) ys[i] += shift;
    }
    group.forEach((item, index) => result.set(item.key, { side, y: ys[index] }));
  }
  return result;
}
