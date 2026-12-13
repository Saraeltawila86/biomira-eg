import { useI18n } from "@/lib/i18n";
import { CONTEXT_TAG_VALUES, TIME_OF_DAY_VALUES, markerSupportsContext, timeOfDayFromTime } from "@/lib/resultTime";

export default function ResultTimeFields({ result, onChange, compact = false, showContext = true }) {
  const { t } = useI18n();
  const update = (patch) => onChange({ ...result, ...patch });
  const inputClass = "mt-1 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-primary focus:outline-none";
  return (
    <div className={`grid grid-cols-2 gap-3 ${compact ? "" : "rounded-2xl bg-slate-50 p-3"}`}>
      <label className="block min-w-0">
        <span className="text-[11px] font-medium text-slate-500">{t("resultTime.timeOfDay")}</span>
        <select
          aria-label={t("resultTime.timeOfDay")}
          value={TIME_OF_DAY_VALUES.includes(result.time_of_day) ? result.time_of_day : "not_specified"}
          onChange={(event) => update({ time_of_day: event.target.value, test_time: null, time_needs_verify: false })}
          className={inputClass}
        >
          {TIME_OF_DAY_VALUES.map((value) => <option key={value} value={value}>{t(`resultTime.${value}`)}</option>)}
        </select>
      </label>
      <label className="block min-w-0">
        <span className="text-[11px] font-medium text-slate-500">{t("resultTime.testTime")} <span className="font-normal text-slate-400">{t("manual.optional")}</span></span>
        <input
          aria-label={t("resultTime.testTime")}
          type="time"
          step="60"
          dir="ltr"
          value={result.test_time || ""}
          onChange={(event) => update({ test_time: event.target.value || null, time_of_day: timeOfDayFromTime(event.target.value), time_needs_verify: false })}
          className={inputClass}
        />
      </label>
      {result.time_needs_verify && result.test_time && (
        <button type="button" onClick={() => update({ time_needs_verify: false })} className="col-span-2 min-h-8 rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-700">
          {t("resultTime.pleaseVerify")}
        </button>
      )}
      {showContext && markerSupportsContext(result) && (
        <label className="col-span-2 block">
          <span className="text-[11px] font-medium text-slate-500">{t("resultTime.contextTag")} <span className="font-normal text-slate-400">{t("manual.optional")}</span></span>
          <select
            aria-label={t("resultTime.contextTag")}
            value={result.context_tag || ""}
            onChange={(event) => update({ context_tag: event.target.value || null })}
            className={inputClass}
          >
            <option value="">{t("resultTime.noContext")}</option>
            {CONTEXT_TAG_VALUES.map((value) => <option key={value} value={value}>{t(`context.${value}`)}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}
