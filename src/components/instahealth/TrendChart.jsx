import { ComposedChart, Line, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { convertValue, STATUS_LABELS } from "@/lib/healthUtils";
import { resolveLimits, statusForResult, formatLimits } from "@/lib/referenceRange";
import { referenceChartBand, referenceChartDomain } from "@/lib/chartReference";
import { useI18n } from "@/lib/i18n";

const STATUS_COLOR = {
  OPTIMAL: "#059669",
  SLIGHTLY_OUTSIDE: "#EAB308",
  NEEDS_ATTENTION: "#EF4444",
  NOT_TESTED: "#94a3b8"
};

const StatusDot = ({ cx, cy, payload }) =>
  cx == null || cy == null ? null : (
    <circle cx={cx} cy={cy} r={4} fill={STATUS_COLOR[payload.status] || STATUS_COLOR.NOT_TESTED} />
  );

const ActiveStatusDot = ({ cx, cy, payload }) =>
  cx == null || cy == null ? null : (
    <circle
      cx={cx}
      cy={cy}
      r={6}
      fill={STATUS_COLOR[payload.status] || STATUS_COLOR.NOT_TESTED}
      stroke="#ffffff"
      strokeWidth={2}
    />
  );

export default function TrendChart({ results, optimalLower, optimalUpper, unit, markerName, formatDate }) {
  const { t } = useI18n();
  // results are in descending order (newest first)
  const latest = results[0];
  const displayUnit = latest?.unit || unit;

  const points = [...results].reverse().map((r) => {
    const converted =
      r.unit && r.unit !== displayUnit && markerName
        ? convertValue(r.value, r.unit, displayUnit, markerName)
        : null;
    const value = converted != null ? converted : r.value;

    // Preserve which side is bounded, including after unit conversion.
    const limits = resolveLimits(r, { optimal_lower: optimalLower, optimal_upper: optimalUpper });
    let refLow = limits.lowerLimit != null ? Number(limits.lowerLimit) : null;
    let refHigh = limits.upperLimit != null ? Number(limits.upperLimit) : null;

    if (r.unit && r.unit !== displayUnit && markerName) {
      if (refLow != null) refLow = convertValue(refLow, r.unit, displayUnit, markerName);
      if (refHigh != null) refHigh = convertValue(refHigh, r.unit, displayUnit, markerName);
    }

    return {
      date: formatDate(r.test_date, { month: "short", day: "numeric", year: "2-digit" }),
      value,
      refLow,
      refHigh,
      refSingle: refLow != null && refHigh == null ? refLow : refLow == null && refHigh != null ? refHigh : null,
      status: statusForResult(r, { optimal_lower: optimalLower, optimal_upper: optimalUpper }),
      referenceLabel: limits.referenceLabel,
      originalValue: r.value,
      originalUnit: r.unit,
      converted: converted != null && r.unit?.toLowerCase() !== displayUnit?.toLowerCase()
    };
  });
  const domain = referenceChartDomain(points);
  const chartData = points.map(p => ({ ...p, refBand: referenceChartBand(p.refLow, p.refHigh, domain) }));

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const data = payload.find((p) => p.dataKey === "value")?.payload;
    if (!data) return null;
    const note = data.converted ? ` (was ${data.originalValue} ${data.originalUnit})` : "";
    return (
      <div className="bg-white rounded-xl border border-slate-100 p-2.5 shadow-lg text-xs">
        <p className="text-slate-400 mb-0.5">{label}</p>
        <p className="font-semibold text-slate-900">
          {data.value} {displayUnit}
          {note}
        </p>
        <p className="mt-0.5" style={{ color: STATUS_COLOR[data.status] }}>
          {STATUS_LABELS[data.status] || data.status}
        </p>
        {data.referenceLabel && <p className="text-slate-400 mt-0.5" dir="auto">{data.referenceLabel}</p>}
        {(data.refLow != null || data.refHigh != null) && (
          <p className="text-slate-400 mt-0.5">
            {t("chart.normalRange")}:{" "}
            {formatLimits(data.refLow, data.refHigh)}{" "}
            {displayUnit}
          </p>
        )}
      </div>
    );
  };

  return (
    <div>
      <p className="text-xs text-slate-400 text-center mb-1">{markerName} ({displayUnit})</p>
      <div className="w-full h-48">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 5, right: 18, bottom: 20, left: 0 }}>
            <defs>
              <linearGradient id="corridorFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#bcead8" stopOpacity={0.6} />
                <stop offset="100%" stopColor="#bcead8" stopOpacity={0.4} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" vertical={false} />
            <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
            <YAxis
              tick={{ fontSize: 10, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
              width={38}
              domain={domain}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ stroke: "#cbd5e1", strokeWidth: 1 }} />
            <Area dataKey="refBand" fill="url(#corridorFill)" stroke="none" fillOpacity={1} legendType="none" />
            <Line dataKey="refSingle" stroke="#7bc7a8" strokeDasharray="4 4" dot={false} legendType="none" strokeWidth={1.5} />
            <Line dataKey="refLow" stroke="#e05e5e" strokeDasharray="5 4" dot={false} legendType="none" strokeWidth={1.5} />
            <Line dataKey="refHigh" stroke="#e05e5e" strokeDasharray="5 4" dot={false} legendType="none" strokeWidth={1.5} />
            <Line
              dataKey="value"
              stroke="#2e75e6"
              strokeWidth={2.5}
              dot={<StatusDot />}
              activeDot={<ActiveStatusDot />}
              legendType="none"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 mt-2 text-xs text-slate-500">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-blue-500" /> {t("chart.patientResult")}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-green-200" /> {t("chart.normalRange")}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-amber-500" /> {t("legend.slightly")}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-rose-500" /> {t("legend.attention")}
        </div>
      </div>
    </div>
  );
}