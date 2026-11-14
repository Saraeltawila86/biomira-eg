import { Facebook, Globe, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { isPlaceholder } from "@/lib/appConfig";
import { useAppConfig } from "@/lib/AppConfigContext";
import { useI18n } from "@/lib/i18n";

const normalizeUrl = (value) => (/^https?:\/\//.test(value) ? value : `https://${value}`);

// Small, quiet contact footer shown at the bottom of the home page. Values come
// from the published admin configuration, so admins control what appears here.
export default function ContactStrip() {
  const { lang } = useI18n();
  const { config } = useAppConfig();
  const contact = config.contact || {};
  const isAr = lang === "ar";

  const address = isPlaceholder(contact.address) ? "" : contact.address;

  const entries = [
    { key: "email", Icon: Mail, value: contact.email, text: contact.email, href: `mailto:${contact.email}` },
    { key: "phone", Icon: Phone, value: contact.phone, text: contact.phone, href: `tel:${contact.phone}` },
    {
      key: "whatsapp",
      Icon: MessageCircle,
      value: contact.whatsapp,
      text: isAr ? "واتساب" : "WhatsApp",
      href: `https://wa.me/${String(contact.whatsapp || "").replace(/[^\d+]/g, "")}`
    },
    {
      key: "facebook",
      Icon: Facebook,
      value: contact.facebook,
      text: isAr ? "فيسبوك" : "Facebook",
      href: contact.facebook
    },
    {
      key: "website",
      Icon: Globe,
      value: contact.website,
      text: contact.website,
      href: normalizeUrl(contact.website)
    }
  ].filter((entry) => !isPlaceholder(entry.value));

  if (!entries.length && !address) return null;

  return (
    <div className="pt-4 mt-1 border-t border-slate-200/70">
      {address && (
        <div className="flex items-start justify-center gap-1.5 text-[11px] text-slate-400 mb-2.5">
          <MapPin className="w-3.5 h-3.5 shrink-0 mt-px" />
          <span dir="auto" className="text-center">{address}</span>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
        {entries.map(({ key, Icon, text, href }) => (
          <a
            key={key}
            href={href || undefined}
            target={href && href.startsWith("http") ? "_blank" : undefined}
            rel="noreferrer"
            className="flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-primary transition-colors"
          >
            <Icon className="w-3.5 h-3.5" />
            <span dir="auto" className="truncate max-w-[150px]">{text}</span>
          </a>
        ))}
      </div>
      <p className="text-center text-[10px] text-slate-300 mt-2.5">
        © {new Date().getFullYear()} {config.content?.app_name || "BioMira"}
      </p>
    </div>
  );
}