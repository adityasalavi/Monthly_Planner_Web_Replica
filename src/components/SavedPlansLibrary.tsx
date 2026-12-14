import { useState } from 'react';
import { FileSpreadsheet, FileText, FolderOpen, Trash2 } from 'lucide-react';
import { GRADES, MONTHS, SUBJECTS } from '../data/maharashtraCurriculum.ts';
import type { GeneratedMonthlyPlan } from '../types/planner.ts';
import { exportPlanToCsv, exportPlanToWordDoc } from '../utils/exportPlan.ts';

interface SavedPlansLibraryProps {
  plans: GeneratedMonthlyPlan[];
  onOpenPlan: (plan: GeneratedMonthlyPlan) => void;
  onDeletePlan: (planId: string) => void;
  onGoToCreate: () => void;
}

export function SavedPlansLibrary({
  plans,
  onOpenPlan,
  onDeletePlan,
  onGoToCreate,
}: SavedPlansLibraryProps) {
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');

  const allFilterSubjects = Array.from(
    new Set([
      ...SUBJECTS.map((s) => s.value),
      ...plans.map((p) => p.header.subject).filter(Boolean),
    ])
  );

  const filtered = plans.filter((p) => {
    if (gradeFilter !== 'all' && p.header.grade !== gradeFilter) return false;
    if (
      subjectFilter !== 'all' &&
      p.header.subject !== subjectFilter &&
      !(p.header.subjects || []).includes(subjectFilter)
    ) {
      return false;
    }
    if (monthFilter !== 'all' && p.header.month !== monthFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-300/80 pb-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            जतन केलेली मासिक नियोजने
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            तुमच्या ब्राउझरमध्ये सुरक्षितपणे जतन केलेली सर्व मासिक नियोजने येथून पुन्हा उघडा किंवा डाउनलोड करा.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="इयत्तेनुसार फिल्टर"
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
          >
            <option value="all">सर्व इयत्ता</option>
            {GRADES.map((g) => (
              <option key={g.value} value={g.value}>
                {g.value}
              </option>
            ))}
          </select>

          <select
            aria-label="विषयानुसार फिल्टर"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
          >
            <option value="all">सर्व विषय</option>
            {allFilterSubjects.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
          </select>

          <select
            aria-label="महिन्यानुसार फिल्टर"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
          >
            <option value="all">सर्व महिने</option>
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.value}
              </option>
            ))}
          </select>
        </div>
      </div>

      {plans.length === 0 ? (
        <div className="rounded-xl border border-slate-300/90 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-800">
            अद्याप कोणतेही मासिक नियोजन जतन केलेले नाही.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            नियोजन तयार केल्यानंतर "जतन करा" बटणावर क्लिक केल्यास ते येथे कायमस्वरूपी दिसेल.
          </p>
          <button
            type="button"
            onClick={onGoToCreate}
            className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            पहिले नियोजन तयार करा
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-300/90 bg-white p-8 text-center text-sm text-slate-600">
          निवडलेल्या फिल्टरनुसार कोणतेही नियोजन सापडले नाही.
        </div>
      ) : (
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-300/90 bg-white">
          {filtered.map((plan) => (
            <div
              key={plan.id}
              className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <h3 className="font-display text-base font-bold text-slate-900">
                  {plan.header.grade} · {plan.header.subject} · {plan.header.month}{' '}
                  {plan.header.academicYear}
                </h3>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                  <span>{plan.header.schoolName}</span>
                  <span aria-hidden="true">·</span>
                  <span>ता. {plan.header.taluka}, जि. {plan.header.district}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{plan.units.length} घटक</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {new Date(plan.updatedAt).toLocaleDateString('mr-IN')}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenPlan(plan)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>उघडा</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportPlanToCsv(plan)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportPlanToWordDoc(plan)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Word</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePlan(plan.id)}
                  aria-label="नियोजन हटवा"
                  className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
