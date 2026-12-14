import type {
  GeneratedMonthlyPlan,
  SavedAnnualPlanEntry,
  SchoolProfile,
} from '../types/planner.ts';

const SCHOOL_PROFILE_KEY = 'smart_planner_school_profile_v1';
const SAVED_PLANS_KEY = 'smart_planner_saved_plans_v1';
const ANNUAL_REFS_KEY = 'smart_planner_annual_refs_v1';

export function loadSchoolProfile(): SchoolProfile {
  try {
    const raw = localStorage.getItem(SCHOOL_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SchoolProfile>;
      return {
        academicYear: parsed.academicYear || '2026-27',
        schoolName: parsed.schoolName || '',
        kendraName: parsed.kendraName || '',
        taluka: parsed.taluka || '',
        district: parsed.district || '',
      };
    }
  } catch {
    // ignore storage parse failure
  }
  return {
    academicYear: '2026-27',
    schoolName: '',
    kendraName: '',
    taluka: '',
    district: '',
  };
}

export function saveSchoolProfile(profile: SchoolProfile): void {
  try {
    localStorage.setItem(SCHOOL_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota errors
  }
}

export function loadSavedPlans(): GeneratedMonthlyPlan[] {
  try {
    const raw = localStorage.getItem(SAVED_PLANS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistSavedPlans(plans: GeneratedMonthlyPlan[]): void {
  try {
    localStorage.setItem(SAVED_PLANS_KEY, JSON.stringify(plans));
  } catch {
    // ignore quota errors
  }
}

export function loadAnnualPlanRefs(): SavedAnnualPlanEntry[] {
  try {
    const raw = localStorage.getItem(ANNUAL_REFS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistAnnualPlanRefs(entries: SavedAnnualPlanEntry[]): void {
  try {
    localStorage.setItem(ANNUAL_REFS_KEY, JSON.stringify(entries));
  } catch {
    // ignore quota errors
  }
}
