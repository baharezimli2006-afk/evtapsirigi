import type {
  Assignment,
  Classroom,
  QuizAttempt,
  StudentAnalyticsSummary,
  Submission,
} from '../types/models';
import { formatDateTimeAz } from './analytics';

function csvEscape(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadBlob(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportClassroomCsvReport(
  classroom: Classroom,
  assignments: Assignment[],
  submissions: Submission[],
  attempts: QuizAttempt[]
): void {
  const classAsg = assignments.filter((a) => a.classId === classroom.id);
  const classSubs = submissions.filter((s) => s.classId === classroom.id);
  const classAtts = attempts.filter((a) => a.classId === classroom.id);

  const headers = [
    'Şagird',
    'Sinif',
    'Fənn',
    'Təqdim edilən tapşırıq',
    'Ümumi tapşırıq',
    'Tapşırıq orta (%)',
    'Test sayı',
    'Test orta (%)',
    'Vaxtında təqdimat (%)',
  ];

  const rows = classroom.studentIds.map((sid) => {
    const name = classroom.studentNames[sid] || sid;
    const stuSubs = classSubs.filter((s) => s.studentId === sid);
    const stuAtts = classAtts.filter((a) => a.studentId === sid);
    const gradedSubs = stuSubs.filter((s) => typeof s.score === 'number' && s.maxScore > 0);
    const asgAvg =
      gradedSubs.length === 0
        ? 0
        : Math.round(gradedSubs.reduce((acc, s) => acc + ((s.score ?? 0) * 100) / s.maxScore, 0) / gradedSubs.length);
    const quizAvg =
      stuAtts.length === 0
        ? 0
        : Math.round(stuAtts.reduce((acc, a) => acc + a.percentage, 0) / stuAtts.length);
    const onTimePct =
      stuSubs.length === 0
        ? 0
        : Math.round((stuSubs.filter((s) => !s.late).length * 100) / stuSubs.length);

    return [
      name,
      classroom.name,
      classroom.subject,
      stuSubs.length,
      classAsg.length,
      asgAvg,
      stuAtts.length,
      quizAvg,
      onTimePct,
    ]
      .map(csvEscape)
      .join(',');
  });

  const csv = '\uFEFF' + [headers.map(csvEscape).join(','), ...rows].join('\n');
  const safeName = classroom.name.replace(/[^a-zA-Z0-9_-]/g, '_');
  downloadBlob(csv, `EduTrack_${safeName}_Hesabat.csv`, 'text/csv;charset=utf-8;');
}

export function exportStudentAnalyticsCsv(
  studentName: string,
  summary: StudentAnalyticsSummary,
  submissions: Submission[],
  attempts: QuizAttempt[]
): void {
  const lines: string[] = [];
  lines.push(['Göstərici', 'Dəyər'].map(csvEscape).join(','));
  lines.push(['Şagird', studentName].map(csvEscape).join(','));
  lines.push(['Tapşırıq tamamlanma (%)', summary.completionRatePercent].map(csvEscape).join(','));
  lines.push(['Vaxtında təqdimat (%)', summary.onTimeRatePercent].map(csvEscape).join(','));
  lines.push(['Tapşırıq orta (%)', summary.averageAssignmentPercent].map(csvEscape).join(','));
  lines.push(['Test orta (%)', summary.averageQuizPercent].map(csvEscape).join(','));
  lines.push('');
  lines.push(['Tapşırıq', 'Fənn', 'Status', 'Bal', 'Tarix'].map(csvEscape).join(','));
  submissions.forEach((s) => {
    lines.push(
      [
        s.assignmentTitle,
        s.subject,
        s.status,
        typeof s.score === 'number' ? `${s.score}/${s.maxScore}` : 'Gözləyir',
        formatDateTimeAz(s.submittedAtMillis),
      ]
        .map(csvEscape)
        .join(',')
    );
  });
  lines.push('');
  lines.push(['Test', 'Fənn', 'Bal', 'Faiz (%)', 'Tarix'].map(csvEscape).join(','));
  attempts.forEach((a) => {
    lines.push(
      [
        a.quizTitle,
        a.subject,
        `${a.totalScore}/${a.maxScore}`,
        `${a.percentage}%`,
        formatDateTimeAz(a.submittedAtMillis),
      ]
        .map(csvEscape)
        .join(',')
    );
  });

  const csv = '\uFEFF' + lines.join('\n');
  const safeName = studentName.replace(/\s+/g, '_');
  downloadBlob(csv, `EduTrack_${safeName}_Analitika.csv`, 'text/csv;charset=utf-8;');
}

export function printHtmlReport(title: string, subtitle: string, rows: Array<Record<string, string | number>>): void {
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) {
    window.print();
    return;
  }
  const cols = rows.length > 0 ? Object.keys(rows[0]) : [];
  const escapeHtml = (s: unknown) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const html = `<!doctype html>
<html lang="az">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: Inter, Arial, sans-serif; color: #0f172a; padding: 32px; }
    h1 { color: #1e3a8a; margin: 0 0 6px; font-size: 22px; }
    p { color: #475569; margin: 0 0 20px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { border: 1px solid #cbd5e1; padding: 10px 12px; text-align: left; }
    th { background: #eff6ff; color: #1e3a8a; font-weight: 600; }
    tr:nth-child(even) td { background: #f8fafc; }
    .footer { margin-top: 24px; font-size: 11px; color: #64748b; }
  </style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <p>${escapeHtml(subtitle)} • Yaradılma tarixi: ${escapeHtml(formatDateTimeAz(Date.now()))}</p>
  <table>
    <thead>
      <tr>${cols.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr>
    </thead>
    <tbody>
      ${rows
        .map(
          (r) =>
            `<tr>${cols.map((c) => `<td>${escapeHtml(r[c])}</td>`).join('')}</tr>`
        )
        .join('')}
    </tbody>
  </table>
  <div class="footer">EduTrack Rəqəmsal Təhsil Platforması</div>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`;
  win.document.open();
  win.document.write(html);
  win.document.close();
}

export interface ProcessedAttachment {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  previewDataUrl?: string;
}

const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'doc', 'jpg', 'jpeg', 'png'];
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export async function processUploadedFile(file: File): Promise<ProcessedAttachment> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    throw new Error('Yalnız PDF, DOCX, DOC, JPG və PNG faylları dəstəklənir.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Faylın ölçüsü 5 MB-dan böyük ola bilməz.');
  }

  let previewDataUrl: string | undefined;

  if (file.type.startsWith('image/')) {
    previewDataUrl = await compressImageToDataUrl(file, 960, 0.72);
    // Keep within Firestore rules attachmentPreview <= 450,000 chars
    if (previewDataUrl.length > 430_000) {
      previewDataUrl = await compressImageToDataUrl(file, 640, 0.55);
    }
    if (previewDataUrl.length > 440_000) {
      previewDataUrl = undefined;
    }
  }

  return {
    fileName: file.name.slice(0, 150),
    mimeType: file.type || 'application/octet-stream',
    sizeBytes: file.size,
    previewDataUrl,
  };
}

function compressImageToDataUrl(file: File, maxDim: number, quality: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Şəkil faylı oxunmadı.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Şəkil emal edilə bilmədi.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
