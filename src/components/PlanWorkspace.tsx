import { useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Check, Copy, FileSpreadsheet, FileText, Printer, Save } from 'lucide-react';
import { CURRICULUM_UNIT_NOTE } from '../data/maharashtraCurriculum.ts';
import type { GeneratedMonthlyPlan, MonthlyPlanUnit } from '../types/planner.ts';
import {
  copyPlanToClipboard,
  exportPlanToCsv,
  exportPlanToWordDoc,
} from '../utils/exportPlan.ts';
import { QualityReportView } from './QualityReportView.tsx';
import { TenColumnRegister } from './TenColumnRegister.tsx';
import { UnitDetailView } from './UnitDetailView.tsx';
import { NativePrint } from '../utils/nativePrint.ts';

type RegisterTab = 'table' | 'units' | 'quality';

interface PlanWorkspaceProps {
  plan: GeneratedMonthlyPlan;
  isSaved: boolean;
  onSavePlan: () => void;
  onUpdateUnit: (unitId: string, field: keyof Omit<MonthlyPlanUnit, 'id'>, value: string) => void;
  onReplaceUnit: (unitId: string, updatedUnit: MonthlyPlanUnit) => void;
  onAddUnit: (subjectName?: string) => void;
  onDeleteUnit: (unitId: string) => void;
  onBackToForm: () => void;
}

export function PlanWorkspace({
  plan,
  isSaved,
  onSavePlan,
  onUpdateUnit,
  onReplaceUnit,
  onAddUnit,
  onDeleteUnit,
  onBackToForm,
}: PlanWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<RegisterTab>('table');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [copied, setCopied] = useState(false);

  const availableSubjects = useMemo(() => {
    const fromUnits = plan.units
      .map((u) => u.subjectName?.trim())
      .filter((s): s is string => Boolean(s));
    const fromHeader = (plan.header.subjects || []).map((s) => s.trim()).filter(Boolean);
    return Array.from(new Set([...fromHeader, ...fromUnits]));
  }, [plan.header.subjects, plan.units]);

  useEffect(() => {
    setSubjectFilter('all');
  }, [plan.id]);

  const isMultiSubjectPlan = availableSubjects.length > 1;

  const filteredPlan = useMemo<GeneratedMonthlyPlan>(() => {
    if (!isMultiSubjectPlan || subjectFilter === 'all') {
      return plan;
    }
    const matchingUnits = plan.units.filter(
      (u) =>
        u.subjectName?.trim() === subjectFilter ||
        u.lessonUnit.includes(`[${subjectFilter}]`)
    );
    return {
      ...plan,
      header: {
        ...plan.header,
        subject: subjectFilter,
      },
      units: matchingUnits,
    };
  }, [isMultiSubjectPlan, plan, subjectFilter]);

  const handleCopy = async () => {
    const ok = await copyPlanToClipboard(filteredPlan);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handlePrint = () => {
    setActiveTab('table');
    setTimeout(async () => {
      try {
        if (Capacitor.isNativePlatform()) {
          await NativePrint.print({
            jobName: `मासिक नियोजन - ${plan.header.grade} - ${plan.header.month}`,
          });
        } else {
          window.print();
        }
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'अज्ञात त्रुटी';
        window.alert(`PDF / प्रिंट तयार करता आली नाही: ${message}`);
      }
    }, 80);
  };

  const { header } = filteredPlan;

  return (
    <div className="space-y-6 print-container">
      {/* Toolbar (hidden on print) */}
      <div className="no-print space-y-3 border-b border-slate-300/80 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('table')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'table'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              १० स्तंभी तक्ता (रजिस्टर)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('units')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'units'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              घटकनिहाय मार्गदर्शक ({filteredPlan.units.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('quality')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'quality'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              गुणवत्ता व संदर्भ नोंद
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onBackToForm}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              तपशील बदला
            </button>
            <button
              type="button"
              onClick={onSavePlan}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isSaved
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-slate-300 bg-white text-slate-800 hover:border-blue-700 hover:text-blue-700'
              }`}
            >
              {isSaved ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
              <span>{isSaved ? 'जतन केले' : 'जतन करा'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:border-blue-700 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'कॉपी झाले' : 'कॉपी करा'}</span>
            </button>
            <button
              type="button"
              onClick={() => exportPlanToCsv(filteredPlan)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:border-blue-700 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Excel (.csv)</span>
            </button>
            <button
              type="button"
              onClick={() => exportPlanToWordDoc(filteredPlan)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:border-blue-700 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Word (.doc)</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>प्रिंट / PDF</span>
            </button>
          </div>
        </div>

        {/* Combined vs Separate Subject Filter Bar for Multi-Subject Plans */}
        {isMultiSubjectPlan && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-semibold text-slate-600">
                विषय दृश्य / एक्सपोर्ट:
              </span>
              <button
                type="button"
                onClick={() => setSubjectFilter('all')}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  subjectFilter === 'all'
                    ? 'border-blue-700 bg-blue-700 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                }`}
              >
                सर्व विषय एकत्र ({plan.units.length})
              </button>
              {availableSubjects.map((subj) => {
                const count = plan.units.filter(
                  (u) => u.subjectName?.trim() === subj || u.lessonUnit.includes(`[${subj}]`)
                ).length;
                const active = subjectFilter === subj;
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => setSubjectFilter(subj)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'border-blue-700 bg-blue-700 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    {subj} ({count})
                  </button>
                );
              })}
            </div>
            <span className="text-xs text-slate-500">
              निवडलेल्या विषयानुसारच प्रिंट, Excel व Word फाईल तयार होईल.
            </span>
          </div>
        )}
      </div>

      {/* Section 12 Official Header Block (Shown on Screen & Print) */}
      <section className="rounded-xl border border-slate-300/90 bg-white p-5 sm:p-6 print:rounded-none print:border-slate-700 print:p-3">
        <div className="text-center border-b border-slate-200 pb-3.5 print:border-slate-700 print:pb-2">
          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 print:text-base">
            अध्ययन निष्पत्तीवर आधारित मासिक नियोजन
          </h2>
          {plan.summaryNote && (
            <p className="no-print mt-1.5 mx-auto max-w-3xl text-xs text-slate-600">
              {plan.summaryNote}
            </p>
          )}
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm sm:grid-cols-4 print:mt-2.5 print:grid-cols-4 print:gap-y-1 print:text-xs">
          <div>
            <dt className="text-xs font-medium text-slate-500">शाळेचे नाव:</dt>
            <dd className="font-semibold text-slate-900">{header.schoolName}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">केंद्र:</dt>
            <dd className="font-semibold text-slate-900">{header.kendraName}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">तालुका:</dt>
            <dd className="font-semibold text-slate-900">{header.taluka}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">जिल्हा:</dt>
            <dd className="font-semibold text-slate-900">{header.district}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">शैक्षणिक वर्ष:</dt>
            <dd className="font-semibold tabular-nums text-slate-900">{header.academicYear}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">इयत्ता:</dt>
            <dd className="font-semibold text-slate-900">{header.grade}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">विषय:</dt>
            <dd className="font-semibold text-slate-900">{header.subject}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">महिना:</dt>
            <dd className="font-semibold text-slate-900">{header.month}</dd>
          </div>
        </dl>

        {!plan.qualityReport.annualPlanProvided && (
          <div className="no-print mt-4 border-t border-slate-100 pt-3 text-xs text-amber-800">
            <strong>सूचना:</strong> {plan.qualityReport.annualPlanStatus}
          </div>
        )}

        <p className="mt-4 border-t border-slate-200 pt-3 text-xs leading-relaxed text-slate-700 print:mt-2.5 print:border-slate-700 print:pt-2 print:text-[10.5px] print:text-slate-900">
          <strong className="font-semibold text-slate-900">नोंद :</strong> {CURRICULUM_UNIT_NOTE}
        </p>
      </section>

      {/* Active View Body */}
      {activeTab === 'table' && (
        <TenColumnRegister
          plan={filteredPlan}
          onUpdateUnit={onUpdateUnit}
          onAddUnit={() => onAddUnit(subjectFilter !== 'all' ? subjectFilter : undefined)}
          onDeleteUnit={onDeleteUnit}
        />
      )}

      {activeTab === 'units' && (
        <UnitDetailView
          plan={filteredPlan}
          onUpdateUnit={onUpdateUnit}
          onReplaceUnit={onReplaceUnit}
        />
      )}

      {activeTab === 'quality' && <QualityReportView plan={plan} />}
    </div>
  );
}
