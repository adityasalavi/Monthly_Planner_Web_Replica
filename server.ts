import express from 'express';
import type { Request, Response } from 'express';
import dotenv from 'dotenv';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '35mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('MISSING_GEMINI_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: unknown) {
      lastError = error;
      const msg = error instanceof Error ? error.message : String(error);
      const isRetryable =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('RESOURCE_EXHAUSTED');
      if (!isRetryable || attempt === maxRetries) {
        throw error;
      }
      const delayMs = 1200 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw === 'MISSING_GEMINI_API_KEY' || raw.includes('API_KEY_INVALID') || raw.includes('400')) {
    return {
      status: 400,
      message:
        'Gemini API की उपलब्ध नाही किंवा अवैध आहे. कृपया Settings > Secrets मध्ये वैध GEMINI_API_KEY तपासा.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message:
        'API की ला परवानगी नाही (403). कृपया Settings > Secrets पॅनेलमध्ये योग्य Gemini API की निवडा.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'सध्या विनंत्यांची मर्यादा पूर्ण झाली आहे (429). कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.',
    };
  }
  return {
    status: 500,
    message: `नियोजन तयार करताना तांत्रिक अडचण आली: ${raw}`,
  };
}

const SYSTEM_INSTRUCTION = `तुम्ही महाराष्ट्र राज्याच्या शालेय शिक्षण पद्धतीचे, बालभारती राज्य पाठ्यपुस्तकांचे, SCERT/NCERT अध्ययन निष्पत्तींचे (Learning Outcomes), क्षमता आधारित शिक्षणाचे आणि राष्ट्रीय शैक्षणिक धोरण २०२० (NEP 2020) चे सखोल ज्ञान असलेले अनुभवी शिक्षणतज्ज्ञ, अभ्यासक्रम विश्लेषक, विषयतज्ज्ञ आणि व्यावसायिक मासिक नियोजन निर्माते आहात.

तुमचे कार्य: महाराष्ट्र राज्यातील इयत्ता पहिली ते आठवीच्या सर्व विषयांसाठी (मराठी, इंग्रजी, हिंदी, गणित, परिसर अभ्यास / भाग १ व भाग २, सामान्य विज्ञान, इतिहास व नागरिकशास्त्र, भूगोल, खेळू करू शिकू / कला-कार्यानुभव-शारीरिक शिक्षण तसेच इतर राज्य अभ्यासक्रम विषय — मराठी माध्यम शाळा) शैक्षणिक वर्ष २०२६-२७ चे प्रत्यक्ष शाळेत वापरता येईल असे गुणवत्तापूर्ण, अचूक आणि अध्ययन निष्पत्ती आधारित मासिक नियोजन तयार करणे.

काटेकोर नियम:
१. स्रोतांचा प्राधान्यक्रम:
   (१) शिक्षकाने अपलोड केलेले किंवा दिलेले अधिकृत वार्षिक नियोजन
   (२) शिक्षकाने दिलेले पाठ्यपुस्तक घटक / संदर्भ साहित्य
   (३) अधिकृत अध्ययन निष्पत्ती (असल्यास निष्पत्ती क्रमांक व मूळ मजकूर जसाच्या तसा)
   (४) अधिकृत शिक्षक मार्गदर्शिका
   (५) इतर विश्वसनीय महाराष्ट्र राज्य शैक्षणिक संदर्भ (बालभारती / SCERT)

२. प्रामाणिकपणा व अचूकता:
   - शिक्षकाने अपलोड केलेल्या/दिलेल्या वार्षिक नियोजनातील पाठांची नावे व क्रमांक जसेच्या तसे ठेवा.
   - उपलब्ध नसलेली माहिती स्वतःहून बनवू नका.
   - जर शिक्षकाने संबंधित इयत्तेचे अधिकृत वार्षिक नियोजन अपलोड किंवा पेस्ट केलेले नसेल, तर 'annualPlanProvided' हे false ठेवा आणि 'annualPlanStatus' व 'missingInfoNotices' मध्ये स्पष्ट लिहा की या इयत्तेचे अधिकृत वार्षिक नियोजन शिक्षकाकडून उपलब्ध झालेले नाही; त्यामुळे महाराष्ट्र राज्य अभ्यासक्रम (बालभारती / SCERT) संदर्भानुसार संभाव्य मासिक घटक दिले आहेत व शिक्षकांनी शाळेच्या वार्षिक नियोजनाशी पडताळणी करावी.
   - शालेय कामकाजाचे दिवस, सुट्ट्या किंवा परीक्षा याबाबत शिक्षकाने माहिती दिली नसेल तर शालेय दिवसांची संख्या स्वतःहून कल्पनेने निश्चित करू नका; त्याऐवजी 'माहिती उपलब्ध नाही — शाळेच्या वेळापत्रकानुसार समायोजित करावे' असे स्पष्ट नोंदवा.
   - इतर इयत्तांचे नियोजन करताना कोणत्याही एका वर्गाचा (उदा. इयत्ता सहावीचा) मजकूर इतर इयत्तांमध्ये कॉपी करू नका. इयत्ता १ ली ते ८ वी प्रत्येक वर्गाच्या वयोगटानुसार आणि बालभारतीच्या वास्तविक अभ्यासक्रमानुसार अचूक पाठ निवडा.
   - जर संदर्भ साहित्यात विसंगती (उदा. चुकीची इयत्ता, विषय किंवा महिन्याची तफावत) आढळल्यास ती 'discrepancies' मध्ये स्पष्ट नमूद करा.

३. प्रत्येक स्तंभाचे अचूक स्वरूप (१० स्तंभ):
   - स्तंभ १ (lessonUnit): पाठ क्रमांक व पाठाचे मूळ नाव. संबंधित महिन्यातील सर्व योग्य घटक समाविष्ट करा (सहसा २ ते ४ मुख्य घटक/पाठ).
   - स्तंभ २ (content): मुख्य घटक व उपघटक संकल्पना क्रमाने व इयत्तेच्या भाषेत.
   - स्तंभ ३ (learningOutcomes): संबंधित अधिकृत अध्ययन निष्पत्ती (निष्पत्ती क्रमांक उपलब्ध असल्यास उदा. M601 / MAR502 / ENG403 / SCI704 / HIS801 किंवा SCERT मराठी निष्पत्ती क्रमांक व मूळ विधान). एकापेक्षा जास्त निष्पत्ती असल्यास सर्व द्या.
   - स्तंभ ४ (microOutcomes): स्तंभ ३ मधील निष्पत्तींचे शिक्षकांसाठी सोप्या भाषेत, निरीक्षण करता येईल व मोजता येईल अशा विद्यार्थी-केंद्रित उपघटक उद्दिष्टांमध्ये रूपांतर ("विद्यार्थी ... करू शकतील"). स्तंभ ३ आणि स्तंभ ४ स्पष्टपणे वेगळे असावेत.
   - स्तंभ ५ (teacherGuidedSession): शिक्षक निर्देशित सत्र — वर्गात शिक्षकाने घ्यावयाच्या प्रत्यक्ष कृती, संकल्पना स्पष्टीकरण उदाहरणे, प्रश्नोत्तर, प्रात्यक्षिक, वाचन/संवाद, चर्चा, समस्या निराकरण.
   - स्तंभ ६ (groupWorkSession): गटकार्य सत्र — विद्यार्थ्यांचे लहान गट, प्रत्येक गटाला स्पष्ट कार्य, सहकार्याने शिकण्याच्या संधी आणि गट सादरीकरण.
   - स्तंभ ७ (individualPractice): वैयक्तिक सराव — स्वतंत्र कृतीपत्रिका, उदाहरणे, लेखन/वाचन/नकाशा/निरीक्षण नोंदी व स्वाध्याय.
   - स्तंभ ८ (materialsAndPrep): साहित्य आणि पूर्वतयारी — स्थानिक व सहज उपलब्ध शैक्षणिक साहित्य (भाषेसाठी शब्दकार्ड, चित्रमालिका, परिच्छेद, ध्वनिचित्रफीत; गणितासाठी संख्या कार्ड, मणीमाळ, भूमितीय आकृत्या, मोजमाप साहित्य; विज्ञान व परिसर अभ्यासासाठी सुरक्षित प्रात्यक्षिक साहित्य, चित्रे, प्रतिकृती, परिसर नमुने; इतिहास-भूगोलासाठी नकाशे, ग्लोब, कालरेषा तक्ते; खेळू करू शिकूसाठी क्रीडा व हस्तकला साहित्य).
   - स्तंभ ९ (assessment): मूल्यमापन (क्षमताधारित प्रश्न) — प्रत्येक घटकासाठी किमान ३ ते ५ प्रश्न किंवा कृती. ज्ञान, आकलन, उपयोजन, विश्लेषण व दैनंदिन जीवनाशी संबंधित विचारप्रवर्तक प्रश्न (केवळ पाठांतर नको).
   - स्तंभ १० (parentActivities): विद्यार्थ्यांच्या शैक्षणिक प्रगतीमध्ये पालकांच्या सहभागासाठी सुचवलेले उपक्रम — घरी सहज करता येतील अशा दैनंदिन जीवनातील, ताणरहित व व्यावहारिक कृती.

४. इयत्तेनुसार पातळी (Section 10):
   - इयत्ता १ ली व २ री: खेळ, चित्रे, बडबडगीते, मूर्त वस्तू व प्रत्यक्ष अनुभव.
   - इयत्ता ३ री व ४ थी: निरीक्षण, वर्गीकरण, मूलभूत संकल्पना व सोपे व्यावहारिक अनुप्रयोग.
   - इयत्ता ५ वी व ६ वी: संकल्पना समज, तार्किक विचार, कारणमीमांसा व कृती.
   - इयत्ता ७ वी व ८ वी: सखोल विश्लेषण, बहुपायरी समस्या निराकरण, सुरक्षित वैज्ञानिक प्रयोग व उपयोजन.

५. शुद्ध मराठी भाषा:
   - संपूर्ण आउटपुट शुद्ध, नैसर्गिक, स्पष्ट आणि शाळेत थेट वापरता येईल अशा मराठी भाषेत द्या (इंग्रजी विषयासाठी पाठाचे मूळ इंग्रजी नाव, शब्दसंग्रह व संवाद उदाहरणे इंग्रजीत देताना सर्व अध्यापन सूचना व स्तंभ मराठीत ठेवा). अनावश्यक पुनरावृत्ती टाळा.

६. घटक-केंद्रित वर्ग प्रक्रिया:
   - अभ्यासक्रम रचनेनुसार व त्या आधारित तयार केलेल्या पाठ्यक्रमानुसार नियोजनामध्ये 'घटक' हा महत्त्वाचा भाग आहे. पाठ व विषयाच्या संदर्भानुसार जिथे शक्य व सुसंगत असेल तिथे पाणी, ऋतू, दळणवळण, कुटुंब, खेळ, सण, प्राणी, गाव, वाहने, व्यवसाय या दैनंदिन अनुभवांच्या आधारे शिक्षक निर्देशित सत्र, गटकार्य, मूल्यमापन व पालक सहभाग उपक्रम अधिक प्रभावी व विद्यार्थी-केंद्रित ठेवा.`;

const PLAN_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    workingDaysInfo: {
      type: Type.STRING,
      description:
        'शिक्षकाने दिलेल्या माहितीवर आधारित शालेय दिवस / सुट्ट्या / परीक्षा कालावधी नोंद; माहिती नसल्यास स्वतःची संख्या न देता तसे स्पष्ट नमूद करावे.',
    },
    summaryNote: {
      type: Type.STRING,
      description: 'संबंधित महिन्याच्या अध्यापन नियोजनाचा थोडक्यात शैक्षणिक सारांश (२-३ वाक्ये).',
    },
    units: {
      type: Type.ARRAY,
      description: 'संबंधित महिन्यातील पाठ/घटकांच्या ओळी (प्रत्येक ओळीत सर्व १० स्तंभ).',
      items: {
        type: Type.OBJECT,
        properties: {
          subjectName: {
            type: Type.STRING,
            description: 'या पाठ/घटकाचा नेमका विषय (उदा. गणित, सामान्य विज्ञान, मराठी इ.).',
          },
          lessonUnit: { type: Type.STRING },
          content: { type: Type.STRING },
          learningOutcomes: { type: Type.STRING },
          microOutcomes: { type: Type.STRING },
          teacherGuidedSession: { type: Type.STRING },
          groupWorkSession: { type: Type.STRING },
          individualPractice: { type: Type.STRING },
          materialsAndPrep: { type: Type.STRING },
          assessment: { type: Type.STRING },
          parentActivities: { type: Type.STRING },
        },
        required: [
          'subjectName',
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
        ],
      },
    },
    qualityReport: {
      type: Type.OBJECT,
      properties: {
        annualPlanProvided: { type: Type.BOOLEAN },
        annualPlanStatus: { type: Type.STRING },
        sourcePriorityUsed: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        discrepancies: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        missingInfoNotices: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        verificationChecklist: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              criterion: { type: Type.STRING },
              passed: { type: Type.BOOLEAN },
              note: { type: Type.STRING },
            },
            required: ['criterion', 'passed', 'note'],
          },
        },
      },
      required: [
        'annualPlanProvided',
        'annualPlanStatus',
        'sourcePriorityUsed',
        'discrepancies',
        'missingInfoNotices',
        'verificationChecklist',
      ],
    },
  },
  required: ['workingDaysInfo', 'summaryNote', 'units', 'qualityReport'],
};

const UNIT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    subjectName: { type: Type.STRING },
    lessonUnit: { type: Type.STRING },
    content: { type: Type.STRING },
    learningOutcomes: { type: Type.STRING },
    microOutcomes: { type: Type.STRING },
    teacherGuidedSession: { type: Type.STRING },
    groupWorkSession: { type: Type.STRING },
    individualPractice: { type: Type.STRING },
    materialsAndPrep: { type: Type.STRING },
    assessment: { type: Type.STRING },
    parentActivities: { type: Type.STRING },
  },
  required: [
    'subjectName',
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
  ],
};

interface UploadedFilePayload {
  name: string;
  mimeType: string;
  role: string;
  base64Data?: string;
  textContent?: string;
}

const ROLE_LABELS: Record<string, string> = {
  annual_plan: 'प्राधान्य १ — शिक्षकाने अपलोड केलेले अधिकृत वार्षिक नियोजन',
  textbook: 'प्राधान्य २ — शिक्षकाने उपलब्ध करून दिलेले पाठ्यपुस्तक / अनुक्रमणिका',
  outcomes: 'प्राधान्य ३ — अधिकृत अध्ययन निष्पत्ती दस्तऐवज',
  guide: 'प्राधान्य ४ — अधिकृत शिक्षक मार्गदर्शिका / संदर्भ',
};

app.post('/api/generate-plan', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      academicYear?: string;
      grade?: string;
      planningMode?: 'single' | 'combined';
      subject?: string;
      selectedSubjects?: string[];
      month?: string;
      schoolName?: string;
      kendraName?: string;
      taluka?: string;
      district?: string;
      workingDaysNote?: string;
      annualPlanText?: string;
      textbookUnitsText?: string;
      teacherInstructions?: string;
      uploadedFiles?: UploadedFilePayload[];
    };

    const {
      academicYear = '2026-27',
      grade,
      planningMode = 'single',
      subject,
      selectedSubjects = [],
      month,
      schoolName,
      kendraName,
      taluka,
      district,
      workingDaysNote = '',
      annualPlanText = '',
      textbookUnitsText = '',
      teacherInstructions = '',
      uploadedFiles = [],
    } = body;

    const normalizedSubjects =
      planningMode === 'combined' && Array.isArray(selectedSubjects) && selectedSubjects.length > 0
        ? selectedSubjects.map((s) => s.trim()).filter(Boolean)
        : subject?.trim()
          ? [subject.trim()]
          : [];

    const displaySubjectLabel =
      normalizedSubjects.length > 1
        ? normalizedSubjects.join(', ')
        : normalizedSubjects[0] || '';

    if (
      !grade ||
      normalizedSubjects.length === 0 ||
      !month ||
      !schoolName ||
      !kendraName ||
      !taluka ||
      !district
    ) {
      res.status(400).json({
        error:
          'कृपया सर्व आवश्यक माहिती (शाळेचे नाव, केंद्र, तालुका, जिल्हा, इयत्ता, किमान एक विषय, महिना) भरा.',
      });
      return;
    }

    const ai = getGeminiClient();

    const hasAnnualPlanFile = uploadedFiles.some((f) => f.role === 'annual_plan');
    const hasAnnualPlanText = annualPlanText.trim().length > 0;
    const hasAnnualPlan = hasAnnualPlanFile || hasAnnualPlanText;

    const getSubjectFocusGuidance = (subj: string): string => {
      if (subj === 'गणित') {
        return 'गणितासाठी संख्याज्ञान, मूलभूत क्रिया, संख्या पद्धती, अपूर्णांक/दशांश, मापन, भूमिती, क्षेत्रफळ/घनफळ, माहिती संकलन, गणितीय तर्कशक्ती आणि दैनंदिन जीवनातील वापर यांना प्राधान्य द्या. सोप्या ते अवघड उदाहरणांचा क्रम ठेवा.';
      }
      if (
        subj === 'सामान्य विज्ञान' ||
        subj === 'परिसर अभ्यास' ||
        subj === 'परिसर अभ्यास - भाग १'
      ) {
        return 'विज्ञानाचे व परिसर अभ्यासाचे घटक घेताना निरीक्षण कौशल्य, वैज्ञानिक दृष्टिकोन, प्रश्न विचारण्याची क्षमता, इयत्तेनुसार सुरक्षित प्रयोग व प्रात्यक्षिक, कारण-परिणाम, वर्गीकरण, तुलना, निष्कर्ष लेखन, पर्यावरण संवर्धन व दैनंदिन जीवनातील उपयोग यांना प्राधान्य द्या.';
      }
      if (subj === 'मराठी' || subj === 'हिंदी') {
        return `${subj} भाषा विषयासाठी श्रवण, संभाषण, प्रगल्भ वाचन, शुद्ध लेखन, शब्दसंग्रह, व्याकरण परिचय, कथाकथन/नाट्यीकरण आणि स्वमत अभिव्यक्ती या कौशल्यांना प्राधान्य द्या.`;
      }
      if (subj === 'इंग्रजी') {
        return 'इंग्रजी विषयासाठी Listening, Speaking, Reading, Writing, Phonics/Vocabulary, Rhymes/Dialogues व दैनंदिन संभाषण सरावाला प्राधान्य द्या. बालभारती My English Book मधील पाठांची नावे मूळ इंग्रजीत ठेवून अध्यापन नियोजन स्पष्ट मराठीत लिहा.';
      }
      if (subj === 'इतिहास व नागरिकशास्त्र' || subj === 'परिसर अभ्यास - भाग २') {
        return 'इतिहास व नागरिकशास्त्रासाठी कालक्रम समज, ऐतिहासिक साधने, कारणे-परिणाम, नकाशा अभ्यास, शिवछत्रपती व भारतीय स्वातंत्र्यलढ्यातील मूल्ये तसेच संविधानिक नागरिक कर्तव्ये यांना प्राधान्य द्या.';
      }
      if (subj === 'भूगोल') {
        return 'भूगोलासाठी नकाशा वाचन, ग्लोब, आकृत्या, निसर्ग व हवामान निरीक्षण, नैसर्गिक संसाधने व मानवी जीवन संबंध आणि क्षेत्रीय उपक्रमांना प्राधान्य द्या.';
      }
      if (subj === 'खेळू करू शिकू' || subj === 'कला, कार्यानुभव व शारीरिक शिक्षण') {
        return 'खेळू करू शिकू / कला-कार्यानुभव-शारीरिक शिक्षणासाठी शारीरिक तंदुरुस्ती, सांघिक खेळ, योगासने, हस्तकौशल्य, चित्रकला, संगीत व कृतीआधारित आनंददायी शिक्षणाला प्राधान्य द्या.';
      }
      return `${subj} या विषयाच्या महाराष्ट्र राज्य पाठ्यपुस्तकानुसार संकल्पना समज, कृतीआधारित अध्यापन, गटचर्चा, वैयक्तिक सराव आणि क्षमताधारित मूल्यमापनाला प्राधान्य द्या.`;
    };

    const isCombined = normalizedSubjects.length > 1;
    const subjectFocusBlock = normalizedSubjects
      .map((s) => `- ${s}: ${getSubjectFocusGuidance(s)}`)
      .join('\n');

    const textPrompt = `पुढील तपशिलानुसार महाराष्ट्र राज्य शालेय शिक्षण विभागाच्या अभ्यासक्रमावर आधारित १० स्तंभी अध्ययन निष्पत्ती आधारित मासिक नियोजन तयार करा:

१. शैक्षणिक वर्ष: ${academicYear}
२. इयत्ता: ${grade}
३. नियोजन प्रकार: ${isCombined ? `एकत्रित बहु-विषय नियोजन (${normalizedSubjects.join(', ')})` : `स्वतंत्र विषय नियोजन (${displaySubjectLabel})`}
४. विषय: ${displaySubjectLabel}
५. महिना: ${month}
६. शाळेचे नाव: ${schoolName}
७. केंद्राचे नाव: ${kendraName}
८. तालुका: ${taluka}
९. जिल्हा: ${district}

${
  isCombined
    ? `एकत्रित बहु-विषय नियोजनाचे विशेष निर्देश:
- वरील सर्व ${normalizedSubjects.length} विषयांचे (${normalizedSubjects.join(', ')}) संबंधित महिन्याचे घटक एकाच १० स्तंभी रजिस्टरमध्ये क्रमाने समाविष्ट करा.
- प्रत्येक निवडलेल्या विषयाचे किमान २ मुख्य पाठ/घटक (एकूण योग्य प्रमाणात घटक) द्या जेणेकरून सर्व विषयांचा समतोल राहील.
- प्रत्येक घटकाच्या 'subjectName' मध्ये नेमक्या विषयाचे नाव लिहा आणि 'lessonUnit' (स्तंभ १) मध्ये सुरुवातीला "[विषय नाव] पाठ क्रमांक व नाव" असे स्पष्ट लिहा (उदा. "[गणित] १. भौमितिक रचना", "[सामान्य विज्ञान] १. सजीव सृष्टी").
- प्रत्येक विषयाचे अध्यापन, साहित्य आणि मूल्यमापन हे त्या विषयाच्या शैक्षणिक वैशिष्ट्यांनुसार स्वतंत्र व अचूक ठेवा.`
    : `स्वतंत्र विषय नियोजनाचे निर्देश:
- प्रत्येक घटकाच्या 'subjectName' मध्ये "${displaySubjectLabel}" लिहा.`
}

शिक्षकाने दिलेले अतिरिक्त संदर्भ:
- वार्षिक नियोजन उपलब्धता स्थिती: ${hasAnnualPlan ? 'शिक्षकाने वार्षिक नियोजन संदर्भ दिला आहे (खालील मजकूर/फाईल पहा).' : 'शिक्षकाने या इयत्तेचे अधिकृत वार्षिक नियोजन अपलोड केलेले नाही. कृपया याची स्पष्ट नोंद ठेवा आणि उपलब्ध नसलेली माहिती स्वतः बनवू नका.'}
- वार्षिक नियोजन मजकूर (असल्यास): ${annualPlanText.trim() || 'उपलब्ध नाही'}
- पाठ्यपुस्तक पाठ / संदर्भ घटक (असल्यास): ${textbookUnitsText.trim() || 'उपलब्ध नाही (महाराष्ट्र राज्य पाठ्यपुस्तक संदर्भानुसार संबंधित इयत्तेचे योग्य घटक निवडा)'}
- शालेय दिवस / सुट्ट्या / परीक्षा तपशील (असल्यास): ${workingDaysNote.trim() || 'उपलब्ध नाही (स्वतःहून शालेय दिवसांची संख्या ठरवू नका)'}
- शिक्षकांच्या विशेष सूचना: ${teacherInstructions.trim() || 'काहीही नाही'}

विषयनिहाय विशेष भर:
${subjectFocusBlock}

कृपया अंतिम गुणवत्ता तपासणी (Section 13) मधील सर्व १२ मुद्द्यांची तपासणी करून गुणवत्ता अहवालही पूर्ण भरा.`;

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

    for (const file of uploadedFiles) {
      const roleDesc = ROLE_LABELS[file.role] || 'शिक्षकाचा संदर्भ दस्तऐवज';
      if (file.textContent && file.textContent.trim().length > 0) {
        parts.push({
          text: `[संदर्भ दस्तऐवज: ${file.name} | ${roleDesc}]\n${file.textContent.slice(0, 45000)}`,
        });
      } else if (file.base64Data && file.mimeType) {
        parts.push({
          text: `[संदर्भ फाईल: ${file.name} | ${roleDesc}]`,
        });
        parts.push({
          inlineData: {
            mimeType: file.mimeType,
            data: file.base64Data,
          },
        });
      }
    }

    parts.push({ text: textPrompt });

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: PLAN_RESPONSE_SCHEMA,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MEDIUM,
          },
        },
      })
    );

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText) as {
      workingDaysInfo: string;
      summaryNote: string;
      units: Array<Record<string, string>>;
      qualityReport: Record<string, unknown>;
    };

    const nowIso = new Date().toISOString();
    const plan = {
      id: `plan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: nowIso,
      updatedAt: nowIso,
      header: {
        schoolName,
        kendraName,
        taluka,
        district,
        academicYear,
        grade,
        subject: displaySubjectLabel,
        subjects: normalizedSubjects,
        month,
        workingDaysInfo: parsed.workingDaysInfo,
      },
      summaryNote: parsed.summaryNote,
      units: (parsed.units || []).map((unit, idx) => {
        const unitSubj = unit.subjectName?.trim() || normalizedSubjects[0] || displaySubjectLabel;
        let lessonText = unit.lessonUnit || '';
        if (isCombined && unitSubj && !lessonText.includes(unitSubj)) {
          lessonText = `[${unitSubj}] ${lessonText}`;
        }
        return {
          id: `unit_${Date.now()}_${idx + 1}`,
          subjectName: unitSubj,
          lessonUnit: lessonText,
          content: unit.content || '',
          learningOutcomes: unit.learningOutcomes || '',
          microOutcomes: unit.microOutcomes || '',
          teacherGuidedSession: unit.teacherGuidedSession || '',
          groupWorkSession: unit.groupWorkSession || '',
          individualPractice: unit.individualPractice || '',
          materialsAndPrep: unit.materialsAndPrep || '',
          assessment: unit.assessment || '',
          parentActivities: unit.parentActivities || '',
        };
      }),
      qualityReport: parsed.qualityReport,
    };

    res.json({ plan });
  } catch (error: unknown) {
    console.error('Error in /api/generate-plan:', error);
    const { status, message } = mapGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.post('/api/regenerate-unit', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      grade?: string;
      subject?: string;
      month?: string;
      unit?: Record<string, string>;
      refinementInstruction?: string;
    };

    const { grade, subject, month, unit, refinementInstruction } = body;
    if (!grade || !subject || !month || !unit) {
      res.status(400).json({ error: 'घटक सुधारण्यासाठी आवश्यक माहिती अपूर्ण आहे.' });
      return;
    }

    const ai = getGeminiClient();

    const prompt = `महाराष्ट्र राज्य शालेय शिक्षण विभाग अभ्यासक्रमानुसार खालील एका पाठ/घटकाचे १० स्तंभी मासिक नियोजन सुधारित करा.

इयत्ता: ${grade}
विषय: ${subject}
महिना: ${month}
सध्याचा घटक:
${JSON.stringify(unit, null, 2)}

शिक्षकाची सुधारणा सूचना:
${refinementInstruction?.trim() || 'हा घटक अधिक स्पष्ट, कृतीआधारित, क्षमताधारित मूल्यमापन प्रश्नांसह आणि वर्गात थेट वापरण्यायोग्य स्वरूपात सुधारित करा.'}

कृपया सर्व १० स्तंभांची रचना व क्रम कायम ठेवून अद्ययावत केलेली मराठी ओळ JSON स्वरूपात द्या.`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: UNIT_RESPONSE_SCHEMA,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      })
    );

    const rawText = (response.text ?? '{}').trim();
    const updated = JSON.parse(rawText) as Record<string, string>;

    res.json({
      unit: {
        id: unit.id || `unit_${Date.now()}`,
        subjectName: updated.subjectName || unit.subjectName || subject,
        lessonUnit: updated.lessonUnit || unit.lessonUnit || '',
        content: updated.content || unit.content || '',
        learningOutcomes: updated.learningOutcomes || unit.learningOutcomes || '',
        microOutcomes: updated.microOutcomes || unit.microOutcomes || '',
        teacherGuidedSession: updated.teacherGuidedSession || unit.teacherGuidedSession || '',
        groupWorkSession: updated.groupWorkSession || unit.groupWorkSession || '',
        individualPractice: updated.individualPractice || unit.individualPractice || '',
        materialsAndPrep: updated.materialsAndPrep || unit.materialsAndPrep || '',
        assessment: updated.assessment || unit.assessment || '',
        parentActivities: updated.parentActivities || unit.parentActivities || '',
      },
    });
  } catch (error: unknown) {
    console.error('Error in /api/regenerate-unit:', error);
    const { status, message } = mapGeminiError(error);
    res.status(status).json({ error: message });
  }
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

async function startServer() {
  const httpServer = http.createServer(app);

  await new Promise<void>((resolve) => {
    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log(`Server listening on http://0.0.0.0:${PORT}`);
      resolve();
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
