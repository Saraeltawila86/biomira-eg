import { useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import Panel from "@/components/admin/Panel";
import CustomSectionForm from "@/components/admin/CustomSectionForm";
import { useAdminDraft } from "@/lib/AdminDraftContext";

export default function AdminSections() {
  const { draft, update, saving } = useAdminDraft();
  const [form, setForm] = useState(null);

  if (!draft) {
    return (
      <div className="p-6 flex justify-center py-24">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-[#0B172E] rounded-full animate-spin" />
      </div>
    );
  }

  const sections = [...draft.sections].sort((a, b) => a.order - b.order);

  const commit = (next) => {
    update({
      sections: next.map((section, index) => ({ ...section, order: index }))
    });
  };

  const move = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    commit(next);
  };

  const toggle = (key) => {
    commit(sections.map((s) => (s.key === key ? { ...s, visible: !s.visible } : s)));
  };

  const rename = (key, label) => {
    update({ sections: sections.map((s) => (s.key === key ? { ...s, label } : s)) });
  };

  const submitForm = (values) => {
    if (form?.key) {
      update({ sections: sections.map((s) => (s.key === form.key ? { ...s, ...values } : s)) });
    } else {
      commit([
        ...sections,
        { ...values, key: `custom_${Date.now()}`, custom: true, visible: true }
      ]);
    }
    setForm(null);
  };

  const removeCustom = (key) => {
    commit(sections.filter((s) => s.key !== key));
    setForm(null);
  };

  const hiddenCount = sections.filter((s) => !s.visible).length;

  return (
    <>
      <PageHeader title="Sections" subtitle="Add, show, hide, rename and reposition home page sections">
        <span className="text-xs text-slate-400">{saving ? "Saving…" : `${hiddenCount} hidden`}</span>
      </PageHeader>

      <div className="p-4 sm:p-6">
        <Panel title="Home page layout" subtitle="Top to bottom order used on the patient home page">
          <ul className="divide-y divide-slate-100">
            {sections.map((section, index) => (
              <li key={section.key} className="flex items-center gap-2 py-2.5">
                <span className="w-6 text-xs text-slate-400 text-center">{index + 1}</span>
                <input
                  value={section.label}
                  onChange={(e) => rename(section.key, e.target.value)}
                  className="flex-1 min-w-0 h-9 rounded-lg border border-slate-200 px-2 text-sm text-slate-800"
                />
                {section.custom && (
                  <span className="text-[10px] uppercase tracking-wide text-primary bg-primary/10 rounded px-1.5 py-0.5">
                    custom
                  </span>
                )}
                <button
                  onClick={() => toggle(section.key)}
                  className={`h-9 w-9 rounded-lg border flex items-center justify-center ${
                    section.visible
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-slate-50 text-slate-400"
                  }`}
                  title={section.visible ? "Hide section" : "Show section"}
                >
                  {section.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                  className="h-9 w-9 rounded-lg border border-slate-200 text-slate-500 flex items-center justify-center disabled:opacity-30"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  onClick={() => move(index, 1)}
                  disabled={index === sections.length - 1}
                  className="h-9 w-9 rounded-lg border border-slate-200 text-slate-500 flex items-center justify-center disabled:opacity-30"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                {section.custom && (
                  <>
                    <button
                      onClick={() =>
                        setForm({
                          key: section.key,
                          label: section.label || "",
                          label_ar: section.label_ar || "",
                          body: section.body || "",
                          body_ar: section.body_ar || ""
                        })
                      }
                      className="h-9 w-9 rounded-lg border border-slate-200 text-slate-500 flex items-center justify-center"
                      title="Edit text"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => removeCustom(section.key)}
                      className="h-9 w-9 rounded-lg border border-rose-200 text-rose-600 flex items-center justify-center"
                      title="Delete section"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>

          <div className="pt-3 mt-1 border-t border-slate-100">
            {form ? (
              <CustomSectionForm
                initial={form}
                onSubmit={submitForm}
                onCancel={() => setForm(null)}
              />
            ) : (
              <button
                onClick={() => setForm({ label: "", label_ar: "", body: "", body_ar: "" })}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#0B172E] text-white text-sm font-semibold"
              >
                <Plus className="w-4 h-4" /> Add section
              </button>
            )}
          </div>
        </Panel>

        <p className="text-xs text-slate-400 mt-3 px-1">
          Sections you add appear on the home page as a titled text card, in both English and Arabic.
          Publish the draft to make changes live for everyone.
        </p>
      </div>
    </>
  );
}