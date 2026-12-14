import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { GRADES, getSubjectsForGrade } from '../data/maharashtraCurriculum.ts';
import type { GradeOption, SavedAnnualPlanEntry, SubjectOption } from '../types/planner.ts';

interface AnnualReferencesVaultProps {
  entries: SavedAnnualPlanEntry[];
  onSaveEntry: (entry: SavedAnnualPlanEntry) => void;
  onDeleteEntry: (id: string) => void;
  onUseEntryInCreate: (entry: SavedAnnualPlanEntry) => void;
}

export function AnnualReferencesVault({
  entries,
  onSaveEntry,
  onDeleteEntry,
  onUseEntryInCreate,
}: AnnualReferencesVaultProps) {
  const [grade, setGrade] = useState<GradeOption>('इयत्ता ६ वी');
  const [subject, setSubject] = useState<SubjectOption>('मराठी');
  const [title, setTitle] = useState('');
  const [contentText, setContentText] = useState('');

  const availableSubjects = getSubjectsForGrade(grade);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !contentText.trim()) return;

    onSaveEntry({
      id: `annual_${Date.now()}`,
      grade,
      subject,
      academicYear: '2026-27',
      title: title.trim(),
      contentText: contentText.trim(),
      updatedAt: new Date().toISOString(),
    });
    setTitle('');
    setContentText('');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-300/80 pb-4">
        <h2 className="font-display text-xl font-bold text-slate-900">
          वार्षिक नियोजन संदर्भ संग्रह (२०२६-२७)
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          तुमच्या शाळेचे अधिकृत वार्षिक नियोजन येथे एकदाच जतन करा. जून ते एप्रिल प्रत्येक महिन्याचे नियोजन करताना ते थेट वापरता येईल.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-xl border border-slate-300/90 bg-white p-5 space-y-4 h-fit"
        >
          <h3 className="font-display text-base font-bold text-slate-900">
            नवीन वार्षिक संदर्भ जोडा
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="vault-grade"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                इयत्ता
              </label>
              <select
                id="vault-grade"
                value={grade}
                onChange={(e) => {
                  const nextGrade = e.target.value as GradeOption;
                  const nextSubjects = getSubjectsForGrade(nextGrade);
                  setGrade(nextGrade);
                  if (!nextSubjects.some((s) => s.value === subject)) {
                    setSubject(nextSubjects[0]?.value || 'मराठी');
                  }
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
              >
                {GRADES.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.value}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="vault-subject"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                विषय
              </label>
              <select
                id="vault-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value as SubjectOption)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
              >
                {availableSubjects.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.value}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="vault-title"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              संदर्भाचे नाव *
            </label>
            <input
              id="vault-title"
              type="text"
              required
              placeholder="उदा. शाळा वार्षिक नियोजन २०२६-२७"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="vault-content"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              महिन्यानुसार पाठ / घटक यादी *
            </label>
            <textarea
              id="vault-content"
              rows={7}
              required
              placeholder={'जून: १. ...\nजुलै: २. ..., ३. ...\nऑगस्ट: ४. ...'}
              value={contentText}
              onChange={(e) => setContentText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            <span>वार्षिक संदर्भ जतन करा</span>
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {entries.length === 0 ? (
            <div className="rounded-xl border border-slate-300/90 bg-white p-8 text-center text-sm text-slate-600">
              अद्याप कोणताही वार्षिक संदर्भ जतन केलेला नाही. डाव्या बाजूचा फॉर्म भरून तुम्ही इयत्तानिहाय वार्षिक नियोजन जतन करू शकता.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 rounded-xl border border-slate-300/90 bg-white">
              {entries.map((entry) => (
                <div key={entry.id} className="p-5 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h4 className="font-display text-base font-bold text-slate-900">
                        {entry.title}
                      </h4>
                      <div className="mt-0.5 text-xs text-slate-600">
                        {entry.grade} · {entry.subject} · {entry.academicYear}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onUseEntryInCreate(entry)}
                        className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                      >
                        नियोजनात वापरा
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(entry.id)}
                        aria-label="संदर्भ हटवा"
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700 bg-slate-50 rounded-lg p-3 border border-slate-100 max-h-40 overflow-y-auto">
                    {entry.contentText}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
