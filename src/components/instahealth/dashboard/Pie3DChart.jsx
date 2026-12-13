import { useState } from "react";
import { buildPieSlices, ellipsePoint, layoutPieLabels, slicePaths } from "@/lib/pie3d";

function PieGraphic({ slices, mobile, hovered, setHovered, onSelect, ariaLabel, countLabel }) {
  const geometry = mobile
    ? { cx: 150, cy: 102, rx: 91, ry: 50, depth: 15 }
    : { cx: 230, cy: 164, rx: 105, ry: 61, depth: 19 };
  const leftCount = slices.filter(slice => Math.cos(slice.midAngle) < 0).length;
  const rightCount = slices.length - leftCount;
  const height = mobile ? 215 : Math.max(370, 100 + Math.max(leftCount, rightCount) * 84);
  const width = mobile ? 300 : 460;
  const labels = mobile ? new Map() : layoutPieLabels(slices, {
    cy: geometry.cy,
    ry: geometry.ry,
    minY: 48,
    maxY: height - 58,
    gap: 84,
  });

  const offsetFor = slice => {
    const active = hovered === slice.key;
    const pull = slice.largest ? 11 : active ? 4 : 0;
    return {
      x: Math.cos(slice.midAngle) * pull,
      y: Math.sin(slice.midAngle) * pull * 0.65 - (slice.largest ? 7 : 0) - (active ? 6 : 0),
    };
  };

  const interactionProps = slice => ({
    onMouseEnter: () => setHovered(slice.key),
    onMouseLeave: () => setHovered(null),
    onFocus: () => setHovered(slice.key),
    onBlur: () => setHovered(null),
    onClick: () => onSelect?.(slice.key),
    onKeyDown: event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onSelect?.(slice.key);
      }
    },
    role: "button",
    tabIndex: 0,
    "aria-label": `${slice.label}: ${slice.value}, ${slice.percentage}%`,
  });

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={mobile ? "w-full h-auto sm:hidden" : "hidden sm:block w-full h-auto"}
      role="group"
      aria-label={ariaLabel}
    >
      {slices.map(slice => {
        const offset = offsetFor(slice);
        const paths = slicePaths(slice, { ...geometry, depth: geometry.depth + (slice.largest ? 8 : 0) });
        return (
          <path
            key={`side-${slice.key}`}
            d={paths.side}
            fill={`color-mix(in srgb, ${slice.color} 70%, black)`}
            transform={`translate(${offset.x} ${offset.y})`}
            pointerEvents="none"
          />
        );
      })}
      {slices.map(slice => {
        const offset = offsetFor(slice);
        const paths = slicePaths(slice, { ...geometry, depth: geometry.depth + (slice.largest ? 8 : 0) });
        const dot = ellipsePoint(geometry.cx, geometry.cy, geometry.rx * 0.6, geometry.ry * 0.6, slice.midAngle);
        return (
          <g
            key={`top-${slice.key}`}
            transform={`translate(${offset.x} ${offset.y})`}
            style={{ transition: "transform 160ms ease" }}
          >
            <path
              d={paths.top}
              fill={slice.color}
              stroke={slice.color}
              strokeWidth="0.7"
              {...interactionProps(slice)}
            >
              <title>{`${slice.label}: ${slice.value} (${slice.percentage}%)`}</title>
            </path>
            <ellipse
              cx={dot.x}
              cy={dot.y}
              rx={mobile ? 4.5 : 5.5}
              ry={mobile ? 2.8 : 3.3}
              fill={`color-mix(in srgb, ${slice.color} 32%, white)`}
              pointerEvents="none"
            />
          </g>
        );
      })}
      {!mobile && slices.map(slice => {
        const label = labels.get(slice.key);
        if (!label) return null;
        const offset = offsetFor(slice);
        const dot = ellipsePoint(geometry.cx, geometry.cy, geometry.rx * 0.6, geometry.ry * 0.6, slice.midAngle);
        dot.x += offset.x;
        dot.y += offset.y;
        const right = label.side === "right";
        const elbowX = right ? 350 : 110;
        const centerX = right ? 395 : 65;
        const lineStart = right ? 335 : 5;
        const lineEnd = right ? 455 : 125;
        return (
          <g key={`label-${slice.key}`} {...interactionProps(slice)}>
            <path
              d={`M ${dot.x} ${dot.y} L ${elbowX} ${dot.y} L ${elbowX} ${label.y} L ${centerX} ${label.y}`}
              fill="none"
              stroke={slice.color}
              strokeWidth="1.2"
              vectorEffect="non-scaling-stroke"
            />
            <line x1={lineStart} x2={lineEnd} y1={label.y} y2={label.y} stroke={slice.color} strokeWidth="1.5" />
            <text x={centerX} y={label.y - 15} textAnchor="middle" fill="var(--heading)" fontSize="27" fontWeight="600">
              {slice.percentage}<tspan fontSize="13" dx="2">%</tspan>
            </text>
            <text x={centerX} y={label.y + 19} textAnchor="middle" fill="var(--heading)" fontSize="12">
              {slice.label}
            </text>
            <text x={centerX} y={label.y + 34} textAnchor="middle" fill="var(--muted-foreground)" fontSize="10">
              {slice.value} {countLabel}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function Pie3DChart({ data, onSelect, emptyLabel, loadingLabel, countLabel, loading = false, ariaLabel }) {
  const [hovered, setHovered] = useState(null);
  const slices = buildPieSlices(data);
  if (loading) return <div className="h-52 grid place-items-center text-sm text-muted-foreground" role="status">{loadingLabel}</div>;
  if (!slices.length) return <div className="h-52 grid place-items-center text-sm text-muted-foreground">{emptyLabel}</div>;
  return (
    <div className="w-full min-w-0">
      <PieGraphic slices={slices} mobile hovered={hovered} setHovered={setHovered} onSelect={onSelect} ariaLabel={ariaLabel} countLabel={countLabel} />
      <PieGraphic slices={slices} mobile={false} hovered={hovered} setHovered={setHovered} onSelect={onSelect} ariaLabel={ariaLabel} countLabel={countLabel} />
    </div>
  );
}
