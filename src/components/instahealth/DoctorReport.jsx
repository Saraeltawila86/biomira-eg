import { useRef, useState, useEffect } from "react";
import { Download, Loader2 } from "lucide-react";
import { api } from "@/api/client";
import { useI18n } from "@/lib/i18n";
import { STATUS_LABELS } from "@/lib/healthUtils";
import { resolveLimits, formatLimits, statusForResult } from "@/lib/referenceRange";
import {
  catalogueMarkers,
  catalogueUnits,
  groupByCategory,
  groupLabel,
  groupPathLabel,
  groupOf,
  linkResults,
  unitStatus,
} from "@/lib/catalogue";
import { BRAND_LOGO_URL } from "@/lib/brandAssets";
import { toast } from "@/components/ui/use-toast";
import { compareResultsChronologically, formatResultTime } from "@/lib/resultTime";

const PAGE_WIDTH = 794;
const PAGE_HEIGHT = 1123;
const PADDING = 40;

export default function DoctorReport({ markers: allMarkers, results }) {
  const { t, formatDate, lang } = useI18n();
  const [generating, setGenerating] = useState(false);
  const [user, setUser] = useState(null);
  const pageRefs = useRef([]);

  useEffect(() => {
    api.auth
      .me()
      .then(setUser)
      .catch(() => {});
  }, []);

  const now = new Date();
  const yearAgo = new Date(now);
  yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  const reportResults = results.filter((r) => {
    const d = new Date(r.test_date);
    return !isNaN(d.getTime()) && d >= yearAgo && d <= now;
  });

  // Linked to the catalogue the same way as the Dashboard; the catalogue is the total.
  const markers = catalogueMarkers(allMarkers);
  const linked = linkResults(allMarkers, reportResults);
  const latestByMarker = Object.fromEntries(linked.latest);
  const historyByMarker = Object.fromEntries(linked.history);
  const statusOf = (m) => (latestByMarker[m.id] ? statusForResult(latestByMarker[m.id], m) : "NOT_TESTED");

  // Totals count marker families once (a cell type with an absolute count and a
  // percentage is one marker), like every other screen.
  const units = catalogueUnits(markers);
  const unitStatusOf = (u) => unitStatus(u, linked.history);
  const totalMarkers = units.length;

  const counts = { OPTIMAL: 0, SLIGHTLY_OUTSIDE: 0, NEEDS_ATTENTION: 0, NOT_TESTED: 0 };
  for (const u of units) counts[unitStatusOf(u)]++;
  const testedCount = totalMarkers - counts.NOT_TESTED;

  const findings = [];
  const attention = units.filter((u) => unitStatusOf(u) === "NEEDS_ATTENTION").map((u) => u.marker);
  const suboptimal = units.filter((u) => unitStatusOf(u) === "SLIGHTLY_OUTSIDE").map((u) => u.marker);
  findings.push(`${testedCount} of ${totalMarkers} catalogue markers tested in the last 12 months`);
  if (attention.length > 0)
    findings.push(`${attention.length} marker(s) need attention: ${attention.map((m) => m.name).join(", ")}`);
  if (suboptimal.length > 0)
    findings.push(
      `${suboptimal.length} marker(s) slightly outside the reference range: ${suboptimal.map((m) => m.name).join(", ")}`,
    );
  if (counts.OPTIMAL > 0) findings.push(`${counts.OPTIMAL} marker(s) are within the reference range`);
  if (linked.customMarkers.length > 0)
    findings.push(
      `${linked.customMarkers.length} other test(s) not in the catalogue are listed under Other / Uncategorized`,
    );

  // Detailed results: tested markers only, grouped Category > Sub-category >
  // group (empty groups hidden), the absolute form before its percentage.
  const tableMarkers = [...markers.filter((m) => latestByMarker[m.id]), ...linked.customMarkers];
  const tableRows = [];
  for (const g of groupByCategory(tableMarkers, groupOf)) {
    for (const sub of g.subcategories) {
      for (const gr of sub.groups) {
        tableRows.push({
          type: "group",
          key: `${g.category}-${sub.key || ""}-${gr.key || ""}`,
          label: gr.key ? groupPathLabel(g.category, sub.key, gr.key, "en") : groupLabel(g.category, sub.key, "en"),
        });
        for (const m of gr.items) tableRows.push({ type: "marker", key: m.id, marker: m });
      }
    }
  }

  const getTrend = (markerId) => {
    const rs = historyByMarker[markerId]?.sort((a, b) => compareResultsChronologically(b, a));
    if (!rs || rs.length < 2) return "stable";
    return rs[0].value > rs[1].value ? "up" : rs[0].value < rs[1].value ? "down" : "stable";
  };

  const recommendations = [];
  if (attention.length > 0)
    recommendations.push(`Consult your physician about: ${attention.map((m) => m.name).join(", ")}`);
  if (counts.NOT_TESTED > 0)
    recommendations.push(
      `${counts.NOT_TESTED} catalogue markers have no result yet; ask your doctor which are relevant for you`,
    );
  recommendations.push("Maintain a balanced diet and regular exercise");
  recommendations.push("Schedule follow-up tests as recommended by your doctor");

  const nextSteps = [
    "Share this report with your healthcare provider",
    "Schedule a follow-up appointment",
    "Update your results after next lab visit",
    "Set reminders for upcoming tests",
  ];

  const statusColor = (status) => {
    switch (status) {
      case "OPTIMAL":
        return "#28a745";
      case "SLIGHTLY_OUTSIDE":
        return "#ffc107";
      case "NEEDS_ATTENTION":
        return "#dc3545";
      default:
        return "#007bff";
    }
  };

  const trendArrow = (dir) => (dir === "up" ? "↑" : dir === "down" ? "↓" : "→");

  const Sparkline = ({ data, color }) => {
    if (!data || data.length < 2) return <span style={{ fontSize: "10px", color: "#999" }}>—</span>;
    const sorted = [...data].sort(compareResultsChronologically);
    const values = sorted.map((r) => r.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const w = 80,
      h = 24;
    const points = values
      .map((v, i) => {
        const x = (i / (values.length - 1)) * w;
        const y = h - ((v - min) / range) * h;
        return `${x},${y}`;
      })
      .join(" ");
    return (
      <svg width={w} height={h} style={{ display: "inline-block" }}>
        <polyline points={points} fill="none" stroke={color} strokeWidth="1.5" />
      </svg>
    );
  };

  const periodLabel = `${formatDate(yearAgo, { month: "short", day: "numeric", year: "numeric" })} — ${formatDate(now, { month: "short", day: "numeric", year: "numeric" })}`;
  const today = formatDate(new Date(), { month: "long", day: "numeric", year: "numeric" });
  const userName = user?.full_name || "User";
  const summaryCards = [
    { label: "Optimal", value: counts.OPTIMAL, color: "#28a745" },
    { label: "Suboptimal", value: counts.SLIGHTLY_OUTSIDE, color: "#ffc107" },
    { label: "Needs Attention", value: counts.NEEDS_ATTENTION, color: "#dc3545" },
    { label: "Not Tested", value: counts.NOT_TESTED, color: "#007bff" },
  ];

  const pageStyle = {
    width: PAGE_WIDTH,
    height: PAGE_HEIGHT,
    background: "#fff",
    padding: PADDING,
    fontFamily: "sans-serif",
    color: "#000",
    boxSizing: "border-box",
    position: "relative",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
  };

  const footerBlock = (
    <div
      style={{
        marginTop: "auto",
        borderTop: "1px solid #ddd",
        paddingTop: "12px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        fontSize: "11px",
        color: "#666",
      }}
    >
      <span>This report is for informational purposes only and does not constitute medical advice.</span>
      <span>Generated by Biomira</span>
    </div>
  );

  const headerBlock = (
    <div
      style={{
        position: "relative",
        borderBottom: "2px solid #007bff",
        paddingBottom: "16px",
        marginBottom: "24px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <img
          src={BRAND_LOGO_URL}
          alt="Biomira"
          crossOrigin="anonymous"
          style={{ height: "46px", width: "auto", display: "block" }}
        />
      </div>
      <div style={{ position: "absolute", left: "50%", transform: "translateX(-50%)", textAlign: "center" }}>
        <h1 style={{ fontSize: "24px", fontWeight: "bold", margin: 0 }}>Biomira Report</h1>
        <p style={{ fontSize: "14px", color: "#666", margin: "4px 0 0" }}>User Health Summary</p>
      </div>
      <div style={{ textAlign: "right", fontSize: "12px", color: "#666" }}>
        <p style={{ margin: 0 }}>Date Generated:</p>
        <p style={{ margin: 0, fontWeight: "bold", color: "#000" }}>{today}</p>
      </div>
    </div>
  );

  const patientInfoBlock = (
    <div
      style={{
        display: "flex",
        gap: "24px",
        padding: "12px 16px",
        background: "#f8f9fa",
        borderRadius: "8px",
        marginBottom: "24px",
        fontSize: "13px",
      }}
    >
      <span>
        <strong>Name:</strong> {userName}
      </span>
      <span>
        <strong>Report Period:</strong> {periodLabel}
      </span>
      <span>
        <strong>Markers tested:</strong> {testedCount} of {totalMarkers}
      </span>
    </div>
  );

  const tableHeaderRow = (
    <tr style={{ background: "#f8f9fa" }}>
      <th style={{ textAlign: "left", padding: "6px 8px", border: "1px solid #ddd" }}>Marker</th>
      <th style={{ textAlign: "left", padding: "6px 8px", border: "1px solid #ddd" }}>Latest Value</th>
      <th style={{ textAlign: "left", padding: "6px 8px", border: "1px solid #ddd" }}>Reference Range</th>
      <th style={{ textAlign: "left", padding: "6px 8px", border: "1px solid #ddd" }}>Status</th>
      <th style={{ textAlign: "left", padding: "6px 8px", border: "1px solid #ddd" }}>Trend</th>
      <th style={{ textAlign: "left", padding: "6px 8px", border: "1px solid #ddd" }}>Last 12 Months</th>
    </tr>
  );

  const renderTableRow = (row) => {
    if (row.type === "group") {
      return (
        <tr key={row.key}>
          <td
            colSpan={6}
            className="text-category-label"
            style={{
              padding: "6px 8px",
              border: "1px solid #ddd",
              background: "#eef6ff",
              fontWeight: "bold",
              fontSize: "11px",
            }}
          >
            {row.label}
          </td>
        </tr>
      );
    }
    const m = row.marker;
    const latest = latestByMarker[m.id];
    const trend = getTrend(m.id);
    const history = historyByMarker[m.id] || [];
    return (
      <tr key={m.id}>
        <td style={{ padding: "6px 8px", border: "1px solid #ddd" }}>{m.name}</td>
        <td style={{ padding: "6px 8px", border: "1px solid #ddd" }}>
          {latest ? (
            <>
              {`${latest.value} ${latest.unit}`}
              <span style={{ display: "block", marginTop: "2px", fontSize: "9px", color: "#666" }}>
                {formatDate(latest.test_date, { day: "numeric", month: "short", year: "numeric" })}
                {formatResultTime(latest, t, lang) && ` · ${formatResultTime(latest, t, lang)}`}
                {latest.context_tag && ` · ${t(`context.${latest.context_tag}`)}`}
              </span>
              {latest.printed_unit && latest.printed_unit !== latest.unit && (
                <span style={{ display: "block", fontSize: "10px", color: "#666" }}>
                  as printed: {latest.printed_value ?? latest.value} {latest.printed_unit}
                </span>
              )}
            </>
          ) : (
            "—"
          )}
        </td>
        <td style={{ padding: "6px 8px", border: "1px solid #ddd" }}>
          {(() => {
            const limits = resolveLimits(latest, m);
            const text = formatLimits(limits.lowerLimit, limits.upperLimit);
            return text ? `${text} ${latest?.unit || m.unit}` : "—";
          })()}
        </td>
        <td style={{ padding: "6px 8px", border: "1px solid #ddd" }}>
          {latest ? (
            <>
              <span
                style={{
                  padding: "2px 8px",
                  borderRadius: "12px",
                  background: statusColor(statusOf(m)),
                  color: "#fff",
                  fontSize: "11px",
                }}
              >
                {STATUS_LABELS[statusOf(m)] || latest.status}
              </span>
              {(latest.reference_label || latest.category_used) && (
                <span style={{ display: "block", marginTop: "2px", fontSize: "10px", color: "#666" }}>
                  {latest.reference_label || latest.category_used}
                </span>
              )}
            </>
          ) : (
            <span style={{ color: "#007bff", fontSize: "11px" }}>Not Tested</span>
          )}
        </td>
        <td style={{ padding: "6px 8px", border: "1px solid #ddd" }}>{latest ? trendArrow(trend) : "—"}</td>
        <td style={{ padding: "6px 8px", border: "1px solid #ddd" }}>
          {history.length >= 2 ? <Sparkline data={history} color={statusColor(statusOf(m))} /> : "—"}
        </td>
      </tr>
    );
  };

  // Page 1 holds the summary and the first rows; further pages continue the table.
  const PAGE1_ROWS = 12;
  const PAGE_ROWS = 34;
  const page1Rows = tableRows.slice(0, PAGE1_ROWS);
  const restRows = [];
  for (let i = PAGE1_ROWS; i < tableRows.length; i += PAGE_ROWS) restRows.push(tableRows.slice(i, i + PAGE_ROWS));

  const pages = [];

  pages.push(
    <div key="p1" style={pageStyle}>
      {headerBlock}
      {patientInfoBlock}
      <h2 style={{ fontSize: "16px", fontWeight: "bold", marginBottom: "12px" }}>1. Overall Summary</h2>
      <div style={{ display: "flex", gap: "12px", marginBottom: "20px" }}>
        {summaryCards.map((c) => (
          <div
            key={c.label}
            style={{
              flex: 1,
              border: `2px solid ${c.color}`,
              borderRadius: "8px",
              padding: "10px",
              textAlign: "center",
            }}
          >
            <p style={{ fontSize: "26px", fontWeight: "bold", color: c.color, margin: 0 }}>
              {c.value}
              <span style={{ fontSize: "12px", color: "#666" }}>/{totalMarkers}</span>
            </p>
            <p style={{ fontSize: "11px", color: "#666", margin: "4px 0 0" }}>{c.label}</p>
          </div>
        ))}
      </div>
      <h2 style={{ fontSize: "16px", fontWeight: "bold", marginBottom: "8px" }}>2. Key Findings</h2>
      <ul style={{ fontSize: "13px", lineHeight: "1.7", paddingLeft: "20px", marginBottom: "20px" }}>
        {findings.map((f, i) => (
          <li key={i}>{f}</li>
        ))}
      </ul>
      <div style={{ display: "flex", gap: "16px", marginBottom: "20px" }}>
        <div style={{ flex: 1 }}>
          <h2 style={{ fontSize: "16px", fontWeight: "bold", marginBottom: "8px" }}>3. Recommendations</h2>
          <ul style={{ fontSize: "13px", lineHeight: "1.7", paddingLeft: "20px" }}>
            {recommendations.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
        <div style={{ flex: 1 }}>
          <h2 style={{ fontSize: "16px", fontWeight: "bold", marginBottom: "8px" }}>4. Next Steps</h2>
          <ul style={{ fontSize: "13px", lineHeight: "1.7", paddingLeft: "20px" }}>
            {nextSteps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      </div>
      <h2 style={{ fontSize: "16px", fontWeight: "bold", marginBottom: "8px", marginTop: "8px" }}>
        5. Detailed Results
      </h2>
      {page1Rows.length === 0 ? (
        <p style={{ fontSize: "13px", color: "#666" }}>No results in the last 12 months.</p>
      ) : (
        <table style={{ width: "100%", fontSize: "12px", borderCollapse: "collapse" }}>
          <thead>{tableHeaderRow}</thead>
          <tbody>{page1Rows.map(renderTableRow)}</tbody>
        </table>
      )}
      {restRows.length === 0 && footerBlock}
    </div>,
  );

  restRows.forEach((rows, i) => {
    pages.push(
      <div key={`p${i + 2}`} style={pageStyle}>
        {headerBlock}
        <h2 style={{ fontSize: "16px", fontWeight: "bold", marginBottom: "8px" }}>5. Detailed Results (continued)</h2>
        <table style={{ width: "100%", fontSize: "12px", borderCollapse: "collapse" }}>
          <thead>{tableHeaderRow}</thead>
          <tbody>{rows.map(renderTableRow)}</tbody>
        </table>
        {i === restRows.length - 1 && footerBlock}
      </div>,
    );
  });

  const downloadPDF = async () => {
    setGenerating(true);
    try {
      const html2canvas = (await import("html2canvas-pro")).default;
      const jsPDF = (await import("jspdf")).default;
      const pdf = new jsPDF("p", "mm", "a4");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      for (let i = 0; i < pages.length; i++) {
        const el = pageRefs.current[i];
        if (!el) continue;
        const canvas = await html2canvas(el, {
          scale: 2,
          backgroundColor: "#ffffff",
          useCORS: true,
          windowWidth: PAGE_WIDTH,
          windowHeight: PAGE_HEIGHT,
          width: PAGE_WIDTH,
          height: PAGE_HEIGHT,
          scrollX: 0,
          scrollY: -window.scrollY,
        });
        const imgData = canvas.toDataURL("image/jpeg", 0.92);
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, "JPEG", 0, 0, pdfWidth, pdfHeight);
      }
      pdf.save("Biomira-Report.pdf");
    } catch (e) {
      console.error(e);
      toast({ title: "Could not create the PDF. Please try again.", variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  };

  if (markers.length === 0) {
    return <div className="bg-white rounded-2xl p-6 text-center text-sm text-slate-400">{t("history.noResults")}</div>;
  }

  return (
    <div>
      <button
        onClick={downloadPDF}
        disabled={generating}
        className="w-full mb-4 py-3 rounded-xl bg-primary text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
      >
        {generating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
        {generating ? t("report.generating") : t("report.download")}
      </button>

      <div className="overflow-x-auto -mx-4 px-4 pb-4 flex gap-6 snap-x snap-mandatory">
        {pages.map((pg, i) => (
          <div
            key={i}
            ref={(el) => (pageRefs.current[i] = el)}
            className="shadow-md rounded-lg shrink-0 snap-center"
            style={{ flexShrink: 0 }}
          >
            {pg}
          </div>
        ))}
      </div>
    </div>
  );
}
