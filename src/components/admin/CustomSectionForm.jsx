import { useState } from "react";

const EMPTY = { label: "", label_ar: "", body: "", body_ar: "" };

// Add/edit form for a section an admin adds to the home page themselves.
export default function CustomSectionForm({ initial, onSubmit, onCancel }) {
  const [values, setValues] = useState({ ...EMPTY, ...initial });
  const set = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }));
  const canSave = values.label.trim() || values.label_ar.trim();

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input
          value={values.label}
          onChange={set("label")}
          placeholder="Section title (English)"
          className="h-9 rounded-lg border border-slate-200 px-2 text-sm"
        />
        <input
          value={values.label_ar}
          onChange={set("label_ar")}
          placeholder="عنوان القسم (العربية)"
          dir="rtl"
          className="h-9 rounded-lg border border-slate-200 px-2 text-sm"
        />
      </div>
      <textarea
        value={values.body}
        onChange={set("body")}
        rows={3}
        placeholder="Section text (English)"
        className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm resize-y"
      />
      <textarea
        value={values.body_ar}
        onChange={set("body_ar")}
        rows={3}
        dir="rtl"
        placeholder="نص القسم (العربية)"
        className="w-full rounded-lg border border-slate-200 px-2 py-2 text-sm resize-y"
      />
      <div className="flex items-center gap-2">
        <button
          onClick={() => onSubmit(values)}
          disabled={!canSave}
          className="px-3 h-9 rounded-lg bg-[#0B172E] text-white text-sm font-semibold disabled:opacity-40"
        >
          Save section
        </button>
        <button onClick={onCancel} className="px-3 h-9 rounded-lg border border-slate-200 text-slate-600 text-sm">
          Cancel
        </button>
      </div>
    </div>
  );
}