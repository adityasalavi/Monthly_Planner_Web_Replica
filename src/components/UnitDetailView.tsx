import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Loader2, RefreshCw } from 'lucide-react';
import { TEN_COLUMNS } from '../data/maharashtraCurriculum.ts';
import type { GeneratedMonthlyPlan, MonthlyPlanUnit } from '../types/planner.ts';

interface UnitDetailViewProps {
  plan: GeneratedMonthlyPlan;
  onUpdateUnit: (unitId: string, field: keyof Omit<MonthlyPlanUnit, 'id'>, value: string) => void;
  onReplaceUnit: (unitId: string, updatedUnit: MonthlyPlanUnit) => void;
}

export function UnitDetailView({ plan, onUpdateUnit, onReplaceUnit }: UnitDetailViewProps) {
  const [selectedUnitIndex, setSelectedUnitIndex] = useState(0);
  const [refinementText, setRefinementText] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [refineError, setRefineError] = useState<string | null>(null);

  const safeIndex = Math.min(selectedUnitIndex, Math.max(0, plan.units.length - 1));
  const currentUnit = plan.units[safeIndex];

  if (!currentUnit) return null;

  const handleRegenerateUnit = async () => {
    setRefineError(null);
    setIsRefining(true);
    try {
      if (Capacitor.isNativePlatform()) {
        const { refineUnitLocally } = await import('../utils/localModel.ts');
        const unit = await refineUnitLocally(
          plan.header.grade,
          currentUnit.subjectName || plan.header.subject,
          plan.header.month,
          currentUnit,
          refinementText
        );
        onReplaceUnit(currentUnit.id, unit);
      } else {
        const response = await fetch('/api/regenerate-unit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
          grade: plan.header.grade,
          subject: currentUnit.subjectName || plan.header.subject,
          month: plan.header.month,
          unit: currentUnit,
          refinementInstruction: refinementText,
          }),
        });
        const data = (await response.json()) as { unit?: MonthlyPlanUnit; error?: string };
        if (!response.ok || !data.unit) {
          throw new Error(data.error || 'घटक सुधारताना अडचण आली.');
        }
        onReplaceUnit(currentUnit.id, data.unit);
      }
      setRefinementText('');
    } catch (err: unknown) {
      setRefineError(err instanceof Error ? err.message : 'घटक सुधारताना त्रुटी आली.');
    } finally {
      setIsRefining(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Unit Selector Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-300/80 pb-4">
        {plan.units.map((unit, idx) => {
          const active = idx === safeIndex;
          return (
            <button
              key={unit.id}
              type="button"
              onClick={() => setSelectedUnitIndex(idx)}
              className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:text-slate-900'
              }`}
            >
              <span className="tabular-nums mr-1.5">{idx + 1}.</span>
              <span className="max-w-[220px] truncate inline-block align-bottom">
                {unit.lessonUnit}
              </span>
            </button>
          );
        })}
      </div>

      {/* Single-Unit Complete Pedagogical Guide */}
      <div className="rounded-xl border border-slate-300/90 bg-white divide-y divide-slate-200">
        {TEN_COLUMNS.map((col) => (
          <div key={col.key} className="grid grid-cols-1 gap-3 p-4 sm:p-5 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <div className="text-sm font-bold text-slate-900">
                <span className="font-mono-tabular mr-1.5 text-blue-700">
                  {col.marathiIndex}.
                </span>
                {col.title}
              </div>
              <p className="mt-1 text-xs text-slate-500">{col.purpose}</p>
            </div>
            <div className="lg:col-span-8">
              <textarea
                rows={col.key === 'lessonUnit' ? 2 : 4}
                value={currentUnit[col.key] || ''}
                onChange={(e) => onUpdateUnit(currentUnit.id, col.key, e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-blue-700 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        ))}
      </div>

      {/* AI Single-Unit Refinement Control */}
      <div className="rounded-xl border border-slate-300/90 bg-white p-5">
        <h3 className="font-display text-sm font-bold text-slate-900">
          निवडलेल्या घटकामध्ये AI द्वारे सुधारणा करा
        </h3>
        <p className="mt-1 text-xs text-slate-600">
          या एकाच पाठासाठी अधिक कृती, सोपी भाषा, अतिरिक्त क्षमताधारित प्रश्न किंवा वेगळे स्थानिक साहित्य हवे असल्यास खाली सूचना लिहा.
        </p>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={refinementText}
            onChange={(e) => setRefinementText(e.target.value)}
            placeholder="उदा. मूल्यमापनामध्ये ५ व्यावहारिक उदाहरणे आणि गटकार्यासाठी दोन गट कृती जोडा."
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
          />
          <button
            type="button"
            disabled={isRefining}
            onClick={handleRegenerateUnit}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:bg-slate-400 whitespace-nowrap shrink-0"
          >
            {isRefining ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>सुधारित होत आहे...</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>हा घटक सुधारित करा</span>
              </>
            )}
          </button>
        </div>
        {refineError && (
          <p className="mt-2 text-xs font-medium text-red-700" role="alert">
            {refineError}
          </p>
        )}
      </div>
    </div>
  );
}
