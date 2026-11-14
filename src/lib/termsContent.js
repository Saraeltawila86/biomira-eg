import { CONTACT, GOVERNING_LAW, REFUND_POLICY, isPlaceholder } from "@/lib/appConfig";

const REVIEW_NOTE = {
  en: "Draft text. It should be reviewed by a legal professional before launch.",
  ar: "نص مبدئي. يجب مراجعته من محامٍ مختص قبل الإطلاق."
};

const CONTACT_TITLE = { en: "Contact us", ar: "تواصل معنا" };

function contactLines(lang) {
  const labels =
    lang === "ar"
      ? { email: "البريد الإلكتروني", phone: "الهاتف / واتساب", facebook: "فيسبوك", website: "الموقع الإلكتروني" }
      : { email: "Email", phone: "Phone / WhatsApp", facebook: "Facebook", website: "Website" };
  const pending = lang === "ar" ? "(سيتم تحديده)" : "(to be provided)";
  const rows = [
    { label: labels.email, value: CONTACT.email },
    { label: labels.phone, value: CONTACT.phone },
    { label: labels.facebook, value: CONTACT.facebook },
    { label: labels.website, value: CONTACT.website }
  ].filter((row) => row.value);
  return rows.map((row) => `${row.label}: ${isPlaceholder(row.value) ? pending : row.value}`);
}

export function termsDocument(lang) {
  return {
    reviewNote: REVIEW_NOTE[lang] || REVIEW_NOTE.en,
    contactTitle: CONTACT_TITLE[lang] || CONTACT_TITLE.en,
    governingLaw: isPlaceholder(GOVERNING_LAW)
      ? lang === "ar"
        ? "(سيتم تحديده)"
        : "(to be provided)"
      : GOVERNING_LAW,
    sections: buildSections(lang)
  };
}

function buildSections(lang) {
  const refund = REFUND_POLICY[lang] || REFUND_POLICY.en;

  if (lang === "ar") {
    return [
      {
        title: "1. إخلاء المسؤولية الطبية",
        paragraphs: [
          "تطبيق BioMira مخصص لتسجيل ومتابعة المعلومات الصحية فقط. التطبيق ليس جهازًا طبيًا ولا يقدّم تشخيصًا أو علاجًا أو نصيحة طبية.",
          "استشر دائمًا طبيبًا مؤهلًا. لا تؤجّل أو تتجاهل نصيحة طبية بسبب أي شيء يظهر في التطبيق. في الحالات الطارئة تواصل فورًا مع خدمات الطوارئ المحلية."
        ]
      },
      {
        title: "2. استخدام الذكاء الاصطناعي",
        paragraphs: [
          "يتم إنشاء الرؤى الصحية بواسطة وكيل ذكاء اصطناعي بناءً على التقارير التي ترفعها. قد يخطئ الذكاء الاصطناعي أو يقرأ قيمة بشكل غير صحيح أو يقدّم معلومات ناقصة أو غير دقيقة.",
          "يجب عليك التحقق من كل نتيجة مع مختص رعاية صحية قبل الاعتماد عليها."
        ]
      },
      {
        title: "3. البيانات والخصوصية",
        paragraphs: [
          "نجمع بيانات الحساب (الاسم والبريد الإلكتروني)، وتقارير المختبر التي ترفعها، والقيم المستخرجة منها، ونتائج الفحوصات التي تسجّلها.",
          "تُخزَّن هذه البيانات في حسابك الخاص وتُعالَج لتشغيل التطبيق، بما في ذلك إرسال محتوى التقارير إلى خدمة ذكاء اصطناعي لاستخراج القيم وإنشاء الرؤى. لا نبيع بياناتك.",
          "يمكنك حذف حسابك وبياناتك في أي وقت من الإعدادات أو بالتواصل معنا."
        ]
      },
      {
        title: "4. الاشتراك والفوترة",
        paragraphs: [
          "الخطط المتاحة: فترة تجريبية مجانية لمدة أسبوع واحد، وخطة لعامين، وخطة لخمس سنوات. الفترة التجريبية مجانية بالكامل ولن يتم تحصيل أي مبلغ خلالها.",
          "عند انتهاء الفترة التجريبية أو الخطة المدفوعة، يتم تقييد الوصول إلى التطبيق وإعادة توجيهك إلى شاشة الخطط لاختيار خطة.",
          "تتم معالجة المدفوعات بواسطة XPay. المبالغ المعروضة بالعملة المحلية هي قيم تقريبية للاسترشاد، والمبلغ الفعلي الذي يتم تحصيله يظهر بوضوح عند الدفع."
        ]
      },
      { title: "5. سياسة الاسترداد", paragraphs: [refund] },
      {
        title: "6. مسؤوليات المستخدم",
        paragraphs: [
          "تتعهد برفع تقاريرك الخاصة أو تقارير مصرّح لك برفعها فقط.",
          "التزامك بالحفاظ على سرية بيانات الدخول الخاصة بحسابك.",
          "الحد الأدنى للعمر هو 18 عامًا."
        ]
      },
      {
        title: "7. حدود المسؤولية",
        paragraphs: [
          "يُقدَّم التطبيق \"كما هو\". لا نتحمّل مسؤولية أي قرارات صحية تُتخذ بناءً على محتوى التطبيق أو الرؤى المولّدة بالذكاء الاصطناعي، ولا عن أي أضرار مباشرة أو غير مباشرة تنشأ عن استخدامه."
        ]
      },
      {
        title: "8. إنهاء الحساب",
        paragraphs: [
          "يمكننا تعليق أو إنهاء حسابك في حال مخالفة هذه الشروط أو استخدام التطبيق بشكل يضر بالخدمة أو بمستخدمين آخرين."
        ]
      },
      {
        title: "9. تعديل الشروط",
        paragraphs: [
          "قد نحدّث هذه الشروط من وقت لآخر. سيتم إعلامك بأي تغيير جوهري، ويُعد استمرارك في استخدام التطبيق بعد التحديث موافقة على الشروط المعدّلة."
        ]
      },
      {
        title: "10. القانون الحاكم",
        paragraphs: ["تخضع هذه الشروط لقوانين: " + (isPlaceholder(GOVERNING_LAW) ? "(سيتم تحديده)" : GOVERNING_LAW) + "."]
      }
    ];
  }

  return [
    {
      title: "1. Medical disclaimer",
      paragraphs: [
        "BioMira is for record-keeping, tracking and information only. It is NOT a medical device and does not provide diagnosis, treatment or medical advice.",
        "Always consult a qualified physician. Do not delay or ignore medical advice because of anything shown in the app. In an emergency, contact your local emergency services."
      ]
    },
    {
      title: "2. AI usage",
      paragraphs: [
        "Health insights are generated by an AI agent from the reports you upload. AI can make mistakes, misread values, or give incomplete or inaccurate information.",
        "You must verify every result with a healthcare professional."
      ]
    },
    {
      title: "3. Data and privacy",
      paragraphs: [
        "We collect your account details (name and email), the lab reports you upload, the values extracted from them, and the results you record.",
        "This data is stored in your account and processed to run the app, including sending report content to an AI service to extract values and generate insights. Your data is not sold.",
        "You can delete your account and data at any time from Settings or by contacting us."
      ]
    },
    {
      title: "4. Subscription and billing",
      paragraphs: [
        "Plans: a 1-week free trial, a 2-year plan and a 5-year plan. The free trial is not charged.",
        "When the trial or a paid plan ends, access is restricted and you are redirected to the plan screen to choose a plan.",
        "Payments are processed by XPay. Local-currency amounts are informational equivalents; the actual amount billed is shown clearly at checkout."
      ]
    },
    { title: "5. Refund policy", paragraphs: [refund] },
    {
      title: "6. User responsibilities",
      paragraphs: [
        "Upload only your own reports, or reports you are authorised to upload.",
        "Keep your login credentials secure.",
        "Minimum age: 18."
      ]
    },
    {
      title: "7. Limitation of liability",
      paragraphs: [
        "The app is provided \"as is\". We are not liable for health decisions taken on the basis of the app's content or its AI-generated insights, or for any direct or indirect damages arising from its use."
      ]
    },
    {
      title: "8. Account termination",
      paragraphs: [
        "We may suspend or terminate an account that breaches these terms or that is used in a way that harms the service or other users."
      ]
    },
    {
      title: "9. Changes to these terms",
      paragraphs: [
        "We may update these terms from time to time. You will be told about any material change, and continuing to use the app after an update means you accept the revised terms."
      ]
    },
    {
      title: "10. Governing law",
      paragraphs: ["These terms are governed by the laws of " + (isPlaceholder(GOVERNING_LAW) ? "(to be provided)" : GOVERNING_LAW) + "."]
    }
  ];
}

export { contactLines };