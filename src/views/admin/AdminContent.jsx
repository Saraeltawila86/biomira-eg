import PageHeader from "@/components/admin/PageHeader";
import Panel from "@/components/admin/Panel";
import { useAdminDraft } from "@/lib/AdminDraftContext";

const inputClass =
  "w-full h-10 rounded-lg border border-slate-200 px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00B2A4]/30";

const CONTENT_FIELDS = [
  { key: "app_name", label: "App name" },
  { key: "tagline", label: "Tagline" },
  { key: "dashboard_note", label: "Dashboard note", hint: "Optional line shown under the greeting" },
  { key: "support_note", label: "Support note", hint: "Shown in the portal support link" }
];

const CONTACT_FIELDS = [
  { key: "address", label: "Address", placeholder: "Street, city, country" },
  { key: "email", label: "Email address", placeholder: "hello@example.com" },
  { key: "phone", label: "Phone", placeholder: "+20 100 000 0000" },
  { key: "whatsapp", label: "WhatsApp", placeholder: "+20 100 000 0000" },
  { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/yourpage" },
  { key: "website", label: "Website", placeholder: "www.example.com" }
];

export default function AdminContent() {
  const { draft, update, saving } = useAdminDraft();

  if (!draft) {
    return (
      <div className="p-6 flex justify-center py-24">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-[#0B172E] rounded-full animate-spin" />
      </div>
    );
  }

  const setContent = (key, value) => update({ content: { ...draft.content, [key]: value } });
  const setContact = (key, value) => update({ contact: { ...draft.contact, [key]: value } });

  return (
    <>
      <PageHeader title="Content & Contact" subtitle="Copy and contact details shown in the app">
        <span className="text-xs text-slate-400">{saving ? "Saving…" : "Saved to draft"}</span>
      </PageHeader>

      <div className="p-4 sm:p-6 grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Panel title="Application copy">
          <div className="space-y-3">
            {CONTENT_FIELDS.map((field) => (
              <label key={field.key} className="block">
                <span className="text-xs font-medium text-slate-500">{field.label}</span>
                <input
                  value={draft.content[field.key] || ""}
                  onChange={(e) => setContent(field.key, e.target.value)}
                  className={`${inputClass} mt-1`}
                  placeholder={field.label}
                />
                {field.hint && <span className="text-[11px] text-slate-400">{field.hint}</span>}
              </label>
            ))}
          </div>
        </Panel>

        <Panel title="Contact information" subtitle="Leave a field empty to hide it from the app">
          <div className="space-y-3">
            {CONTACT_FIELDS.map((field) => (
              <label key={field.key} className="block">
                <span className="text-xs font-medium text-slate-500">{field.label}</span>
                <div className="flex items-center gap-2 mt-1">
                  <input
                    value={draft.contact[field.key] || ""}
                    onChange={(e) => setContact(field.key, e.target.value)}
                    className={inputClass}
                    placeholder={field.placeholder}
                  />
                  <button
                    onClick={() => setContact(field.key, "")}
                    className="h-10 px-3 rounded-lg border border-slate-200 text-xs text-slate-500 shrink-0"
                  >
                    Hide
                  </button>
                </div>
              </label>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}