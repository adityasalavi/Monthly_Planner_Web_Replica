import { useState, type ChangeEvent, type FormEvent } from 'react';
import { FileUp, FolderOpen, Loader2, Paperclip, Trash2 } from 'lucide-react';
import {
  ACADEMIC_YEARS,
  CURRICULUM_UNIT_NOTE,
  GRADES,
  MAHARASHTRA_DISTRICTS,
  MONTHS,
  REFERENCE_ROLES,
  getSubjectMeta,
  getSubjectsForGrade,
} from '../data/maharashtraCurriculum.ts';
import type {
  GradeOption,
  MonthOption,
  PlannerFormInput,
  ReferenceRole,
  SavedAnnualPlanEntry,
  SubjectOption,
  UploadedReferenceFile,
} from '../types/planner.ts';

interface PlannerFormProps {
  formData: PlannerFormInput;
  onChange: (next: PlannerFormInput) => void;
  onSubmit: (e: FormEvent) => void;
  isGenerating: boolean;
  errorMessage: string | null;
  generationStatus: string | null;
  savedAnnualRefs: SavedAnnualPlanEntry[];
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function PlannerForm({
  formData,
  onChange,
  onSubmit,
  isGenerating,
  errorMessage,
  generationStatus,
  savedAnnualRefs,
}: PlannerFormProps) {
  const [uploadRole, setUploadRole] = useState<ReferenceRole>('annual_plan');
  const [showAdvancedSources, setShowAdvancedSources] = useState(true);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isCustomSubject, setIsCustomSubject] = useState(false);
  const [customCombinedInput, setCustomCombinedInput] = useState('');

  const selectedGradeMeta = GRADES.find((g) => g.value === formData.grade);
  const gradeSubjects = getSubjectsForGrade(formData.grade);
  const isCombinedMode = formData.planningMode === 'combined';
  const activeSubjectLabel = isCombinedMode
    ? formData.selectedSubjects.join(', ')
    : formData.subject;
  const selectedSubjectMeta = getSubjectMeta(
    isCombinedMode ? formData.selectedSubjects[0] || 'गणित' : formData.subject
  );
  const selectedMonthMeta = MONTHS.find((m) => m.value === formData.month);

  const matchingAnnualRefs = savedAnnualRefs.filter((entry) => {
    if (entry.grade !== formData.grade) return false;
    if (isCombinedMode) {
      return formData.selectedSubjects.includes(entry.subject);
    }
    return entry.subject === formData.subject;
  });

  const updateField = <K extends keyof PlannerFormInput>(key: K, value: PlannerFormInput[K]) => {
    onChange({ ...formData, [key]: value });
  };

  const toggleCombinedSubject = (subjectName: string) => {
    const exists = formData.selectedSubjects.includes(subjectName);
    const next = exists
      ? formData.selectedSubjects.filter((s) => s !== subjectName)
      : [...formData.selectedSubjects, subjectName];
    updateField('selectedSubjects', next);
  };

  const addCustomCombinedSubject = () => {
    const trimmed = customCombinedInput.trim();
    if (!trimmed) return;
    if (!formData.selectedSubjects.includes(trimmed)) {
      updateField('selectedSubjects', [...formData.selectedSubjects, trimmed]);
    }
    setCustomCombinedInput('');
  };

  const applyPresetPair = () => {
    const available = gradeSubjects.map((s) => s.value);
    if (available.includes('गणित') && available.includes('सामान्य विज्ञान')) {
      updateField('selectedSubjects', ['गणित', 'सामान्य विज्ञान']);
    } else if (available.includes('गणित') && available.includes('परिसर अभ्यास - भाग १')) {
      updateField('selectedSubjects', ['गणित', 'परिसर अभ्यास - भाग १']);
    } else if (available.includes('गणित') && available.includes('परिसर अभ्यास')) {
      updateField('selectedSubjects', ['गणित', 'परिसर अभ्यास']);
    } else {
      updateField('selectedSubjects', available.slice(0, 2));
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const nextFiles: UploadedReferenceFile[] = [...formData.uploadedFiles];

    for (const file of Array.from(files)) {
      if (file.size > 10 * 1024 * 1024) {
        setFileError(`"${file.name}" फाईल १० MB पेक्षा मोठी आहे. कृपया लहान फाईल निवडा.`);
        continue;
      }

      const isTextLike =
        file.type.startsWith('text/') ||
        file.name.endsWith('.txt') ||
        file.name.endsWith('.csv') ||
        file.name.endsWith('.md');

      if (isTextLike) {
        const textContent = await file.text();
        nextFiles.push({
          id: `file_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: file.type || 'text/plain',
          size: file.size,
          role: uploadRole,
          textContent,
        });
      } else if (
        file.type === 'application/pdf' ||
        file.type.startsWith('image/')
      ) {
        const base64Data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const result = typeof reader.result === 'string' ? reader.result : '';
            const base64 = result.includes(',') ? result.split(',')[1] : result;
            resolve(base64);
          };
          reader.onerror = () => reject(new Error('फाईल वाचताना त्रुटी आली.'));
          reader.readAsDataURL(file);
        });

        nextFiles.push({
          id: `file_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: file.type,
          size: file.size,
          role: uploadRole,
          base64Data,
        });
      } else {
        setFileError(
          `"${file.name}" हा फाईल प्रकार समर्थित नाही. कृपया PDF, प्रतिमा (JPG/PNG) किंवा TXT/CSV फाईल निवडा.`
        );
      }
    }

    updateField('uploadedFiles', nextFiles);
    e.target.value = '';
  };

  const removeUploadedFile = (fileId: string) => {
    updateField(
      'uploadedFiles',
      formData.uploadedFiles.filter((f) => f.id !== fileId)
    );
  };

  const applySavedAnnualRef = (entry: SavedAnnualPlanEntry) => {
    updateField('annualPlanText', entry.contentText);
  };

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {/* Section A: Required School & Class Metadata (8 Fields) */}
      <section className="rounded-xl border border-slate-300/90 bg-white p-5 sm:p-6">
        <div className="mb-5 border-b border-slate-100 pb-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            १. शाळा, इयत्ता व महिन्याचा तपशील
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            मासिक नियोजन पत्रकाच्या अधिकृत शीर्षकासाठी खालील सर्व ८ आवश्यक नोंदी भरा.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="academicYear"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              शैक्षणिक वर्ष *
            </label>
            <select
              id="academicYear"
              required
              value={formData.academicYear}
              onChange={(e) => updateField('academicYear', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            >
              {ACADEMIC_YEARS.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="grade" className="mb-1.5 block text-xs font-semibold text-slate-700">
              इयत्ता (१ ली ते ८ वी) *
            </label>
            <select
              id="grade"
              required
              value={formData.grade}
              onChange={(e) => {
                const nextGrade = e.target.value as GradeOption;
                const nextGradeSubjects = getSubjectsForGrade(nextGrade);
                const nextNames = nextGradeSubjects.map((s) => s.value);
                const keepCurrent =
                  isCustomSubject || nextNames.includes(formData.subject);
                const nextSubject = keepCurrent
                  ? formData.subject
                  : nextNames[0] || 'मराठी';

                const filteredCombined = formData.selectedSubjects.filter((s) =>
                  nextNames.includes(s)
                );
                const nextCombined =
                  filteredCombined.length >= 2
                    ? filteredCombined
                    : nextNames.includes('गणित') && nextNames.includes('सामान्य विज्ञान')
                      ? ['गणित', 'सामान्य विज्ञान']
                      : nextNames.slice(0, 2);

                onChange({
                  ...formData,
                  grade: nextGrade,
                  subject: nextSubject,
                  selectedSubjects: nextCombined,
                });
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            >
              {GRADES.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.value}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              नियोजन पद्धत *
            </label>
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => updateField('planningMode', 'single')}
                className={`rounded-md px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  !isCombinedMode
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                स्वतंत्र विषय
              </button>
              <button
                type="button"
                onClick={() => {
                  const available = gradeSubjects.map((s) => s.value);
                  const nextCombined =
                    formData.selectedSubjects.length >= 2
                      ? formData.selectedSubjects
                      : available.includes('गणित') && available.includes('सामान्य विज्ञान')
                        ? ['गणित', 'सामान्य विज्ञान']
                        : available.slice(0, 2);
                  onChange({
                    ...formData,
                    planningMode: 'combined',
                    selectedSubjects: nextCombined,
                  });
                }}
                className={`rounded-md px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  isCombinedMode
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                एकत्रित विषय
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="month" className="mb-1.5 block text-xs font-semibold text-slate-700">
              महिना (जून २०२६ – एप्रिल २०२७) *
            </label>
            <select
              id="month"
              required
              value={formData.month}
              onChange={(e) => updateField('month', e.target.value as MonthOption)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.value} {m.yearTag}
                </option>
              ))}
            </select>
          </div>

          {!isCombinedMode ? (
            <div className="sm:col-span-2 lg:col-span-4">
              <label htmlFor="subject" className="mb-1.5 block text-xs font-semibold text-slate-700">
                विषय निवडा (स्वतंत्र नियोजन) *
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <select
                  id="subject"
                  required={!isCustomSubject}
                  value={
                    isCustomSubject || !gradeSubjects.some((s) => s.value === formData.subject)
                      ? '__custom__'
                      : formData.subject
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__custom__') {
                      setIsCustomSubject(true);
                      updateField('subject', '');
                    } else {
                      setIsCustomSubject(false);
                      updateField('subject', val as SubjectOption);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                >
                  {gradeSubjects.map((subj) => (
                    <option key={subj.value} value={subj.value}>
                      {subj.value}
                    </option>
                  ))}
                  <option value="__custom__">इतर विषय (स्वतः नाव लिहा)</option>
                </select>
                {(isCustomSubject || !gradeSubjects.some((s) => s.value === formData.subject)) && (
                  <input
                    type="text"
                    required
                    aria-label="इतर विषयाचे नाव"
                    placeholder="उदा. संस्कृत / संगणक / सामान्य ज्ञान"
                    value={formData.subject}
                    onChange={(e) => updateField('subject', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                  />
                )}
              </div>
            </div>
          ) : (
            <div className="sm:col-span-2 lg:col-span-4 border-t border-slate-100 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div>
                  <span className="text-xs font-semibold text-slate-700">
                    एकत्रित नियोजनासाठी विषय निवडा (किमान २ विषय) *
                  </span>
                  <span className="ml-2 text-xs text-slate-500 tabular-nums">
                    निवडलेले: {formData.selectedSubjects.length}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={applyPresetPair}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-blue-700 hover:text-blue-700 whitespace-nowrap"
                  >
                    गणित + विज्ञान/परिसर
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateField(
                        'selectedSubjects',
                        gradeSubjects.map((s) => s.value)
                      )
                    }
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-blue-700 hover:text-blue-700 whitespace-nowrap"
                  >
                    सर्व विषय निवडा
                  </button>
                  <button
                    type="button"
                    onClick={() => updateField('selectedSubjects', [])}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
                  >
                    साफ करा
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from(
                  new Set([...gradeSubjects.map((s) => s.value), ...formData.selectedSubjects])
                ).map((subjName) => {
                  const checked = formData.selectedSubjects.includes(subjName);
                  return (
                    <label
                      key={subjName}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors ${
                        checked
                          ? 'border-blue-700 bg-blue-50/60 text-blue-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCombinedSubject(subjName)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                      />
                      <span className="truncate">{subjName}</span>
                    </label>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={customCombinedInput}
                  onChange={(e) => setCustomCombinedInput(e.target.value)}
                  placeholder="इतर विषय यादीत जोडायचा असल्यास नाव लिहा (उदा. संस्कृत)"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addCustomCombinedSubject}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-blue-700 hover:text-blue-700 whitespace-nowrap shrink-0"
                >
                  विषय यादीत जोडा
                </button>
              </div>

              {formData.selectedSubjects.length < 2 && (
                <p className="mt-2 text-xs font-medium text-amber-700">
                  एकत्रित नियोजनासाठी कृपया किमान २ विषय निवडा, किंवा वरील "स्वतंत्र विषय" पद्धत निवडा.
                </p>
              )}
            </div>
          )}

          <div className="sm:col-span-2">
            <label
              htmlFor="schoolName"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              शाळेचे नाव *
            </label>
            <input
              id="schoolName"
              type="text"
              required
              placeholder="उदा. जिल्हा परिषद प्राथमिक शाळा, वाघोली"
              value={formData.schoolName}
              onChange={(e) => updateField('schoolName', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div>
            <label
              htmlFor="kendraName"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              केंद्राचे नाव *
            </label>
            <input
              id="kendraName"
              type="text"
              required
              placeholder="उदा. वाघोली केंद्र"
              value={formData.kendraName}
              onChange={(e) => updateField('kendraName', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div>
            <label htmlFor="taluka" className="mb-1.5 block text-xs font-semibold text-slate-700">
              तालुका *
            </label>
            <input
              id="taluka"
              type="text"
              required
              placeholder="उदा. हवेली"
              value={formData.taluka}
              onChange={(e) => updateField('taluka', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="district" className="mb-1.5 block text-xs font-semibold text-slate-700">
              जिल्हा *
            </label>
            <input
              id="district"
              type="text"
              list="maharashtra-districts"
              required
              placeholder="उदा. पुणे"
              value={formData.district}
              onChange={(e) => updateField('district', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
            <datalist id="maharashtra-districts">
              {MAHARASHTRA_DISTRICTS.map((dist) => (
                <option key={dist} value={dist} />
              ))}
            </datalist>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="workingDaysNote"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              शालेय दिवस, सुट्ट्या व परीक्षा कालावधी (ऐच्छिक)
            </label>
            <input
              id="workingDaysNote"
              type="text"
              placeholder="उदा. २२ कामकाजाचे दिवस, १५ ऑगस्ट व गणेशोत्सव सुट्टी"
              value={formData.workingDaysNote}
              onChange={(e) => updateField('workingDaysNote', e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>
        </div>

        {/* Pedagogical Context Strip - unboxed clean typography */}
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-4 text-xs text-slate-600">
          <span>
            <strong className="text-slate-800">{selectedGradeMeta?.levelLabel}:</strong>{' '}
            {selectedGradeMeta?.pedagogyNote}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            <strong className="text-slate-800">विषय गाभा:</strong>{' '}
            {isCombinedMode
              ? activeSubjectLabel
                ? `${activeSubjectLabel} (एकत्रित व विषयानुसार स्वतंत्र पाहता/प्रिंट करता येईल)`
                : 'कृपया किमान २ विषय निवडा'
              : selectedSubjectMeta?.subtitle}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            <strong className="text-slate-800">मासिक संदर्भ:</strong>{' '}
            {selectedMonthMeta?.academicContext}
          </span>
        </div>

        <p className="mt-3 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-700">
          <strong className="font-semibold text-slate-900">नोंद :</strong> {CURRICULUM_UNIT_NOTE}
        </p>
      </section>

      {/* Section B: Optional Priority Sources (Annual Plan, Textbook, Outcomes) */}
      <section className="rounded-xl border border-slate-300/90 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              २. वार्षिक नियोजन व शैक्षणिक संदर्भ साहित्य (ऐच्छिक पण प्राधान्यक्रमानुसार)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              अधिकृत वार्षिक नियोजन (PDF/प्रतिमा/मजकूर) दिल्यास त्याच नावांचे पाठ अचूकपणे वापरले जातील. उपलब्ध नसल्यास प्रणाली स्पष्ट नोंद ठेवून महाराष्ट्र अभ्यासक्रम संदर्भ वापरेल.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAdvancedSources(!showAdvancedSources)}
            className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
          >
            {showAdvancedSources ? 'विभाग लपवा' : 'संदर्भ साहित्य जोडा'}
          </button>
        </div>

        {showAdvancedSources && (
          <div className="mt-5 space-y-5">
            {/* Load from Saved Annual Plan Vault if available */}
            {matchingAnnualRefs.length > 0 && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <FolderOpen className="h-4 w-4 text-blue-700" aria-hidden="true" />
                    <span>
                      {formData.grade} ({activeSubjectLabel}) साठी जतन केलेले वार्षिक संदर्भ उपलब्ध आहेत:
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {matchingAnnualRefs.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => applySavedAnnualRef(entry)}
                        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:border-blue-700 hover:text-blue-700"
                      >
                        "{entry.title}" लोड करा
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div>
                <label
                  htmlFor="annualPlanText"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  प्राधान्य १: या महिन्याचे / वर्षाचे अधिकृत वार्षिक नियोजन (मजकूर पेस्ट करा)
                </label>
                <textarea
                  id="annualPlanText"
                  rows={4}
                  placeholder="उदा. जून: १. भौमितिक रचना, २. पूर्णांक संख्यांचा गुणाकार व भागाकार..."
                  value={formData.annualPlanText}
                  onChange={(e) => updateField('annualPlanText', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                />
              </div>

              <div>
                <label
                  htmlFor="textbookUnitsText"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  प्राधान्य २: पाठ्यपुस्तकातील नेमके पाठ किंवा विशेष अध्यापन सूचना
                </label>
                <textarea
                  id="textbookUnitsText"
                  rows={4}
                  placeholder="पाठ्यपुस्तक निवड अनिवार्य नाही; हवे असल्यास नेमक्या पाठांची नावे किंवा वर्ग पातळीची सूचना येथे लिहा."
                  value={formData.textbookUnitsText}
                  onChange={(e) => updateField('textbookUnitsText', e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                />
              </div>
            </div>

            {/* File Upload Bar */}
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <label
                    htmlFor="uploadRole"
                    className="text-xs font-semibold text-slate-700 whitespace-nowrap"
                  >
                    दस्तऐवजाचा प्रकार:
                  </label>
                  <select
                    id="uploadRole"
                    value={uploadRole}
                    onChange={(e) => setUploadRole(e.target.value as ReferenceRole)}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-700 focus:outline-none"
                  >
                    {REFERENCE_ROLES.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-blue-700 hover:text-blue-700 whitespace-nowrap shrink-0">
                  <FileUp className="h-4 w-4" aria-hidden="true" />
                  <span>PDF / प्रतिमा / TXT अपलोड करा</span>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,image/png,image/jpeg,image/webp,.txt,.csv,.md"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>

              {fileError && (
                <p className="mt-2.5 text-xs font-medium text-red-700" role="alert">
                  {fileError}
                </p>
              )}

              {formData.uploadedFiles.length > 0 && (
                <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                  {formData.uploadedFiles.map((file) => {
                    const roleLabel =
                      REFERENCE_ROLES.find((r) => r.value === file.role)?.label || file.role;
                    return (
                      <li
                        key={file.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Paperclip className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate font-medium text-slate-900">{file.name}</span>
                          <span className="text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="shrink-0 text-slate-600">{roleLabel}</span>
                          <span className="text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="tabular-nums shrink-0 text-slate-500">
                            {formatFileSize(file.size)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeUploadedFile(file.id)}
                          aria-label={`${file.name} काढा`}
                          className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div>
              <label
                htmlFor="teacherInstructions"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                अतिरिक्त शिक्षक सूचना (ऐच्छिक)
              </label>
              <input
                id="teacherInstructions"
                type="text"
                placeholder="उदा. ग्रामीण भागातील स्थानिक साहित्यावर आधारित गटकार्य अधिक ठेवा / सेतू अभ्यासाचा समावेश करा."
                value={formData.teacherInstructions}
                onChange={(e) => updateField('teacherInstructions', e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
          </div>
        )}
      </section>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {errorMessage}
        </div>
      )}

      {generationStatus && (
        <p className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-medium text-blue-900" role="status">
          {generationStatus}
        </p>
      )}

      {/* Single Dominant Primary CTA */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-slate-500">
          आउटपुटमध्ये मूळ १० स्तंभांची रचना, क्रम व शुद्ध मराठी भाषा कायम ठेवली जाईल.
        </p>
        <button
          type="submit"
          disabled={isGenerating}
          className="inline-flex items-center justify-center gap-2.5 rounded-lg bg-blue-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-blue-400 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>१० स्तंभी मासिक नियोजन तयार होत आहे...</span>
            </>
          ) : (
            <span>अध्ययन निष्पत्ती आधारित नियोजन तयार करा</span>
          )}
        </button>
      </div>
    </form>
  );
}
