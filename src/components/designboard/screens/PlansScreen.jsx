import { Check } from "lucide-react";
import MockTopBar from "../MockTopBar";

const PLANS = [
  {
    name: "2-Year plan",
    price: "$5",
    per: "one payment",
    badge: "Recommended",
    highlight: true,
    features: ["Unlimited report uploads", "Unlimited manual entries", "AI insights & doctor PDF"],
  },
  {
    name: "5-Year plan",
    price: "$10",
    per: "one payment",
    badge: "Save 50%",
    highlight: false,
    features: ["Everything in 2-year", "Longest value per year", "Priority support"],
  },
];

export default function PlansScreen() {
  return (
    <div className="flex h-full flex-col">
      <MockTopBar back title="Subscription" right={<span />} />
      <div className="flex-1 overflow-hidden px-3.5 pt-3">
        <div className="rounded-2xl bg-amber-50 px-3 py-2">
          <p className="text-[10px] font-semibold text-amber-900">Your free trial ends in 6 days</p>
          <p className="text-[8.5px] text-amber-700">Keep every result and insight after it ends.</p>
        </div>

        <div className="mt-2.5 flex gap-1.5">
          {["USD", "EGP", "SAR", "AED"].map((c, i) => (
            <span
              key={c}
              className={`rounded-full px-2.5 py-1 text-[8.5px] font-semibold ${
                i === 0 ? "bg-primary text-white" : "border border-slate-200 bg-white text-slate-500"
              }`}
            >
              {c}
            </span>
          ))}
        </div>

        <div className="mt-2.5 space-y-2">
          {PLANS.map((p) => (
            <div
              key={p.name}
              className={`rounded-2xl border p-3 ${
                p.highlight ? "border-primary bg-white" : "border-slate-100 bg-white"
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10.5px] font-semibold text-slate-900">{p.name}</p>
                  <p className="mt-0.5 flex items-baseline gap-1">
                    <span className="text-[24px] font-bold leading-none text-slate-900">{p.price}</span>
                    <span className="text-[8.5px] text-slate-400">{p.per}</span>
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-[3px] text-[8px] font-semibold ${
                    p.highlight ? "bg-teal-50 text-primary" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {p.badge}
                </span>
              </div>
              <div className="mt-2 space-y-1">
                {p.features.map((f) => (
                  <div key={f} className="flex items-center gap-1.5">
                    <Check className="h-2.5 w-2.5 text-primary" />
                    <span className="text-[8.5px] text-slate-600">{f}</span>
                  </div>
                ))}
              </div>
              <div
                className={`mt-2.5 flex h-8 items-center justify-center rounded-xl text-[10px] font-semibold ${
                  p.highlight ? "bg-primary text-white" : "border border-slate-200 text-slate-700"
                }`}
              >
                Choose {p.name}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-2">
          <span className="h-5 w-5 rounded-full bg-white" />
          <p className="text-[8.5px] leading-relaxed text-slate-500">
            Payments are handled securely by XPay. Local amounts are estimates converted from USD.
          </p>
        </div>
      </div>
    </div>
  );
}