import { env, pipeline } from '@huggingface/transformers';
import wasmFactoryUrl from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.mjs?url';
import wasmBinaryUrl from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.wasm?url';
import { createWorker, OEM } from 'tesseract.js';
import type {
  GeneratedMonthlyPlan,
  MonthlyPlanUnit,
  PlannerFormInput,
  QualityCheckReport,
} from '../types/planner.ts';

const MODEL_ID = 'onnx-community/Qwen3-0.6B-ONNX';
const UNIT_FIELDS = [
  'lessonUnit',
  'content',
  'learningOutcomes',
  'microOutcomes',
  'teacherGuidedSession',
  'groupWorkSession',
  'individualPractice',
  'materialsAndPrep',
  'assessment',
  'parentActivities',
] as const;

type Message = { role: 'system' | 'user'; content: string };
type VerificationItem = QualityCheckReport['verificationChecklist'][number];
type LocalTextPipeline = Awaited<ReturnType<typeof createPipeline>>;

let pipelinePromise: Promise<LocalTextPipeline> | undefined;
let ocrWorkerPromise: ReturnType<typeof createWorker> | undefined;

env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = '/models/';
env.useBrowserCache = true;
env.useWasmCache = true;
const wasmBackend = env.backends.onnx.wasm!;
wasmBackend.numThreads = 1;
wasmBackend.wasmPaths = {
  mjs: wasmFactoryUrl,
  wasm: wasmBinaryUrl,
};

function createPipeline() {
  return pipeline('text-generation', MODEL_ID, {
    dtype: 'q4f16',
    device: 'wasm',
  });
}

async function getPipeline(onStatus?: (message: string) => void): Promise<LocalTextPipeline> {
  if (!pipelinePromise) {
    onStatus?.('फोनवरील AI मॉडेल सुरू होत आहे...');
    pipelinePromise = createPipeline().catch((error: unknown) => {
      pipelinePromise = undefined;
      throw error;
    });
  }
  return pipelinePromise;
}

function parseJsonObject(text: string): Record<string, unknown> {
  const withoutThinking = text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  const firstBrace = withoutThinking.indexOf('{');
  const lastBrace = withoutThinking.lastIndexOf('}');
  if (firstBrace < 0 || lastBrace <= firstBrace) {
    throw new Error('स्थानिक AI कडून वैध नियोजन मिळाले नाही. कृपया पुन्हा प्रयत्न करा.');
  }

  try {
    const parsed: unknown = JSON.parse(withoutThinking.slice(firstBrace, lastBrace + 1));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Invalid response object');
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new Error('स्थानिक AI चा प्रतिसाद वाचता आला नाही. कृपया पुन्हा प्रयत्न करा.');
  }
}

function readString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`स्थानिक AI प्रतिसादात "${field}" माहिती अपूर्ण आहे. कृपया पुन्हा प्रयत्न करा.`);
  }
  return value.trim();
}

function readUnit(value: unknown, subject: string, id: string): MonthlyPlanUnit {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('स्थानिक AI कडून घटकांची योग्य रचना मिळाली नाही. कृपया पुन्हा प्रयत्न करा.');
  }

  const record = value as Record<string, unknown>;
  const unit: MonthlyPlanUnit = {
    id,
    subjectName: typeof record.subjectName === 'string' ? record.subjectName : subject,
    lessonUnit: '',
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

  for (const field of UNIT_FIELDS) {
    unit[field] = readString(record[field], field);
  }
  return unit;
}

function getSubjects(form: PlannerFormInput): string[] {
  if (form.planningMode === 'combined') {
    return form.selectedSubjects.map((subject) => subject.trim()).filter(Boolean);
  }
  return form.subject.trim() ? [form.subject.trim()] : [];
}

async function getOcrWorker(onStatus?: (message: string) => void) {
  if (!ocrWorkerPromise) {
    onStatus?.('संदर्भ फाईलमधील मजकूर फोनवर वाचत आहे...');
    ocrWorkerPromise = createWorker('mar+eng', OEM.LSTM_ONLY, {
      workerPath: '/ocr/worker.min.js',
      corePath: '/ocr/',
      langPath: '/ocr/lang-data/',
      gzip: false,
    }).catch((error: unknown) => {
      ocrWorkerPromise = undefined;
      throw error;
    });
  }
  return ocrWorkerPromise;
}

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function extractPdfText(
  base64Data: string,
  onStatus?: (message: string) => void
): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = '/ocr/pdf.worker.min.mjs';
  const loadingTask = pdfjs.getDocument({ data: decodeBase64(base64Data) });
  const document = await loadingTask.promise;
  const pages: string[] = [];

  try {
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      onStatus?.(`PDF संदर्भ वाचत आहे (${pageNumber}/${document.numPages})...`);
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter(Boolean)
        .join(' ');

      if (pageText.trim().length > 20) {
        pages.push(pageText);
      } else {
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = window.document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const context = canvas.getContext('2d');
        if (!context) {
          throw new Error('PDF पानाचे चित्र तयार करता आले नाही.');
        }
        await page.render({ canvas, canvasContext: context, viewport }).promise;
        const worker = await getOcrWorker(onStatus);
        const result = await worker.recognize(canvas);
        if (result.data.text.trim()) pages.push(result.data.text);
        canvas.width = 0;
        canvas.height = 0;
      }

      if (pages.join('\n').length >= 24000) break;
    }
  } finally {
    await loadingTask.destroy();
  }

  return pages.join('\n\n').slice(0, 24000);
}

async function extractImageText(
  mimeType: string,
  base64Data: string,
  onStatus?: (message: string) => void
): Promise<string> {
  const worker = await getOcrWorker(onStatus);
  const result = await worker.recognize(`data:${mimeType};base64,${base64Data}`);
  return result.data.text.slice(0, 12000);
}

async function getReferenceText(
  form: PlannerFormInput,
  onStatus?: (message: string) => void
): Promise<string> {
  const files: string[] = [];
  try {
    for (const file of form.uploadedFiles) {
      let text = file.textContent?.trim() || '';
      if (!text && file.base64Data && file.mimeType === 'application/pdf') {
        text = await extractPdfText(file.base64Data, onStatus);
      } else if (!text && file.base64Data && file.mimeType.startsWith('image/')) {
        text = await extractImageText(file.mimeType, file.base64Data, onStatus);
      }
      if (!text) {
        throw new Error(`"${file.name}" मधून वाचता येईल असा मजकूर मिळाला नाही.`);
      }
      files.push(`[${file.role}: ${file.name}]\n${text}`);
    }
  } finally {
    if (ocrWorkerPromise) {
      const workerPromise = ocrWorkerPromise;
      ocrWorkerPromise = undefined;
      await (await workerPromise).terminate();
    }
  }

  return [
    form.annualPlanText ? `वार्षिक नियोजन:\n${form.annualPlanText}` : '',
    form.textbookUnitsText ? `पाठ्यपुस्तकातील घटक:\n${form.textbookUnitsText}` : '',
    ...files,
  ]
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 24000);
}

function buildPlanMessages(form: PlannerFormInput, subjects: string[], references: string): Message[] {
  const subjectsLabel = subjects.join(', ');
  const system = `तुम्ही महाराष्ट्राच्या इयत्ता १ ते ८ साठी मराठी माध्यमातील अनुभवी शिक्षक आहात. दिलेली माहिती आणि संदर्भ प्राधान्याने वापरून प्रत्यक्ष वापरता येईल असे मासिक नियोजन तयार करा. संदर्भात नसलेली पाठांची नावे, अधिकृत अध्ययन निष्पत्ती क्रमांक किंवा शालेय दिवस बनवू नका. वार्षिक नियोजन नसेल तर हे स्पष्ट सांगा आणि शिक्षकाने पडताळणी करावी. सर्व अध्यापन सूचना नैसर्गिक मराठीत द्या; इंग्रजी विषयातील मूळ पाठनावे इंग्रजीत ठेवा. फक्त वैध JSON द्या, Markdown नको.`;
  const user = `खालील माहितीवरून महाराष्ट्र राज्याच्या अभ्यासक्रमासाठी दहा स्तंभांचे मासिक नियोजन JSON तयार करा.
वर्ष: ${form.academicYear}
इयत्ता: ${form.grade}
विषय: ${subjectsLabel}
महिना: ${form.month}
शाळा: ${form.schoolName}; केंद्र: ${form.kendraName}; तालुका: ${form.taluka}; जिल्हा: ${form.district}
शालेय दिवस/नोंद: ${form.workingDaysNote || 'माहिती उपलब्ध नाही — शाळेच्या वेळापत्रकानुसार समायोजित करावे'}
शिक्षक सूचना: ${form.teacherInstructions || 'नाही'}
संदर्भ:
${references || 'वार्षिक नियोजन किंवा पाठ्यपुस्तक संदर्भ दिलेला नाही. पाठांची नावे निश्चित असल्याचा दावा करू नका.'}

प्रत्येक विषयासाठी साधारण २ घटक द्या. प्रत्येक घटकात subjectName, lessonUnit, content, learningOutcomes, microOutcomes, teacherGuidedSession, groupWorkSession, individualPractice, materialsAndPrep, assessment (३ ते ५ प्रश्न/कृती), parentActivities ही सर्व मजकूर मूल्ये द्या. एकत्रित नियोजनात प्रत्येक विषयाचे घटक वेगळे ओळखता येतील असे ठेवा.
अचूक JSON आकार:
{"workingDaysInfo":"...","summaryNote":"...","units":[{"subjectName":"...","lessonUnit":"...","content":"...","learningOutcomes":"...","microOutcomes":"...","teacherGuidedSession":"...","groupWorkSession":"...","individualPractice":"...","materialsAndPrep":"...","assessment":"...","parentActivities":"..."}],"qualityReport":{"annualPlanProvided":false,"annualPlanStatus":"...","sourcePriorityUsed":["..."],"discrepancies":[],"missingInfoNotices":["..."],"verificationChecklist":[{"criterion":"...","passed":false,"note":"..."}]}}`;
  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

function readQualityReport(
  value: unknown,
  hasAnnualPlan: boolean,
  hasWorkingDays: boolean
): QualityCheckReport {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('स्थानिक AI चा गुणवत्ता अहवाल अपूर्ण आहे. कृपया पुन्हा प्रयत्न करा.');
  }
  const report = value as Record<string, unknown>;
  const isStringArray = (items: unknown): items is string[] =>
    Array.isArray(items) && items.every((item) => typeof item === 'string');
  const isVerificationItem = (item: unknown): item is VerificationItem =>
    Boolean(item) &&
    typeof item === 'object' &&
    typeof (item as Record<string, unknown>).criterion === 'string' &&
    typeof (item as Record<string, unknown>).passed === 'boolean' &&
    typeof (item as Record<string, unknown>).note === 'string';
  const verificationChecklist = report.verificationChecklist;

  if (
    typeof report.annualPlanStatus !== 'string' ||
    !isStringArray(report.sourcePriorityUsed) ||
    !isStringArray(report.discrepancies) ||
    !isStringArray(report.missingInfoNotices) ||
    !Array.isArray(verificationChecklist) ||
    !verificationChecklist.every(isVerificationItem)
  ) {
    throw new Error('स्थानिक AI चा गुणवत्ता अहवाल अपूर्ण आहे. कृपया पुन्हा प्रयत्न करा.');
  }

  const missingInfoNotices = [...report.missingInfoNotices];
  if (!hasAnnualPlan) {
    missingInfoNotices.push(
      'अधिकृत वार्षिक नियोजन उपलब्ध नाही; पाठांची नावे शाळेच्या वार्षिक नियोजनाशी पडताळा.'
    );
  }
  if (!hasWorkingDays) {
    missingInfoNotices.push('शालेय दिवस, सुट्ट्या व परीक्षांची माहिती दिलेली नाही.');
  }
  missingInfoNotices.push('स्थानिक AI ने तयार केलेली पाठ्यविषयक माहिती शिक्षकांनी तपासावी.');

  return {
    annualPlanProvided: hasAnnualPlan,
    annualPlanStatus: hasAnnualPlan
      ? report.annualPlanStatus
      : 'शिक्षकाने अधिकृत वार्षिक नियोजन दिलेले नाही; संभाव्य घटक शाळेच्या वार्षिक नियोजनाशी पडताळावेत.',
    sourcePriorityUsed: report.sourcePriorityUsed,
    discrepancies: report.discrepancies,
    missingInfoNotices: Array.from(new Set(missingInfoNotices)),
    verificationChecklist: verificationChecklist,
  };
}

async function generateJson(
  messages: Message[],
  onStatus?: (message: string) => void,
  maxNewTokens = 4096
): Promise<Record<string, unknown>> {
  const generator = await getPipeline(onStatus);
  onStatus?.('स्थानिक AI नियोजन तयार करत आहे...');
  const result = await generator(messages, {
    max_new_tokens: maxNewTokens,
    do_sample: false,
  });
  const response = result[0]?.generated_text;
  const lastMessage = Array.isArray(response) ? response.at(-1) : undefined;
  const text = typeof response === 'string'
    ? response
    : typeof lastMessage?.content === 'string'
      ? lastMessage.content
      : undefined;
  if (!text) {
    throw new Error('स्थानिक AI कडून रिकामा प्रतिसाद मिळाला. कृपया पुन्हा प्रयत्न करा.');
  }
  return parseJsonObject(text);
}

export async function generatePlanLocally(
  form: PlannerFormInput,
  onStatus?: (message: string) => void
): Promise<GeneratedMonthlyPlan> {
  const subjects = getSubjects(form);
  if (subjects.length === 0) {
    throw new Error('कृपया किमान एक विषय निवडा.');
  }
  if (form.planningMode === 'combined' && subjects.length < 2) {
    throw new Error('एकत्रित नियोजनासाठी कृपया किमान २ विषय निवडा.');
  }

  const references = await getReferenceText(form, onStatus);
  const now = new Date().toISOString();
  const planId = `plan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const hasAnnualPlan =
    Boolean(form.annualPlanText.trim()) ||
    form.uploadedFiles.some((file) => file.role === 'annual_plan');
  const hasWorkingDays = Boolean(form.workingDaysNote.trim());
  const responses: Record<string, unknown>[] = [];
  const units: MonthlyPlanUnit[] = [];

  for (const [subjectIndex, subject] of subjects.entries()) {
    onStatus?.(`${subject} विषयाचे स्थानिक नियोजन तयार होत आहे...`);
    const response = await generateJson(
      buildPlanMessages(form, [subject], references),
      onStatus
    );
    if (!Array.isArray(response.units) || response.units.length === 0) {
      throw new Error(`${subject} विषयाचे घटक तयार झाले नाहीत. कृपया पुन्हा प्रयत्न करा.`);
    }
    responses.push(response);
    units.push(
      ...response.units.map((unit, unitIndex) =>
        readUnit(unit, subject, `unit_${Date.now()}_${subjectIndex}_${unitIndex + 1}`)
      )
    );
  }

  const firstResponse = responses[0];
  const qualityReport = readQualityReport(
    firstResponse.qualityReport,
    hasAnnualPlan,
    hasWorkingDays
  );
  const summaries = responses
    .map((response) =>
      typeof response.summaryNote === 'string' ? response.summaryNote.trim() : ''
    )
    .filter(Boolean);

  return {
    id: planId,
    createdAt: now,
    updatedAt: now,
    header: {
      schoolName: form.schoolName,
      kendraName: form.kendraName,
      taluka: form.taluka,
      district: form.district,
      academicYear: form.academicYear,
      grade: form.grade,
      subject: subjects.join(', '),
      subjects,
      month: form.month,
      workingDaysInfo:
        form.workingDaysNote.trim() ||
        'माहिती उपलब्ध नाही — शाळेच्या वेळापत्रकानुसार समायोजित करावे',
    },
    summaryNote: readString(summaries.join(' '), 'summaryNote'),
    units,
    qualityReport,
  };
}

export async function refineUnitLocally(
  grade: string,
  subject: string,
  month: string,
  unit: MonthlyPlanUnit,
  refinementInstruction: string
): Promise<MonthlyPlanUnit> {
  const system =
    'तुम्ही महाराष्ट्राच्या शालेय अभ्यासक्रमातील अनुभवी शिक्षक आहात. एका घटकाचे सर्व दहा स्तंभ मराठीत सुधारित करा. दिलेल्या पाठाचे नाव आणि तथ्ये जतन करा; नवीन अधिकृत क्रमांक बनवू नका. फक्त वैध JSON द्या.';
  const user = `इयत्ता: ${grade}\nविषय: ${subject}\nमहिना: ${month}\nसध्याचा घटक:\n${JSON.stringify(unit)}\nशिक्षक सूचना: ${refinementInstruction.trim() || 'अधिक स्पष्ट, कृतीआधारित व थेट वापरण्यायोग्य करा.'}\n\nJSON मध्ये subjectName व हे दहा स्तंभ द्या: ${UNIT_FIELDS.join(', ')}.`;
  const result = await generateJson(
    [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    undefined,
    1800
  );
  const updated = readUnit(result, subject, unit.id);
  return { ...updated, id: unit.id };
}
