import { useEffect, useState } from "react";
import { Download, LogOut, Trash2, Send, FileText, Shield } from "lucide-react";
import { api } from "@/api/client";
import AppLayout from "@/components/instahealth/AppLayout";
import TopBar from "@/components/instahealth/TopBar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { useI18n } from "@/lib/i18n";
import { useNavigate } from "@/lib/router";
import { CONSENTS, latestByType } from "@/lib/consents";
import { setAiAllowed } from "@/lib/privacyState";

const REQUEST_TYPES = [
  ["restriction", "Restrict processing", "تقييد المعالجة"],
  ["objection", "Object to processing", "الاعتراض على المعالجة"],
  ["access", "Access / copy question", "سؤال عن الاطلاع أو النسخ"],
  ["correction", "Correction", "تصحيح"],
  ["complaint", "Content or privacy complaint", "شكوى محتوى أو خصوصية"],
  ["problem", "Report a problem", "الإبلاغ عن مشكلة"],
  ["other", "Other", "أخرى"]
];

export default function PrivacyData() {
  const { lang } = useI18n();
  const isAr = lang === "ar";
  const L = (en, ar) => (isAr ? ar : en);
  const { toast } = useToast();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [password, setPassword] = useState("");
  const [pwAccount, setPwAccount] = useState(true);
  const [reqType, setReqType] = useState("restriction");
  const [reqMsg, setReqMsg] = useState("");

  const load = () => api.privacy.consents().then(setRows).catch(() => {});
  useEffect(() => {
    load();
    api.privacy.isPasswordAccount().then(setPwAccount).catch(() => {});
  }, []);
  const latest = latestByType(rows);

  const toggle = async (c) => {
    const granted = latest[c.type]?.status === "granted";
    if (granted && c.type === "health_data") {
      setDeleting(true);
      toast({ title: L("Withdrawing this consent means deleting your account.", "سحب هذه الموافقة يعني حذف حسابك.") });
      return;
    }
    if (granted && c.required && !window.confirm(L("This consent is required to use Biomira. Withdraw it and sign out?", "هذه الموافقة مطلوبة لاستخدام Biomira. هل تريد سحبها وتسجيل الخروج؟"))) return;
    setBusy(c.type);
    try {
      await api.privacy.recordConsents({ [c.type]: !granted }, lang);
      if (c.type === "ai_processing") setAiAllowed(!granted);
      await load();
      toast({ title: granted ? L("Consent withdrawn", "تم سحب الموافقة") : L("Consent given", "تم منح الموافقة") });
      if (granted && c.required) await api.auth.logout();
    } catch (e) {
      toast({ title: e.message, variant: "destructive" });
    } finally {
      setBusy("");
    }
  };

  const reauth = async () => {
    if (pwAccount) await api.privacy.reauthenticate(password);
  };

  const download = async () => {
    setBusy("export");
    try {
      await reauth();
      const data = await api.privacy.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `biomira-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast({ title: L("Your data is ready and downloaded.", "تم تجهيز بياناتك وتنزيلها.") });
    } catch (e) {
      toast({ title: e.message, variant: "destructive" });
    } finally {
      setBusy("");
    }
  };

  const deleteAccount = async () => {
    setBusy("delete");
    try {
      await reauth();
      await api.privacy.requestDeletion();
      await api.auth.logout().catch(() => null);
      navigate("/login");
    } catch (e) {
      toast({ title: e.message, variant: "destructive" });
      setBusy("");
    }
  };

  const signOutAll = async () => {
    setBusy("signout");
    try {
      await api.privacy.signOutAll();
      navigate("/login");
    } catch (e) {
      toast({ title: e.message, variant: "destructive" });
      setBusy("");
    }
  };

  const sendRequest = async () => {
    if (!reqMsg.trim()) return;
    setBusy("request");
    try {
      await api.privacy.submitRequest(reqType, reqMsg.trim());
      setReqMsg("");
      toast({ title: L("Request received. We answer within 30 days.", "تم استلام طلبك. نرد خلال 30 يوماً.") });
    } catch (e) {
      toast({ title: e.message, variant: "destructive" });
    } finally {
      setBusy("");
    }
  };

  const fmt = (d) => (d ? new Date(d).toLocaleDateString(isAr ? "ar-EG" : "en-GB") : "");

  return (
    <AppLayout>
      <TopBar showBack />
      <div className="px-4 pt-4 pb-10 space-y-6" dir={isAr ? "rtl" : "ltr"}>
        <h1 className="text-2xl font-bold">{L("Privacy & Consents", "الخصوصية والموافقات")}</h1>

        <section>
          <h2 className="mb-2 text-sm font-semibold">{L("Your consents", "موافقاتك")}</h2>
          <div className="bg-white rounded-2xl divide-y divide-slate-50">
            {CONSENTS.map((c) => {
              const r = latest[c.type];
              const on = r?.status === "granted";
              return (
                <div key={c.type} className="p-4 flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    {c.ai && <p className="mb-2 text-xs leading-relaxed text-slate-500">{isAr ? c.introAr : c.introEn}</p>}
                    <p className="text-sm text-slate-700 leading-relaxed">{isAr ? c.ar : c.en}</p>
                    <p className="text-xs text-slate-400 mt-1">
                      {on ? L("Given", "ممنوحة") : L("Not given", "غير ممنوحة")}{r ? ` · ${fmt(r.created_at)}` : ""}
                    </p>
                  </div>
                  <Button size="sm" variant={on ? "outline" : "default"} disabled={busy === c.type} onClick={() => toggle(c)}>
                    {on ? L("Withdraw", "سحب") : L("Give", "منح")}
                  </Button>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-white rounded-2xl p-4 space-y-3">
          <h2 className="text-sm font-semibold">{L("Download or delete", "التنزيل أو الحذف")}</h2>
          {pwAccount && (
            <Input type="password" placeholder={L("Enter your password to confirm", "أدخل كلمة المرور للتأكيد")} value={password} onChange={(e) => setPassword(e.target.value)} />
          )}
          <Button className="w-full" variant="outline" disabled={busy === "export" || (pwAccount && !password)} onClick={download}>
            <Download className="w-4 h-4 me-2" /> {L("Download my data", "تنزيل بياناتي")}
          </Button>
          <p className="text-xs text-slate-400">{L("Includes your profile, results, insights, calendar, consent history and 24-hour links to your report files. Up to 3 downloads a day.", "يشمل ملفك والنتائج والرؤى والتقويم وسجل الموافقات وروابط لملفات تقاريرك صالحة 24 ساعة. حتى 3 مرات يومياً.")}</p>
          {!deleting ? (
            <Button className="w-full" variant="outline" onClick={() => setDeleting(true)}>
              <Trash2 className="w-4 h-4 me-2" /> {L("Delete my account and data", "حذف حسابي وبياناتي")}
            </Button>
          ) : (
            <div className="rounded-xl border border-rose-200 p-3 space-y-2">
              <p className="text-sm font-semibold">{L("This will delete:", "سيتم حذف:")}</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {L("Your profile, report files, results, insights, calendar events, retest packages, consent and usage records. Your account is hidden now; you have 14 days to change your mind by signing in again. After that everything is permanently removed. Billing records are kept only where the law requires.",
                  "ملفك الشخصي وملفات التقارير والنتائج والرؤى وأحداث التقويم وحزم إعادة الفحص وسجلات الموافقة والاستخدام. يُخفى حسابك فوراً ولديك 14 يوماً للتراجع بتسجيل الدخول مرة أخرى، ثم يُحذف كل شيء نهائياً. تُحفظ سجلات الفواتير فقط حيث يلزم القانون.")}
              </p>
              <Input placeholder={L('Type DELETE', "اكتب DELETE")} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              <Button className="w-full" variant="destructive" disabled={confirm !== "DELETE" || busy === "delete" || (pwAccount && !password)} onClick={deleteAccount}>
                {L("Delete my account", "حذف حسابي")}
              </Button>
            </div>
          )}
          <Button className="w-full" variant="outline" disabled={busy === "signout"} onClick={signOutAll}>
            <LogOut className="w-4 h-4 me-2" /> {L("Sign out of all devices", "تسجيل الخروج من كل الأجهزة")}
          </Button>
        </section>

        <section className="bg-white rounded-2xl p-4 space-y-3">
          <h2 className="text-sm font-semibold">{L("Privacy request, complaint or problem", "طلب خصوصية أو شكوى أو مشكلة")}</h2>
          <select className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm" value={reqType} onChange={(e) => setReqType(e.target.value)}>
            {REQUEST_TYPES.map(([v, en, ar]) => <option key={v} value={v}>{isAr ? ar : en}</option>)}
          </select>
          <Textarea maxLength={2000} rows={4} value={reqMsg} onChange={(e) => setReqMsg(e.target.value)} placeholder={L("Describe your request (please do not include lab values)", "صف طلبك (يرجى عدم إدراج قيم التحاليل)")} />
          <Button className="w-full" disabled={!reqMsg.trim() || busy === "request"} onClick={sendRequest}>
            <Send className="w-4 h-4 me-2" /> {L("Send", "إرسال")}
          </Button>
        </section>

        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={() => navigate("/privacy")}><Shield className="w-4 h-4 me-2" />{L("Privacy Policy", "سياسة الخصوصية")}</Button>
          <Button variant="outline" onClick={() => navigate("/terms")}><FileText className="w-4 h-4 me-2" />{L("Terms", "الشروط")}</Button>
        </div>
      </div>
    </AppLayout>
  );
}
