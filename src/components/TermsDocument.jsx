import { Info } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { contactLines, termsDocument } from "@/lib/termsContent";

/** The Disclaimer & Terms body, shared by the public page and the sign-up gate. */
export default function TermsDocument() {
  const { lang } = useI18n();
  const doc = termsDocument(lang);
  const contacts = contactLines(lang);

  return (
    <>
      <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-100 px-3 py-2.5 text-xs text-amber-800">
        <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
        <span>{doc.reviewNote}</span>
      </div>

      <div className="mt-6 space-y-6">
        {doc.sections.map((section) => (
          <section key={section.title}>
            <h2 className="text-sm font-bold text-slate-900">{section.title}</h2>
            {section.paragraphs.map((paragraph, i) => (
              <p key={i} className="text-sm text-slate-600 leading-relaxed mt-2">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>

      <section className="mt-8 bg-white rounded-2xl p-4">
        <h2 className="text-sm font-bold text-slate-900">{doc.contactTitle}</h2>
        <ul className="mt-2 space-y-1.5">
          {contacts.map((line) => (
            <li key={line} className="text-sm text-slate-600">
              {line}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}