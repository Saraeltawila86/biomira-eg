export default function MiniSparkline({ values, color = "#3b82f6", strokeColor, dotColor, showFill = true, strokeWidth = 1.5, w = 64, h = 26 }) {
  if (!values || values.length < 2) return null;
  const stroke = strokeColor || color;
  const dot = dotColor || color;
  const pad = 3;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const dataRange = max - min;
  // Match recharts auto Y-domain: it pads ~10% beyond the data range so the
  // curve doesn't touch the edges, mirroring the TrendChart on the detail page.
  const padPct = dataRange === 0 ? 1 : dataRange * 0.1;
  const domainMin = min - padPct;
  const domainMax = max + padPct;
  const domainRange = domainMax - domainMin || 1;
  const pts = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (w - pad * 2);
    const y = h - pad - ((v - domainMin) / domainRange) * (h - pad * 2);
    return [x, y];
  });
  const line = pts.map(p => p.join(",")).join(" ");
  const area = `${pad},${h - pad} ${line} ${w - pad},${h - pad}`;
  const gradId = `spark-${stroke.replace("#", "")}-${w}-${h}`;
  return (
    <svg width={w} height={h} className="shrink-0">
      {showFill && (
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.18" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0" />
          </linearGradient>
        </defs>
      )}
      {showFill && <polygon points={area} fill={`url(#${gradId})`} />}
      <polyline points={line} fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="2" fill={dot} />
    </svg>
  );
}