import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { GeneratedMonthlyPlan } from '../types/planner.ts';

interface QualityReportViewProps {
  plan: GeneratedMonthlyPlan;
}

export function QualityReportView({ plan }: QualityReportViewProps) {
  const { qualityReport, header } = plan;

  return (
    <div className="space-y-6">
      {/* Annual Plan Availability & Source Honesty Notice */}
      <section
        className={`rounded-xl border p-5 ${
          qualityReport.annualPlanProvided
            ? 'border-emerald-200 bg-emerald-50/50'
            : 'border-amber-200 bg-amber-50/60'
        }`}
      >
        <div className="flex items-start gap-3">
          {qualityReport.annualPlanProvided ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
          )}
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              {qualityReport.annualPlanProvided
                ? 'अधिकृत वार्षिक नियोजन संदर्भ वापरला आहे'
                : 'वार्षिक नियोजन उपलब्ध नसल्याची स्पष्ट नोंद'}
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-700">
              {qualityReport.annualPlanStatus}
            </p>
            <p className="mt-2 text-xs text-slate-600">
              <strong>शालेय कामकाजाचे दिवस नोंद:</strong> {header.workingDaysInfo}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Source Priority Used */}
        <section className="rounded-xl border border-slate-300/90 bg-white p-5">
          <h3 className="font-display text-base font-bold text-slate-900">
            माहिती स्रोतांचा प्राधान्यक्रम
          </h3>
          <ol className="mt-3 space-y-2 text-sm text-slate-700 list-decimal list-inside">
            {qualityReport.sourcePriorityUsed.map((src, i) => (
              <li key={i} className="leading-relaxed">
                {src}
              </li>
            ))}
          </ol>
        </section>

        {/* Discrepancies & Missing Info */}
        <section className="rounded-xl border border-slate-300/90 bg-white p-5 space-y-4">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              संदर्भ विसंगती व उपलब्ध नसलेली माहिती
            </h3>
            {qualityReport.discrepancies.length === 0 &&
            qualityReport.missingInfoNotices.length === 0 ? (
              <p className="mt-2 text-sm text-slate-600">
                कोणतीही मोठी विसंगती आढळली नाही.
              </p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm text-slate-700">
                {qualityReport.discrepancies.map((item, i) => (
                  <li key={`disc_${i}`} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <span>{item}</span>
                  </li>
                ))}
                {qualityReport.missingInfoNotices.map((item, i) => (
                  <li key={`miss_${i}`} className="flex items-start gap-2">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* 12-Point Quality Checklist (Section 13) */}
      <section className="rounded-xl border border-slate-300/90 bg-white p-5">
        <h3 className="font-display text-base font-bold text-slate-900">
          अंतिम गुणवत्ता तपासणी अहवाल
        </h3>
        <div className="mt-4 divide-y divide-slate-100">
          {qualityReport.verificationChecklist.map((item, idx) => (
            <div
              key={idx}
              className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <div className="flex items-start gap-2.5">
                <span className="font-mono-tabular text-xs font-semibold text-slate-500 mt-0.5">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <div>
                  <div className="text-sm font-medium text-slate-900">{item.criterion}</div>
                  {item.note && <p className="text-xs text-slate-600">{item.note}</p>}
                </div>
              </div>
              <span
                className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                  item.passed ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {item.passed ? 'पूर्ण / योग्य' : 'तपासणी आवश्यक'}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
