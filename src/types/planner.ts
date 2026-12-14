export type SubjectOption = string;

export type GradeOption =
  | 'इयत्ता १ ली'
  | 'इयत्ता २ री'
  | 'इयत्ता ३ री'
  | 'इयत्ता ४ थी'
  | 'इयत्ता ५ वी'
  | 'इयत्ता ६ वी'
  | 'इयत्ता ७ वी'
  | 'इयत्ता ८ वी';

export type MonthOption =
  | 'जून'
  | 'जुलै'
  | 'ऑगस्ट'
  | 'सप्टेंबर'
  | 'ऑक्टोबर'
  | 'नोव्हेंबर'
  | 'डिसेंबर'
  | 'जानेवारी'
  | 'फेब्रुवारी'
  | 'मार्च'
  | 'एप्रिल';

export type ReferenceRole = 'annual_plan' | 'textbook' | 'outcomes' | 'guide';

export interface UploadedReferenceFile {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  role: ReferenceRole;
  base64Data?: string;
  textContent?: string;
}

export interface SchoolProfile {
  academicYear: string;
  schoolName: string;
  kendraName: string;
  taluka: string;
  district: string;
}

export type PlanningMode = 'single' | 'combined';

export interface PlannerFormInput extends SchoolProfile {
  grade: GradeOption;
  planningMode: PlanningMode;
  subject: SubjectOption;
  selectedSubjects: SubjectOption[];
  month: MonthOption;
  workingDaysNote: string;
  annualPlanText: string;
  textbookUnitsText: string;
  teacherInstructions: string;
  uploadedFiles: UploadedReferenceFile[];
}

export interface MonthlyPlanUnit {
  id: string;
  subjectName?: string;
  lessonUnit: string;
  content: string;
  learningOutcomes: string;
  microOutcomes: string;
  teacherGuidedSession: string;
  groupWorkSession: string;
  individualPractice: string;
  materialsAndPrep: string;
  assessment: string;
  parentActivities: string;
}

export interface QualityVerificationItem {
  criterion: string;
  passed: boolean;
  note: string;
}

export interface QualityCheckReport {
  annualPlanProvided: boolean;
  annualPlanStatus: string;
  sourcePriorityUsed: string[];
  discrepancies: string[];
  missingInfoNotices: string[];
  verificationChecklist: QualityVerificationItem[];
}

export interface PlanHeaderInfo {
  schoolName: string;
  kendraName: string;
  taluka: string;
  district: string;
  academicYear: string;
  grade: GradeOption;
  subject: SubjectOption;
  subjects?: string[];
  month: MonthOption;
  workingDaysInfo: string;
}

export interface GeneratedMonthlyPlan {
  id: string;
  createdAt: string;
  updatedAt: string;
  header: PlanHeaderInfo;
  summaryNote: string;
  units: MonthlyPlanUnit[];
  qualityReport: QualityCheckReport;
}

export interface SavedAnnualPlanEntry {
  id: string;
  grade: GradeOption;
  subject: SubjectOption;
  academicYear: string;
  title: string;
  contentText: string;
  updatedAt: string;
}
