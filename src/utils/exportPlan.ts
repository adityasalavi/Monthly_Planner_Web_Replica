import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { CURRICULUM_UNIT_NOTE, TEN_COLUMNS } from '../data/maharashtraCurriculum.ts';
import type { GeneratedMonthlyPlan } from '../types/planner.ts';

function sanitizeFileName(text: string): string {
  return text.replace(/[^\p{L}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '');
}

function escapeCsvCell(value: string): string {
  const normalized = (value || '').replace(/\r\n/g, '\n');
  if (normalized.includes('"') || normalized.includes(',') || normalized.includes('\n')) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

function downloadTextFile(content: string, fileName: string, mimeType: string): void {
  if (Capacitor.isNativePlatform()) {
    void shareTextFile(content, fileName);
    return;
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function shareTextFile(content: string, fileName: string): Promise<void> {
  try {
    const { uri } = await Filesystem.writeFile({
      path: fileName,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({
      title: fileName,
      files: [uri],
      dialogTitle: 'नियोजन फाईल जतन / शेअर करा',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'अज्ञात त्रुटी';
    window.alert(`फाईल तयार किंवा शेअर करता आली नाही: ${message}`);
  }
}

export function exportPlanToCsv(plan: GeneratedMonthlyPlan): void {
  const { header, units } = plan;
  const lines: string[] = [];

  lines.push(escapeCsvCell('अध्ययन निष्पत्तीवर आधारित मासिक नियोजन'));
  lines.push('');
  lines.push(`${escapeCsvCell('शाळेचे नाव')},${escapeCsvCell(header.schoolName)},${escapeCsvCell('केंद्र')},${escapeCsvCell(header.kendraName)}`);
  lines.push(`${escapeCsvCell('तालुका')},${escapeCsvCell(header.taluka)},${escapeCsvCell('जिल्हा')},${escapeCsvCell(header.district)}`);
  lines.push(`${escapeCsvCell('शैक्षणिक वर्ष')},${escapeCsvCell(header.academicYear)},${escapeCsvCell('इयत्ता')},${escapeCsvCell(header.grade)}`);
  lines.push(`${escapeCsvCell('विषय')},${escapeCsvCell(header.subject)},${escapeCsvCell('महिना')},${escapeCsvCell(header.month)}`);
  if (header.workingDaysInfo) {
    lines.push(`${escapeCsvCell('शालेय दिवस / नोंद')},${escapeCsvCell(header.workingDaysInfo)}`);
  }
  lines.push('');

  const headerRow = TEN_COLUMNS.map((col) => escapeCsvCell(`${col.marathiIndex}. ${col.title}`)).join(',');
  lines.push(headerRow);

  for (const unit of units) {
    const row = TEN_COLUMNS.map((col) => escapeCsvCell(unit[col.key] || '')).join(',');
    lines.push(row);
  }

  lines.push('');
  lines.push(`${escapeCsvCell('नोंद')},${escapeCsvCell(CURRICULUM_UNIT_NOTE)}`);

  const csvContent = '\uFEFF' + lines.join('\r\n');
  const fileName = `${sanitizeFileName(`मासिक_नियोजन_${header.grade}_${header.subject}_${header.month}_${header.academicYear}`)}.csv`;
  downloadTextFile(csvContent, fileName, 'text/csv;charset=utf-8;');
}

function escapeHtml(text: string): string {
  return (text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br/>');
}

export function exportPlanToWordDoc(plan: GeneratedMonthlyPlan): void {
  const { header, units, qualityReport } = plan;

  const tableHeaders = TEN_COLUMNS.map(
    (col) => `<th>${escapeHtml(col.marathiIndex)}. ${escapeHtml(col.title)}</th>`
  ).join('');

  const tableRows = units
    .map((unit) => {
      const cells = TEN_COLUMNS.map((col) => `<td>${escapeHtml(unit[col.key] || '')}</td>`).join('');
      return `<tr>${cells}</tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="mr">
<head>
  <meta charset="utf-8" />
  <title>अध्ययन निष्पत्तीवर आधारित मासिक नियोजन</title>
  <style>
    @page { size: A4 landscape; margin: 1.2cm; }
    body { font-family: 'Nirmala UI', 'Mangal', 'Noto Sans Devanagari', sans-serif; font-size: 10pt; color: #111827; }
    h1 { text-align: center; font-size: 15pt; margin-bottom: 12px; color: #0f172a; }
    .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    .meta-table td { border: 1px solid #cbd5e1; padding: 5px 8px; font-size: 9.5pt; }
    .meta-label { font-weight: bold; background-color: #f8fafc; width: 15%; }
    .plan-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    .plan-table th, .plan-table td { border: 1px solid #334155; padding: 6px; vertical-align: top; font-size: 8.5pt; word-wrap: break-word; }
    .plan-table th { background-color: #e2e8f0; font-weight: bold; text-align: left; }
    .note { margin-top: 12px; font-size: 8.5pt; color: #334155; border: 1px solid #cbd5e1; padding: 8px; background: #f8fafc; }
  </style>
</head>
<body>
  <h1>अध्ययन निष्पत्तीवर आधारित मासिक नियोजन</h1>
  <table class="meta-table">
    <tr>
      <td class="meta-label">शाळेचे नाव</td><td>${escapeHtml(header.schoolName)}</td>
      <td class="meta-label">केंद्र</td><td>${escapeHtml(header.kendraName)}</td>
    </tr>
    <tr>
      <td class="meta-label">तालुका</td><td>${escapeHtml(header.taluka)}</td>
      <td class="meta-label">जिल्हा</td><td>${escapeHtml(header.district)}</td>
    </tr>
    <tr>
      <td class="meta-label">शैक्षणिक वर्ष</td><td>${escapeHtml(header.academicYear)}</td>
      <td class="meta-label">इयत्ता</td><td>${escapeHtml(header.grade)}</td>
    </tr>
    <tr>
      <td class="meta-label">विषय</td><td>${escapeHtml(header.subject)}</td>
      <td class="meta-label">महिना</td><td>${escapeHtml(header.month)}</td>
    </tr>
  </table>
  <table class="plan-table">
    <thead><tr>${tableHeaders}</tr></thead>
    <tbody>${tableRows}</tbody>
  </table>
  <div class="note">
    <strong>नोंद :</strong> ${escapeHtml(CURRICULUM_UNIT_NOTE)}<br/><br/>
    <strong>वार्षिक नियोजन व संदर्भ नोंद:</strong> ${escapeHtml(qualityReport.annualPlanStatus)}<br/>
    <strong>शालेय दिवस नोंद:</strong> ${escapeHtml(header.workingDaysInfo)}
  </div>
</body>
</html>`;

  const fileName = `${sanitizeFileName(`मासिक_नियोजन_${header.grade}_${header.subject}_${header.month}_${header.academicYear}`)}.doc`;
  downloadTextFile('\uFEFF' + html, fileName, 'application/msword;charset=utf-8');
}

export async function copyPlanToClipboard(plan: GeneratedMonthlyPlan): Promise<boolean> {
  const { header, units } = plan;
  const headerBlock = [
    'अध्ययन निष्पत्तीवर आधारित मासिक नियोजन',
    `शाळेचे नाव: ${header.schoolName} | केंद्र: ${header.kendraName}`,
    `तालुका: ${header.taluka} | जिल्हा: ${header.district}`,
    `शैक्षणिक वर्ष: ${header.academicYear} | इयत्ता: ${header.grade} | विषय: ${header.subject} | महिना: ${header.month}`,
    '',
  ].join('\n');

  const unitBlocks = units
    .map((unit, idx) => {
      const cols = TEN_COLUMNS.map(
        (col) => `${col.marathiIndex}. ${col.title}:\n${unit[col.key] || '-'}`
      ).join('\n\n');
      return `=== घटक ${idx + 1}: ${unit.lessonUnit} ===\n\n${cols}`;
    })
    .join('\n\n----------------------------------------\n\n');

  const footerNote = `\n\nनोंद : ${CURRICULUM_UNIT_NOTE}`;

  try {
    await navigator.clipboard.writeText(headerBlock + unitBlocks + footerNote);
    return true;
  } catch {
    return false;
  }
}
