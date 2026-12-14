import { useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { TEN_COLUMNS } from '../data/maharashtraCurriculum.ts';
import type { GeneratedMonthlyPlan, MonthlyPlanUnit } from '../types/planner.ts';

interface TenColumnRegisterProps {
  plan: GeneratedMonthlyPlan;
  onUpdateUnit: (unitId: string, field: keyof Omit<MonthlyPlanUnit, 'id'>, value: string) => void;
  onAddUnit: () => void;
  onDeleteUnit: (unitId: string) => void;
}

export function TenColumnRegister({
  plan,
  onUpdateUnit,
  onAddUnit,
  onDeleteUnit,
}: TenColumnRegisterProps) {
  const [editingCell, setEditingCell] = useState<{
    unitId: string;
    field: keyof Omit<MonthlyPlanUnit, 'id'>;
    draft: string;
  } | null>(null);

  const startEditing = (
    unitId: string,
    field: keyof Omit<MonthlyPlanUnit, 'id'>,
    currentValue: string
  ) => {
    setEditingCell({ unitId, field, draft: currentValue });
  };

  const commitEdit = () => {
    if (!editingCell) return;
    onUpdateUnit(editingCell.unitId, editingCell.field, editingCell.draft.trim());
    setEditingCell(null);
  };

  const cancelEdit = () => {
    setEditingCell(null);
  };

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <p>
          कोणत्याही रकान्यावर क्लिक करून तुम्ही मजकूर थेट संपादित (Edit) करू शकता. आडव्या दिशेने सर्व १० स्तंभ पाहण्यासाठी तक्ता स्क्रोल करा.
        </p>
        <button
          type="button"
          onClick={onAddUnit}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-blue-700 hover:text-blue-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>नवीन घटक ओळ जोडा</span>
        </button>
      </div>

      <div className="register-scroll overflow-x-auto rounded-xl border border-slate-300/90 bg-white print:overflow-visible print:rounded-none print:border-0">
        <table className="print-register-table w-full border-collapse text-left text-xs leading-relaxed text-slate-800">
          <thead>
            <tr className="bg-slate-100 text-slate-900">
              {TEN_COLUMNS.map((col, idx) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`border-b border-r border-slate-200 px-3 py-3 align-top font-semibold ${col.minWidthClass} ${
                    idx === 0
                      ? 'sticky left-0 z-20 bg-slate-100 shadow-[1px_0_0_0_#e2e8f0] print:static print:shadow-none'
                      : ''
                  }`}
                >
                  <div className="flex items-start gap-1.5">
                    <span className="font-mono-tabular shrink-0 text-blue-700 print:text-slate-900">
                      {col.marathiIndex}.
                    </span>
                    <span>{col.title}</span>
                  </div>
                </th>
              ))}
              <th
                scope="col"
                className="no-print w-12 border-b border-slate-200 px-2 py-3 text-center font-semibold"
              >
                कृती
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {plan.units.map((unit) => (
              <tr key={unit.id} className="group hover:bg-slate-50/70">
                {TEN_COLUMNS.map((col, idx) => {
                  const isEditing =
                    editingCell?.unitId === unit.id && editingCell?.field === col.key;
                  const value = unit[col.key] || '';

                  return (
                    <td
                      key={col.key}
                      className={`border-r border-slate-200 px-3 py-3 align-top ${
                        idx === 0
                          ? 'sticky left-0 z-10 bg-white font-semibold text-slate-900 shadow-[1px_0_0_0_#e2e8f0] group-hover:bg-slate-50 print:static print:shadow-none'
                          : ''
                      }`}
                    >
                      {isEditing ? (
                        <div className="no-print space-y-2">
                          <textarea
                            rows={6}
                            value={editingCell.draft}
                            onChange={(e) =>
                              setEditingCell({ ...editingCell, draft: e.target.value })
                            }
                            className="w-full rounded-md border border-blue-700 bg-white p-2 text-xs leading-relaxed text-slate-900 focus:outline-none"
                            autoFocus
                          />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={commitEdit}
                              className="inline-flex items-center gap-1 rounded bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-800"
                            >
                              <Check className="h-3 w-3" />
                              <span>जतन</span>
                            </button>
                            <button
                              type="button"
                              onClick={cancelEdit}
                              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                            >
                              <X className="h-3 w-3" />
                              <span>रद्द</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="relative">
                          <div className="whitespace-pre-line pr-5">{value || '—'}</div>
                          <button
                            type="button"
                            onClick={() => startEditing(unit.id, col.key, value)}
                            title={`${col.title} संपादित करा`}
                            aria-label={`${col.title} संपादित करा`}
                            className="no-print absolute right-0 top-0 rounded p-1 text-slate-400 opacity-0 transition-opacity hover:bg-slate-200/70 hover:text-slate-800 group-hover:opacity-100 focus:opacity-100"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </td>
                  );
                })}
                <td className="no-print px-2 py-3 text-center align-top">
                  <button
                    type="button"
                    disabled={plan.units.length <= 1}
                    onClick={() => onDeleteUnit(unit.id)}
                    title="ही ओळ काढा"
                    aria-label="ही ओळ काढा"
                    className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
