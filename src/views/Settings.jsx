import { useEffect, useState } from "react";
import { useNavigate } from "@/lib/router";
import { CalendarClock, ChevronRight, LogOut, Shield, Bell, Globe, Ruler, Facebook, FileText, MapPin } from "lucide-react";
import { api } from "@/api/client";
import AppLayout from "@/components/instahealth/AppLayout";
import TopBar from "@/components/instahealth/TopBar";
import OptionSheet from "@/components/instahealth/OptionSheet";
import SubscriptionCard from "@/components/instahealth/settings/SubscriptionCard";
import ProfileDetailsCard from "@/components/instahealth/settings/ProfileDetailsCard";
import { useToast } from "@/components/ui/use-toast";
import { useI18n } from "@/lib/i18n";
import { LANG_CHOSEN_KEY } from "@/components/AppBootstrap";
import { isPlaceholder } from "@/lib/appConfig";
import { useAuth } from "@/lib/AuthContext";
import { useAppConfig } from "@/lib/AppConfigContext";
import { SUBSCRIPTIONS_ENABLED } from "@/lib/featureFlags";
import { adminSession } from "@/lib/adminClient";
import { WEEK_BEFORE_KEY, notificationPermission } from "@/lib/notifications";

const normalizeUrl = (value) => (/^https?:\/\//.test(value) ? value : `https://${value}`);

export default function Settings() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t, lang, setLang } = useI18n();
  const { user, isAuthenticated } = useAuth();
  const [notifOn, setNotifOn] = useState(() => localStorage.getItem("instahealth_notifications") !== "off");
  const [weekBeforeOn, setWeekBeforeOn] = useState(() => localStorage.getItem(WEEK_BEFORE_KEY) !== "off");
  const [notifBlocked, setNotifBlocked] = useState(false);
  useEffect(() => { setNotifBlocked(notificationPermission() === "denied"); }, []);
  const toggleWeekBefore = () => {
    const next = !weekBeforeOn;
    setWeekBeforeOn(next);
    localStorage.setItem(WEEK_BEFORE_KEY, next ? "on" : "off");
  };
  const [units, setUnits] = useState(() => localStorage.getItem("instahealth_units") || "Metric");
  const [sheet, setSheet] = useState(null);
  const [canAdmin, setCanAdmin] = useState(false);

  // The admin console entry point is only shown to actual administrators.
  useEffect(() => {
    if (!isAuthenticated) {
      setCanAdmin(false);
      return;
    }
    adminSession()
      .then((data) => setCanAdmin(Boolean(data.access)))
      .catch(() => setCanAdmin(false));
  }, [isAuthenticated]);

  const handleLogout = async () => {
    await api.auth.logout();
    navigate("/login");
  };

  const toggleNotif = () => {
    const next = !notifOn;
    setNotifOn(next);
    // The reminder system follows this preference.
    localStorage.setItem("instahealth_notifications", next ? "on" : "off");
    toast({ title: next ? t("settings.notificationsOn") : t("settings.notificationsOff") });
  };

  const pickLanguage = (l) => {
    setLang(l);
    localStorage.setItem(LANG_CHOSEN_KEY, "1");
    api.auth.updateMe({ language: l }).catch(() => {});
    setSheet(null);
    toast({ title: t("settings.languageSaved") });
  };

  const pickUnits = (u) => {
    setUnits(u);
    localStorage.setItem("instahealth_units", u);
    setSheet(null);
    toast({ title: t("settings.unitsSaved") });
  };

  const isAr = lang === "ar";
  const name = user?.full_name || user?.email || (isAr ? "زائر" : "Guest");
  const email = user?.email || (isAr ? "لم تسجل الدخول بعد" : "Not signed in yet");
  const langLabel = isAr ? t("settings.arabic") : t("settings.english");
  const { config } = useAppConfig();
  const contact = config.contact || {};
  const contactLabels = isAr
    ? { address: "العنوان", facebook: "فيسبوك", website: "الموقع الإلكتروني" }
    : { address: "Address", facebook: "Facebook", website: "Website" };
  // Contact rows come from the published admin configuration; empty ones are hidden.
  const contactRows = [
    { Icon: MapPin, label: contactLabels.address, value: contact.address, href: null },
    { Icon: Facebook, label: contactLabels.facebook, value: contact.facebook, href: contact.facebook },
    { Icon: Globe, label: contactLabels.website, value: contact.website, href: normalizeUrl(contact.website) }
  ]
    .filter((row) => !isPlaceholder(row.value))
    .map((row) => ({ ...row, href: isPlaceholder(row.href) ? null : row.href }));

  return (
    <AppLayout>
      <TopBar version="v2.4.0" />
      <div className="px-4 pt-4 pb-6">
        <h1 className="text-2xl font-bold text-slate-900">{t("settings.title")}</h1>

        {/* Profile card */}
        <div className="mt-4 bg-white rounded-2xl p-4 flex items-center gap-3">
          <div className="w-14 h-14 rounded-full bg-primary flex items-center justify-center text-white text-lg font-bold">
            {name.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="font-semibold text-slate-900">{name}</p>
            <p className="text-sm text-slate-400">{email}</p>
          </div>
        </div>

        {isAuthenticated && <ProfileDetailsCard />}

        {/* Subscription card — hidden while subscriptions are paused */}
        {SUBSCRIPTIONS_ENABLED && <SubscriptionCard />}

        {/* Admin console — administrators only */}
        {canAdmin && (
          <button
            onClick={() => navigate("/admin")}
            className="w-full mt-4 py-3.5 rounded-xl bg-[#111827] text-white font-semibold text-sm"
          >
            {t("settings.adminConsole")}
          </button>
        )}
        {canAdmin && (
          <button
            onClick={() => navigate("/admin/ranges")}
            className="w-full mt-2 py-3.5 rounded-xl bg-white border border-slate-200 text-slate-800 font-semibold text-sm"
          >
            {t("settings.standardRanges")}
          </button>
        )}

        {!isAuthenticated && (
          <button
            onClick={() => navigate(`/login?returnTo=${encodeURIComponent("/settings")}`)}
            className="w-full mt-4 py-3.5 rounded-xl bg-primary text-white font-semibold text-sm"
          >
            {isAr ? "تسجيل الدخول أو إنشاء حساب" : "Log in or create an account"}
          </button>
        )}

        {/* Sections */}
        <div className="mt-6 bg-white rounded-2xl overflow-hidden">
          <SettingRow Icon={Bell} label={t("settings.notifications")} onClick={toggleNotif} right={
            <ToggleSwitch on={notifOn} />
          } />
          <SettingRow Icon={CalendarClock} label={t("settings.weekBefore")} onClick={toggleWeekBefore} right={
            <ToggleSwitch on={weekBeforeOn} />
          } />
          {notifBlocked && (
            <p className="px-4 py-2.5 text-xs text-sched-missed bg-slate-50 border-b border-slate-100">{t("settings.notifBlocked")}</p>
          )}
          <SettingRow Icon={Globe} label={t("settings.language")} value={langLabel} onClick={() => setSheet("language")} />
          <SettingRow Icon={Ruler} label={t("settings.units")} value={units} onClick={() => setSheet("units")} />
          <SettingRow Icon={Shield} label={t("settings.privacy")} onClick={() => navigate(isAuthenticated ? "/privacy-data" : "/privacy")} />
        </div>

        {/* Contact us */}
        <h2 className="mt-6 mb-2 px-1 text-xs font-semibold text-slate-400 uppercase tracking-wide">{t("settings.contact")}</h2>
        <div className="bg-white rounded-2xl overflow-hidden">
          {contactRows.map(({ Icon, label, value, href }) => (
            <a
              key={label}
              href={href || undefined}
              target={href && href.startsWith("http") ? "_blank" : undefined}
              rel="noreferrer"
              className={`flex items-center gap-3 px-4 py-3.5 border-b border-slate-50 last:border-0 ${
                href ? "hover:bg-slate-50" : ""
              }`}
            >
              <Icon className="w-5 h-5 text-slate-500" />
              <span className="flex-1 text-start text-sm font-medium text-slate-700">{label}</span>
              <span className={`text-sm text-end truncate max-w-[55%] ${isPlaceholder(value) ? "text-slate-300" : "text-primary"}`}>
                {isPlaceholder(value) ? t("settings.contactPending") : value}
              </span>
            </a>
          ))}
        </div>

        <button
          onClick={() => navigate("/terms")}
          className="w-full mt-4 py-3.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-medium text-sm flex items-center justify-center gap-2"
        >
          <FileText className="w-4 h-4" /> {t("settings.terms")}
        </button>
        <button
          onClick={() => navigate("/privacy")}
          className="w-full mt-2 py-3.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-medium text-sm flex items-center justify-center gap-2"
        >
          <Shield className="w-4 h-4" /> {isAr ? "سياسة الخصوصية" : "Privacy Policy"}
        </button>

        {isAuthenticated && (
          <button
            onClick={handleLogout}
            className="w-full mt-4 py-3.5 rounded-xl bg-white border border-slate-200 text-rose-600 font-semibold flex items-center justify-center gap-2"
          >
            <LogOut className="w-5 h-5" /> {t("settings.logout")}
          </button>
        )}

        <p className="text-center text-xs text-slate-500 mt-6">{isAr ? "Biomira لا يحل محل طبيبك." : "Biomira does not replace your doctor."}</p>
        <p className="text-center text-xs text-slate-300 mt-2">{t("settings.madeWithCare")}</p>
      </div>

      <OptionSheet
        open={sheet === "language"}
        title={t("settings.chooseLanguage")}
        value={lang}
        options={[{ value: "en", label: t("settings.english") }, { value: "ar", label: t("settings.arabic") }]}
        onSelect={pickLanguage}
        onClose={() => setSheet(null)}
        t={t}
      />
      <OptionSheet
        open={sheet === "units"}
        title={t("settings.chooseUnits")}
        value={units}
        options={[{ value: "Metric", label: t("settings.metric") }, { value: "Imperial", label: t("settings.imperial") }]}
        onSelect={pickUnits}
        onClose={() => setSheet(null)}
        t={t}
      />
    </AppLayout>
  );
}

function SettingRow({ Icon, label, value, right, onClick }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 px-4 py-3.5 border-b border-slate-50 last:border-0 hover:bg-slate-50">
      <Icon className="w-5 h-5 text-slate-500" />
      <span className="flex-1 text-left text-sm font-medium text-slate-700">{label}</span>
      {value && <span className="text-sm text-slate-400">{value}</span>}
      {right}
      {!right && <ChevronRight className="w-4 h-4 text-slate-300" />}
    </button>
  );
}

function ToggleSwitch({ on }) {
  return (
    <span className={`w-11 h-6 rounded-full p-0.5 flex transition ${on ? "bg-primary" : "bg-slate-200"}`}>
      <span className={`block w-5 h-5 bg-white rounded-full shadow transition-all ${on ? "ms-auto" : ""}`} />
    </span>
  );
}