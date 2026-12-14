/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState, type FormEvent } from 'react';
import { Capacitor } from '@capacitor/core';
import { WifiOff } from 'lucide-react';
import { AnnualReferencesVault } from './components/AnnualReferencesVault.tsx';
import { PlannerForm } from './components/PlannerForm.tsx';
import { PlanWorkspace } from './components/PlanWorkspace.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { SavedPlansLibrary } from './components/SavedPlansLibrary.tsx';
import { TopBar, type ActiveSection } from './components/TopBar.tsx';
import { useOnlineStatus } from './hooks/usePWAInstall.ts';
import type {
  GeneratedMonthlyPlan,
  MonthlyPlanUnit,
  PlannerFormInput,
  SavedAnnualPlanEntry,
} from './types/planner.ts';
import {
  loadAnnualPlanRefs,
  loadSavedPlans,
  loadSchoolProfile,
  persistAnnualPlanRefs,
  persistSavedPlans,
  saveSchoolProfile,
} from './utils/storage.ts';

function createInitialFormState(): PlannerFormInput {
  const profile = loadSchoolProfile();
  return {
    academicYear: profile.academicYear || '2026-27',
    schoolName: profile.schoolName,
    kendraName: profile.kendraName,
    taluka: profile.taluka,
    district: profile.district,
    grade: 'इयत्ता ६ वी',
    planningMode: 'single',
    subject: 'गणित',
    selectedSubjects: ['गणित', 'सामान्य विज्ञान'],
    month: 'जून',
    workingDaysNote: '',
    annualPlanText: '',
    textbookUnitsText: '',
    teacherInstructions: '',
    uploadedFiles: [],
  };
}

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('create');
  const [formData, setFormData] = useState<PlannerFormInput>(() => createInitialFormState());
  const [activePlan, setActivePlan] = useState<GeneratedMonthlyPlan | null>(null);
  const [savedPlans, setSavedPlans] = useState<GeneratedMonthlyPlan[]>(() => loadSavedPlans());
  const [annualRefs, setAnnualRefs] = useState<SavedAnnualPlanEntry[]>(() =>
    loadAnnualPlanRefs()
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [generationStatus, setGenerationStatus] = useState<string | null>(null);
  const isOnline = useOnlineStatus();
  const isNativeApp = Capacitor.isNativePlatform();

  useEffect(() => {
    saveSchoolProfile({
      academicYear: formData.academicYear,
      schoolName: formData.schoolName,
      kendraName: formData.kendraName,
      taluka: formData.taluka,
      district: formData.district,
    });
  }, [
    formData.academicYear,
    formData.schoolName,
    formData.kendraName,
    formData.taluka,
    formData.district,
  ]);

  const handleGeneratePlan = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setGenerationStatus(null);

    if (formData.planningMode === 'combined' && formData.selectedSubjects.length < 2) {
      setErrorMessage('एकत्रित नियोजनासाठी कृपया किमान २ विषय निवडा.');
      return;
    }

    setIsGenerating(true);

    try {
      let plan: GeneratedMonthlyPlan;
      if (isNativeApp) {
        const { generatePlanLocally } = await import('./utils/localModel.ts');
        plan = await generatePlanLocally(formData, setGenerationStatus);
      } else {
        const response = await fetch('/api/generate-plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        });

        const data = (await response.json()) as {
          plan?: GeneratedMonthlyPlan;
          error?: string;
        };

        if (!response.ok || !data.plan) {
          throw new Error(data.error || 'मासिक नियोजन तयार करताना अडचण आली.');
        }
        plan = data.plan;
      }

      setGenerationStatus(null);
      setActivePlan(plan);
      setActiveSection('register');
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'मासिक नियोजन तयार करताना अनपेक्षित त्रुटी आली.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const syncUpdatedPlan = (nextPlan: GeneratedMonthlyPlan) => {
    setActivePlan(nextPlan);
    setSavedPlans((prev) => {
      const exists = prev.some((p) => p.id === nextPlan.id);
      if (!exists) return prev;
      const updatedList = prev.map((p) => (p.id === nextPlan.id ? nextPlan : p));
      persistSavedPlans(updatedList);
      return updatedList;
    });
  };

  const handleUpdateUnit = (
    unitId: string,
    field: keyof Omit<MonthlyPlanUnit, 'id'>,
    value: string
  ) => {
    if (!activePlan) return;
    const nextPlan: GeneratedMonthlyPlan = {
      ...activePlan,
      updatedAt: new Date().toISOString(),
      units: activePlan.units.map((u) => (u.id === unitId ? { ...u, [field]: value } : u)),
    };
    syncUpdatedPlan(nextPlan);
  };

  const handleReplaceUnit = (unitId: string, updatedUnit: MonthlyPlanUnit) => {
    if (!activePlan) return;
    const nextPlan: GeneratedMonthlyPlan = {
      ...activePlan,
      updatedAt: new Date().toISOString(),
      units: activePlan.units.map((u) => (u.id === unitId ? updatedUnit : u)),
    };
    syncUpdatedPlan(nextPlan);
  };

  const handleAddUnit = (subjectName?: string) => {
    if (!activePlan) return;
    const resolvedSubject = subjectName || activePlan.header.subjects?.[0] || activePlan.header.subject;
    const blankUnit: MonthlyPlanUnit = {
      id: `unit_${Date.now()}`,
      subjectName: resolvedSubject,
      lessonUnit: subjectName ? `[${subjectName}] नवीन पाठ / घटक` : 'नवीन पाठ / घटक',
      content: '',
      learningOutcomes: '',
      microOutcomes: '',
      teacherGuidedSession: '',
      groupWorkSession: '',
      individualPractice: '',
      materialsAndPrep: '',
      assessment: '',
      parentActivities: '',
    };
    const nextPlan: GeneratedMonthlyPlan = {
      ...activePlan,
      updatedAt: new Date().toISOString(),
      units: [...activePlan.units, blankUnit],
    };
    syncUpdatedPlan(nextPlan);
  };

  const handleDeleteUnit = (unitId: string) => {
    if (!activePlan || activePlan.units.length <= 1) return;
    const nextPlan: GeneratedMonthlyPlan = {
      ...activePlan,
      updatedAt: new Date().toISOString(),
      units: activePlan.units.filter((u) => u.id !== unitId),
    };
    syncUpdatedPlan(nextPlan);
  };

  const handleSaveCurrentPlan = () => {
    if (!activePlan) return;
    setSavedPlans((prev) => {
      const exists = prev.some((p) => p.id === activePlan.id);
      const nextList = exists
        ? prev.map((p) => (p.id === activePlan.id ? activePlan : p))
        : [activePlan, ...prev];
      persistSavedPlans(nextList);
      return nextList;
    });
  };

  const handleDeleteSavedPlan = (planId: string) => {
    setSavedPlans((prev) => {
      const nextList = prev.filter((p) => p.id !== planId);
      persistSavedPlans(nextList);
      return nextList;
    });
  };

  const handleSaveAnnualRef = (entry: SavedAnnualPlanEntry) => {
    setAnnualRefs((prev) => {
      const next = [entry, ...prev];
      persistAnnualPlanRefs(next);
      return next;
    });
  };

  const handleDeleteAnnualRef = (id: string) => {
    setAnnualRefs((prev) => {
      const next = prev.filter((e) => e.id !== id);
      persistAnnualPlanRefs(next);
      return next;
    });
  };

  const handleUseAnnualRefInCreate = (entry: SavedAnnualPlanEntry) => {
    setFormData((prev) => ({
      ...prev,
      grade: entry.grade,
      subject: entry.subject,
      annualPlanText: entry.contentText,
    }));
    setActiveSection('create');
  };

  const handleStartNewPlan = () => {
    setErrorMessage(null);
    setActiveSection('create');
  };

  const isCurrentPlanSaved = activePlan ? savedPlans.some((p) => p.id === activePlan.id) : false;

  return (
    <div className="min-h-screen app-canvas-bg page-shell-frame text-slate-900 flex flex-col">
      <TopBar
        activeSection={activeSection}
        onNavigate={setActiveSection}
        hasActivePlan={activePlan !== null}
        savedPlansCount={savedPlans.length}
        onStartNewPlan={handleStartNewPlan}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 print:p-0">
        {isNativeApp && (
          <div
            role="status"
            className="no-print mb-5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs leading-relaxed text-blue-950"
          >
            Android आवृत्तीमध्ये AI मॉडेल आणि संदर्भ फाईल वाचन फोनवरच चालते; Gemini API की किंवा इंटरनेटची गरज नाही. मॉडेलचा वेग व मराठी उत्तरांची गुणवत्ता फोननुसार बदलू शकते — तयार नियोजन तपासून घ्या.
          </div>
        )}

        {!isOnline && !isNativeApp && (
          <div
            role="status"
            className="no-print mb-5 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900"
          >
            <WifiOff className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              ऑफलाइन स्थिती — जतन केलेली नियोजने व वार्षिक संदर्भ उपलब्ध आहेत; नवीन AI नियोजनासाठी इंटरनेट आवश्यक आहे.
            </span>
          </div>
        )}

        {activeSection === 'create' && (
          <div className="space-y-6">
            {/* Concise Editorial Intro */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-3xl">
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  अध्ययन निष्पत्ती आधारित मासिक नियोजन निर्मिती (२०२६-२७)
                </h1>
                <p className="mt-2 text-sm sm:text-base leading-relaxed text-slate-600">
                  महाराष्ट्र राज्य शालेय शिक्षण विभागाच्या अभ्यासक्रमानुसार इयत्ता पहिली ते आठवीच्या सर्व विषयांसाठी थेट शाळेत वापरण्यायोग्य अचूक १० स्तंभी मासिक नियोजन तयार करा.
                </p>
              </div>
              <div className="shrink-0">
                <PWAInstallButton variant="primary" />
              </div>
            </div>

            <PlannerForm
              formData={formData}
              onChange={setFormData}
              onSubmit={handleGeneratePlan}
              isGenerating={isGenerating}
              errorMessage={errorMessage}
              generationStatus={generationStatus}
              savedAnnualRefs={annualRefs}
            />
          </div>
        )}

        {activeSection === 'register' && activePlan && (
          <PlanWorkspace
            plan={activePlan}
            isSaved={isCurrentPlanSaved}
            onSavePlan={handleSaveCurrentPlan}
            onUpdateUnit={handleUpdateUnit}
            onReplaceUnit={handleReplaceUnit}
            onAddUnit={handleAddUnit}
            onDeleteUnit={handleDeleteUnit}
            onBackToForm={() => setActiveSection('create')}
          />
        )}

        {activeSection === 'library' && (
          <SavedPlansLibrary
            plans={savedPlans}
            onOpenPlan={(plan) => {
              setActivePlan(plan);
              setActiveSection('register');
            }}
            onDeletePlan={handleDeleteSavedPlan}
            onGoToCreate={() => setActiveSection('create')}
          />
        )}

        {activeSection === 'annual' && (
          <AnnualReferencesVault
            entries={annualRefs}
            onSaveEntry={handleSaveAnnualRef}
            onDeleteEntry={handleDeleteAnnualRef}
            onUseEntryInCreate={handleUseAnnualRefInCreate}
          />
        )}
      </main>

      <footer className="no-print border-t border-slate-300/80 bg-white/95">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-4 text-xs text-slate-500 sm:px-6 lg:px-8">
          <span>
            Smart Monthly Planner AI – २०२६-२७ · महाराष्ट्र राज्य शालेय शिक्षण अभ्यासक्रम संदर्भ
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <span>इयत्ता १ ली ते ८ वी · सर्व विषय · मराठी माध्यम</span>
            <PWAInstallButton variant="subtle" />
          </div>
        </div>
      </footer>
    </div>
  );
}
