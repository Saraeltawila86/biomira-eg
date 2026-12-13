import { useState } from "react";
import { buildPieSlices, ellipsePoint, layoutPieLabels, slicePaths } from "@/lib/pie3d";

function PieGraphic({ slices, mobile, hovered, setHovered, onSelect, ariaLabel, countLabel }) {
  const leftCount = slices.filter(slice => Math.cos(slice.midAngle) < 0).length;
  const rightCount = slices.length - leftCount;
  const height = Math.max(mobile ? 270 : 260, 76 + Math.max(leftCount, rightCount) * 68);
  const width = mobile ? 340 : 460;
  const geometry = {
    cx: width / 2,
    cy: height / 2 - 12,
    rx: mobile ? 70 : 105,
    ry: mobile ? 42 : 61,
    depth: mobile ? 19 : 22,
  };
  const labels = layoutPieLabels(slices, {
    cy: geometry.cy,
    ry: geometry.ry,
    minY: 46,
    maxY: height - 46,
    gap: 72,
  });
  const painterOrder = [...slices].sort((a, b) => Math.sin(a.midAngle) - Math.sin(b.midAngle));
  // Trim unused bottom canvas, not the slice/label geometry or card layout.
  const contentBottom = Math.max(
    geometry.cy + geometry.ry + geometry.depth + 30,
    ...[...labels.values()].map(label => label.y + 24),
  );

  const offsetFor = slice => {
    const active = hovered === slice.key;
    const pull = (slice.largest ? 12 : 2) + (active ? 4 : 0);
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
      viewBox={`0 0 ${width} ${Math.ceil(contentBottom)}`}
      className={mobile ? "w-full h-auto sm:hidden" : "hidden sm:block w-full h-auto"}
      role="group"
      aria-label={ariaLabel}
    >
      {painterOrder.map(slice => {
        const offset = offsetFor(slice);
        const paths = slicePaths(slice, { ...geometry, depth: geometry.depth + (slice.largest ? 10 : 0) });
        return (
          <g key={`block-${slice.key}`} transform={`translate(${offset.x} ${offset.y})`} pointerEvents="none">
            <path d={paths.startWall} fill={`color-mix(in srgb, ${slice.color} 56%, black)`} />
            <path d={paths.endWall} fill={`color-mix(in srgb, ${slice.color} 76%, black)`} />
            <path d={paths.side} fill={`color-mix(in srgb, ${slice.color} 65%, black)`} />
            <path
              d={paths.bottomEdge}
              fill="none"
              stroke={`color-mix(in srgb, ${slice.color} 48%, black)`}
              strokeWidth="1.1"
            />
          </g>
        );
      })}
      {slices.map(slice => {
        const offset = offsetFor(slice);
        const paths = slicePaths(slice, { ...geometry, depth: geometry.depth + (slice.largest ? 10 : 0) });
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
              stroke={`color-mix(in srgb, ${slice.color} 88%, black)`}
              strokeWidth="0.8"
              {...interactionProps(slice)}
            >
              <title>{`${slice.label}: ${slice.value} (${slice.percentage}%)`}</title>
            </path>
            <ellipse
              cx={dot.x}
              cy={dot.y}
              rx={mobile ? 2.6 : 3.2}
              ry={mobile ? 1.6 : 1.9}
              fill="var(--foreground)"
              pointerEvents="none"
            />
          </g>
        );
      })}
      {slices.map(slice => {
        const label = labels.get(slice.key);
        if (!label) return null;
        const offset = offsetFor(slice);
        const dot = ellipsePoint(geometry.cx, geometry.cy, geometry.rx * 0.6, geometry.ry * 0.6, slice.midAngle);
        dot.x += offset.x;
        dot.y += offset.y;
        const right = label.side === "right";
        const elbowX = mobile ? (right ? 245 : 95) : (right ? 350 : 110);
        const centerX = mobile ? (right ? 290 : 50) : (right ? 395 : 65);
        const lineStart = mobile ? (right ? 240 : 0) : (right ? 335 : 5);
        const lineEnd = mobile ? (right ? 340 : 100) : (right ? 455 : 125);
        return (
          <g key={`label-${slice.key}`} {...interactionProps(slice)}>
            <path
              d={`M ${dot.x} ${dot.y} L ${elbowX} ${dot.y} L ${elbowX} ${label.y} L ${centerX} ${label.y}`}
              fill="none"
              stroke="var(--heading)"
              strokeWidth="1.2"
              vectorEffect="non-scaling-stroke"
            />
            <line x1={lineStart} x2={lineEnd} y1={label.y} y2={label.y} stroke="var(--heading)" strokeWidth="1.5" />
            <text x={centerX} y={label.y - 13} textAnchor="middle" fill="var(--heading)" fontSize={mobile ? 22 : 25} fontWeight="600">
              {slice.value}<tspan fontSize={mobile ? 9 : 11} dx="3">{countLabel}</tspan>
            </text>
            <text x={centerX} y={label.y + 18} textAnchor="middle" fill="var(--heading)" fontSize={mobile ? 10.5 : 12}>
              {slice.label}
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
