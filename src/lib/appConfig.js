import { XPAY_CURRENCIES } from "./currency";

export const APP_NAME = "Biomira";

// Bump this when the Disclaimer & Terms text changes — it is stored with every
// acceptance record so you can see which version each user agreed to.
export const TERMS_VERSION = "1.0";

// ---------------------------------------------------------------- PLACEHOLDERS
// Fill these in. Anything left as [PLACEHOLDER] is shown as "to be provided"
// rather than as a broken link.
export const CONTACT = {
  email: "[PLACEHOLDER]",
  phone: "[PLACEHOLDER]",
  whatsapp: "[PLACEHOLDER]",
  website: "www.Biomira-eg.com",
  facebook: "https://www.facebook.com/profile.php?id=61596147811414"
};

export const GOVERNING_LAW = "[PLACEHOLDER]";

export const REFUND_POLICY = {
  en: "The free trial is never charged. Paid plans are refundable within 7 days of purchase as long as the service has not been heavily used. After that, payments are non-refundable. Refund requests go through the contact details in Settings.",
  ar: "لا يتم تحصيل أي مبلغ خلال الفترة التجريبية المجانية. يمكن استرداد قيمة الخطط المدفوعة خلال 7 أيام من الشراء بشرط عدم الاستخدام المكثف للخدمة. بعد ذلك لا يمكن استرداد المبالغ. تُقدَّم طلبات الاسترداد عبر بيانات التواصل في الإعدادات."
};

// ---------------------------------------------------------------- PLAN PRICING
// Display copy only. The amount actually charged is decided server-side in
// src/lib/server/plans.ts — keep the two in step.
export const PLANS = {
  trial: { days: 7, usd: 0, originalUsd: null, storageMB: 25, aiCalls: 10 },
  plan_2y: { days: 730, usd: 5, originalUsd: 10, recommended: true, storageMB: 100, aiCalls: 60 },
  plan_5y: { days: 1825, usd: 10, originalUsd: 20, storageMB: 250, aiCalls: 150 }
};

// Shared display details for plan selection and the pre-payment confirmation.
// These values describe allowances; enforcement is separate from this presentation layer.
export function planAllowanceDetails(planId, lang = "en") {
  const plan = PLANS[planId];
  if (!plan) return [];
  return lang === "ar"
    ? [`${plan.storageMB} ميجابايت لتخزين التقارير الخاصة`, `${plan.aiCalls} طلب ذكاء اصطناعي طوال مدة الخطة`]
    : [`${plan.storageMB} MB private report storage`, `${plan.aiCalls} AI calls over the full plan duration`];
}

export const PAID_PLAN_IDS = ["plan_2y", "plan_5y"];

export const CURRENCY_CHOICES = XPAY_CURRENCIES.slice(0, 6);

export function isPlaceholder(value) {
  return !value || /^\[.*\]$/.test(String(value).trim());
}

export function planLabelKey(plan) {
  return plan === "plan_2y" ? "sub.plan2y" : plan === "plan_5y" ? "sub.plan5y" : "sub.trial";
}