import { useState } from "react";
import { ComposedChart, Line, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { convertValue } from "@/lib/healthUtils";
import { resolveLimits, statusForResult, formatLimits } from "@/lib/referenceRange";
import { referenceChartBand, referenceChartDomain } from "@/lib/chartReference";
import { chartResultTimestamp, chartTimeDomain, filterChartRange, offsetDuplicateTimestamps, timeSegmentStyles, withTimeSegments } from "@/lib/chartTime";
import { compareResultsChronologically, formatResultTime } from "@/lib/resultTime";
import { ContextTag } from "@/components/ResultMeta";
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
    <circle cx={cx} cy={cy} r={6} fill={STATUS_COLOR[payload.status] || STATUS_COLOR.NOT_TESTED} stroke="#ffffff" strokeWidth={2} />
  );

export default function TrendChart({ results, optimalLower, optimalUpper, unit, markerName, formatDate }) {
  const { t, lang } = useI18n();
  const [range, setRange] = useState("All");
  const sortedResults = [...results].sort(compareResultsChronologically);
  const latest = sortedResults[sortedResults.length - 1];
  const displayUnit = latest?.unit || unit;

  const allPoints = sortedResults.map((r) => {
    const timestamp = chartResultTimestamp(r);
    const converted = r.unit && r.unit !== displayUnit && markerName ? convertValue(r.value, r.unit, displayUnit, markerName) : null;
    const value = converted != null ? converted : Number(r.value);
    const limits = resolveLimits(r, { optimal_lower: optimalLower, optimal_upper: optimalUpper });
    let refLow = limits.lowerLimit != null ? Number(limits.lowerLimit) : null;
    let refHigh = limits.upperLimit != null ? Number(limits.upperLimit) : null;
    if (r.unit && r.unit !== displayUnit && markerName) {
      if (refLow != null) refLow = convertValue(refLow, r.unit, displayUnit, markerName);
      if (refHigh != null) refHigh = convertValue(refHigh, r.unit, displayUnit, markerName);
    }
    return {
      timestamp,
      testDate: String(r.test_date).slice(0, 10),
      value,
      refLow,
      refHigh,
      refSingle: refLow != null && refHigh == null ? refLow : refLow == null && refHigh != null ? refHigh : null,
      status: statusForResult(r, { optimal_lower: optimalLower, optimal_upper: optimalUpper }),
      referenceLabel: limits.referenceLabel,
      originalValue: r.value,
      originalUnit: r.unit,
      test_time: r.test_time || null,
      time_of_day: r.time_of_day || "not_specified",
      context_tag: r.context_tag || null,
      converted: converted != null && r.unit?.toLowerCase() !== displayUnit?.toLowerCase()
    };
  }).filter((point) => point.timestamp != null && Number.isFinite(point.value));

  const visiblePoints = offsetDuplicateTimestamps(filterChartRange(allPoints, range));
  const domain = referenceChartDomain(visiblePoints);
  const timeDomain = chartTimeDomain(visiblePoints);
  const segments = timeSegmentStyles(visiblePoints);
  const chartData = withTimeSegments(visiblePoints).map((point) => ({
    ...point,
    refBand: referenceChartBand(point.refLow, point.refHigh, domain)
  }));
  const spanDays = (timeDomain[1] - timeDomain[0]) / 86400000;
  const tickDate = (timestamp) => formatDate(timestamp, spanDays <= 2
    ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }
    : spanDays <= 62
      ? { day: "numeric", month: "short" }
    : spanDays <= 450
      ? { month: "short", year: "2-digit" }
      : { month: "short", year: "numeric" });

  const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const data = payload.find((entry) => entry.payload?.timestamp != null)?.payload;
    if (!data) return null;
    const note = data.converted ? ` (${t("chart.was")} ${data.originalValue} ${data.originalUnit})` : "";
    return (
      <div className="rounded-xl border border-slate-100 bg-white p-2.5 text-xs shadow-lg" dir="auto">
        <p className="mb-0.5 text-slate-400">
          {formatDate(data.testDate, { day: "numeric", month: "long", year: "numeric" })}
          {formatResultTime(data, t, lang) && ` · ${formatResultTime(data, t, lang)}`}
        </p>
        <p className="font-semibold text-heading"><bdi dir="ltr">{data.value} {displayUnit}</bdi>{note}</p>
        <ContextTag value={data.context_tag} />
        <p className="mt-0.5" style={{ color: STATUS_COLOR[data.status] }}>{t(`status.${data.status}`)}</p>
        {data.referenceLabel && <p className="mt-0.5 text-slate-400" dir="auto">{data.referenceLabel}</p>}
        {(data.refLow != null || data.refHigh != null) && (
          <p className="mt-0.5 text-slate-400">{t("chart.normalRange")}: <bdi dir="ltr">{formatLimits(data.refLow, data.refHigh)} {displayUnit}</bdi></p>
        )}
      </div>
    );
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs text-slate-400">{markerName} ({displayUnit})</p>
        <div className="flex rounded-full bg-slate-100 p-0.5" aria-label={t("detail.historical")}>
          {["3M", "6M", "1Y", "All"].map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              aria-pressed={range === key}
              className={`min-h-8 rounded-full px-2.5 text-[10px] font-semibold ${range === key ? "bg-white text-heading shadow-sm" : "text-slate-500"}`}
            >
              {key === "All" ? t("chart.all") : key}
            </button>
          ))}
        </div>
      </div>
      <div className="h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 5, right: 18, bottom: 20, left: 0 }}>
            <defs>
              <linearGradient id="corridorFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#bcead8" stopOpacity={0.6} />
                <stop offset="100%" stopColor="#bcead8" stopOpacity={0.4} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" vertical={false} />
            <XAxis
              type="number"
              scale="time"
              dataKey="timestamp"
              domain={timeDomain}
              tickFormatter={tickDate}
              tick={{ fontSize: 10, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
              tickCount={spanDays > 450 ? 4 : 5}
            />
            <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} width={38} domain={domain} />
            <Tooltip content={<CustomTooltip />} cursor={{ stroke: "#cbd5e1", strokeWidth: 1 }} />
            <Area dataKey="refBand" fill="url(#corridorFill)" stroke="none" fillOpacity={1} legendType="none" />
            <Line dataKey="refSingle" stroke="#7bc7a8" strokeDasharray="4 4" dot={false} legendType="none" strokeWidth={1.5} />
            <Line dataKey="refLow" stroke="#e05e5e" strokeDasharray="5 4" dot={false} legendType="none" strokeWidth={1.5} />
            <Line dataKey="refHigh" stroke="#e05e5e" strokeDasharray="5 4" dot={false} legendType="none" strokeWidth={1.5} />
            {segments.map((segment) => (
              <Line
                key={segment.key}
                dataKey={segment.key}
                stroke="#2e75e6"
                strokeWidth={2.5}
                strokeDasharray={segment.dashed ? "7 5" : undefined}
                dot={false}
                activeDot={false}
                connectNulls
                isAnimationActive={false}
                legendType="none"
              />
            ))}
            <Line dataKey="value" stroke="none" dot={<StatusDot />} activeDot={<ActiveStatusDot />} legendType="none" isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {results.length === 1 && <p className="mt-2 text-center text-xs text-slate-500">{t("chart.single")}</p>}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
        <div className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-blue-500" /> {t("chart.patientResult")}</div>
        <div className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-green-200" /> {t("chart.normalRange")}</div>
        <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-500" /> {t("legend.slightly")}</div>
        <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-500" /> {t("legend.attention")}</div>
      </div>
    </div>
  );
}
