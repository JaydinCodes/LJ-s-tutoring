import { PDFDocument, StandardFonts, type PDFFont, type PDFPage, rgb } from 'npm:pdf-lib@1.17.1';

export interface ProgressReportDocument {
  report_id: string;
  report_number: string;
  period_label: string;
  period_start: string;
  period_end: string;
  published_at: string;
  path: string;
  filename: string;
  issuer: Record<string, string | null>;
  student: {
    full_name: string;
    grade?: string | null;
    school?: string | null;
    subjects?: string[];
  };
  guardians: Array<{ full_name: string; relationship_type: string }>;
  summary_comment?: string | null;
  recommended_actions?: string | null;
  metrics: {
    overall_average?: number | null;
    trend_delta?: number | null;
    trend_direction?: string | null;
    attendance_rate?: number | null;
    approved_sessions?: number | null;
    approved_hours?: number | null;
    submission_rate?: number | null;
    graded_count?: number | null;
    active_goals?: number | null;
    achieved_goals?: number | null;
    gaps_count?: number | null;
  };
  subjects: Array<{
    subject_name: string;
    average_mark: number;
    earliest_mark: number;
    latest_mark: number;
    trend_delta: number;
    trend_direction: string;
    evidence_count: number;
  }>;
  gaps: Array<{
    subject_name: string;
    area: string;
    current_score: number;
    severity: string;
    detail?: string | null;
  }>;
  objectives: Array<{
    title: string;
    subject?: string | null;
    status: string;
    progress_pct?: number | null;
    due_date?: string | null;
  }>;
  lessons: Array<{
    date: string;
    subject_name: string;
    tutor_name: string;
    attendance_status: string;
    topics_covered?: string | null;
    homework_assigned?: string | null;
    student_summary?: string | null;
  }>;
  results: Array<{
    assignment_title: string;
    work_type?: string;
    subject_name: string;
    marks_awarded: number;
    feedback?: string | null;
    released_at?: string | null;
    submitted_at?: string | null;
  }>;
}

const navy = rgb(0.063, 0.09, 0.16);
const muted = rgb(0.28, 0.34, 0.42);
const gold = rgb(0.88, 0.65, 0.19);
const pale = rgb(0.955, 0.966, 0.978);
const white = rgb(1, 1, 1);
const green = rgb(0.06, 0.45, 0.25);
const amber = rgb(0.68, 0.42, 0.04);
const red = rgb(0.7, 0.14, 0.14);

const dateFormatter = new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium', timeZone: 'UTC' });
const formatDate = (iso?: string | null) => {
  if (!iso) return '—';
  const normalized = iso.length === 10 ? `${iso}T00:00:00Z` : iso;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? iso : dateFormatter.format(parsed);
};

let logoBytesPromise: Promise<Uint8Array> | undefined;
function loadLogoBytes() {
  logoBytesPromise ??= Deno.readFile(new URL('./assets/odysseus.png', import.meta.url));
  return logoBytesPromise;
}

export async function renderProgressReportDocument(record: ProgressReportDocument) {
  const document = await PDFDocument.create();
  const [font, boldFont, logoBytes] = await Promise.all([
    document.embedFont(StandardFonts.Helvetica),
    document.embedFont(StandardFonts.HelveticaBold),
    loadLogoBytes(),
  ]);
  const logo = await document.embedPng(logoBytes);
  const supported = new Set(font.getCharacterSet());
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const left = 42;
  const right = pageWidth - left;
  const width = right - left;
  let page: PDFPage = document.addPage([pageWidth, pageHeight]);
  let y = 0;

  const clean = (value: string) => [...value.normalize('NFC')].map((char) => {
    if (char === '\n') return '\n';
    const cp = char.codePointAt(0) ?? 0;
    if (supported.has(cp)) return char;
    const ascii = char.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
    if (ascii.length === 1 && supported.has(ascii.codePointAt(0) ?? 0)) return ascii;
    return '?';
  }).join('');

  function text(value: string, x: number, baseline: number, size = 9.5, color = navy, activeFont: PDFFont = font) {
    page.drawText(clean(value).replace(/\n/g, ' '), { x, y: baseline, size, font: activeFont, color });
  }

  function alignRight(value: string, x: number, baseline: number, size = 9.5, color = navy, activeFont: PDFFont = font) {
    const safe = clean(value).replace(/\n/g, ' ');
    page.drawText(safe, { x: x - activeFont.widthOfTextAtSize(safe, size), y: baseline, size, font: activeFont, color });
  }

  function wrap(value: string, maxWidth: number, size = 9.5, activeFont: PDFFont = font) {
    const result: string[] = [];
    for (const para of clean(value).split('\n')) {
      let line = '';
      for (let word of para.split(/\s+/).filter(Boolean)) {
        const candidate = line ? `${line} ${word}` : word;
        if (activeFont.widthOfTextAtSize(candidate, size) <= maxWidth) {
          line = candidate;
          continue;
        }
        if (line) result.push(line);
        while (activeFont.widthOfTextAtSize(word, size) > maxWidth) {
          const letters = [...word];
          let length = 1;
          while (length < letters.length &&
            activeFont.widthOfTextAtSize(letters.slice(0, length + 1).join(''), size) <= maxWidth) length++;
          result.push(letters.slice(0, length).join(''));
          word = letters.slice(length).join('');
        }
        line = word;
      }
      if (line) result.push(line);
    }
    return result;
  }

  function drawPageHeader(continued = false) {
    page.drawRectangle({ x: 0, y: pageHeight - 86, width: pageWidth, height: 86, color: navy });
    page.drawRectangle({ x: 0, y: pageHeight - 90, width: pageWidth, height: 4, color: gold });
    page.drawImage(logo, { x: left, y: pageHeight - 66, width: 42, height: 42 });
    const company = record.issuer?.company_name || 'Project Odysseus';
    text(company.toUpperCase(), left + 54, pageHeight - 38, 13, white, boldFont);
    text('ACADEMIC PROGRESS REPORT', left + 54, pageHeight - 55, 9, gold, boldFont);
    alignRight(record.report_number, right, pageHeight - 38, 12, white, boldFont);
    alignRight(continued ? `${record.student.full_name} (continued)` : record.period_label, right, pageHeight - 55, 9, pale, font);
    y = pageHeight - 112;
  }

  function addPage(continued = false) {
    page = document.addPage([pageWidth, pageHeight]);
    drawPageHeader(continued);
  }

  function ensureSpace(required: number) {
    if (y - required < 54) {
      addPage(true);
    }
  }

  function sectionHeading(title: string) {
    ensureSpace(32);
    text(title.toUpperCase(), left, y, 9.5, navy, boldFont);
    page.drawRectangle({ x: left, y: y - 5, width, height: 1.2, color: gold });
    y -= 20;
  }

  drawPageHeader(false);

  // Learner & reporting period card
  const guardianNames = record.guardians.map((g) => `${g.full_name} (${g.relationship_type})`).join(', ');
  const infoHeight = guardianNames ? 72 : 58;
  page.drawRectangle({ x: left, y: y - infoHeight, width, height: infoHeight, color: pale });
  text('LEARNER', left + 12, y - 16, 8, muted, boldFont);
  text(record.student.full_name, left + 12, y - 31, 13, navy, boldFont);
  const subline = [record.student.grade, record.student.school].filter(Boolean).join(' · ') || 'Enrolled learner';
  text(subline, left + 12, y - 46, 9, muted);
  if (guardianNames) {
    text(`Prepared for: ${guardianNames}`, left + 12, y - 61, 8.5, navy);
  }
  alignRight('REPORTING PERIOD', right - 12, y - 16, 8, muted, boldFont);
  alignRight(record.period_label, right - 12, y - 31, 10.5, navy, boldFont);
  alignRight(`${formatDate(record.period_start)} – ${formatDate(record.period_end)}`, right - 12, y - 46, 8.5, muted);
  alignRight(`Issued ${formatDate(record.published_at)}`, right - 12, y - 61, 8, muted);
  y -= infoHeight + 16;

  // KPI summary row (4 boxes)
  const kpiGap = 8;
  const kpiWidth = (width - kpiGap * 3) / 4;
  const kpis = [
    {
      label: 'OVERALL AVERAGE',
      value: record.metrics.overall_average != null ? `${record.metrics.overall_average}%` : '—',
      sub: record.metrics.trend_delta
        ? `${Number(record.metrics.trend_delta) > 0 ? '+' : ''}${record.metrics.trend_delta}% trend`
        : 'Baseline',
    },
    {
      label: 'ATTENDANCE',
      value: record.metrics.attendance_rate != null ? `${record.metrics.attendance_rate}%` : '—',
      sub: `${record.metrics.approved_sessions ?? 0} sessions · ${record.metrics.approved_hours ?? 0}h`,
    },
    {
      label: 'GRADED WORK',
      value: String(record.metrics.graded_count ?? record.results.length),
      sub: record.metrics.submission_rate != null ? `${record.metrics.submission_rate}% submitted` : 'Released marks',
    },
    {
      label: 'OBJECTIVES & GAPS',
      value: `${record.metrics.achieved_goals ?? 0}/${(record.metrics.active_goals ?? 0) + (record.metrics.achieved_goals ?? 0)}`,
      sub: `${record.gaps.length} focus area${record.gaps.length === 1 ? '' : 's'}`,
    },
  ];
  kpis.forEach((kpi, index) => {
    const x = left + index * (kpiWidth + kpiGap);
    page.drawRectangle({ x, y: y - 54, width: kpiWidth, height: 54, color: pale });
    page.drawRectangle({ x, y: y - 4, width: kpiWidth, height: 4, color: navy });
    text(kpi.label, x + 8, y - 16, 7.5, muted, boldFont);
    text(kpi.value, x + 8, y - 34, 14, navy, boldFont);
    text(kpi.sub, x + 8, y - 47, 8, muted);
  });
  y -= 72;

  // Executive summary & next steps
  if (record.summary_comment || record.recommended_actions) {
    sectionHeading('Academic Summary & Recommended Next Steps');
    if (record.summary_comment) {
      for (const line of wrap(record.summary_comment, width, 9.5)) {
        ensureSpace(14);
        text(line, left, y, 9.5, navy);
        y -= 13.5;
      }
      y -= 6;
    }
    if (record.recommended_actions) {
      ensureSpace(16);
      text('Recommended next steps:', left, y, 9, navy, boldFont);
      y -= 14;
      for (const line of wrap(record.recommended_actions, width, 9.5)) {
        ensureSpace(14);
        text(line, left, y, 9.5, muted);
        y -= 13.5;
      }
      y -= 8;
    }
  }

  // Subject performance analytics table
  sectionHeading('Subject-Level Performance & Trends');
  if (record.subjects.length === 0) {
    text('No graded subject evidence recorded in this period.', left, y, 9, muted);
    y -= 20;
  } else {
    ensureSpace(24);
    page.drawRectangle({ x: left, y: y - 16, width, height: 18, color: navy });
    text('Subject', left + 8, y - 11, 8.5, white, boldFont);
    alignRight('Average', left + 250, y - 11, 8.5, white, boldFont);
    alignRight('Start -> Latest', left + 355, y - 11, 8.5, white, boldFont);
    alignRight('Trend', left + 445, y - 11, 8.5, white, boldFont);
    alignRight('Items', right - 8, y - 11, 8.5, white, boldFont);
    y -= 24;

    record.subjects.forEach((subj, idx) => {
      ensureSpace(20);
      if (idx % 2 === 1) {
        page.drawRectangle({ x: left, y: y - 5, width, height: 18, color: pale });
      }
      const deltaLabel = subj.trend_direction === 'baseline'
        ? 'Baseline'
        : `${subj.trend_delta > 0 ? '+' : ''}${subj.trend_delta}% (${subj.trend_direction})`;
      const deltaColor = subj.trend_direction === 'improving' ? green : subj.trend_direction === 'declining' ? red : muted;
      text(subj.subject_name, left + 8, y, 9, navy, boldFont);
      alignRight(`${subj.average_mark}%`, left + 250, y, 9, navy, boldFont);
      alignRight(`${subj.earliest_mark}% -> ${subj.latest_mark}%`, left + 355, y, 8.5, muted);
      alignRight(deltaLabel, left + 445, y, 8.5, deltaColor, boldFont);
      alignRight(String(subj.evidence_count), right - 8, y, 9, muted);
      y -= 18;
    });
    y -= 10;
  }

  // Learning gaps
  if (record.gaps.length > 0) {
    sectionHeading('Identified Learning Gaps & Focus Areas');
    for (const gap of record.gaps.slice(0, 8)) {
      const detailLines = wrap(gap.detail || 'Targeted revision recommended.', width - 16, 8.5);
      const boxHeight = 20 + detailLines.length * 12;
      ensureSpace(boxHeight + 8);
      page.drawRectangle({ x: left, y: y - boxHeight + 10, width, height: boxHeight, color: pale });
      const badgeColor = gap.severity === 'high' ? red : amber;
      text(`${gap.subject_name} · ${gap.area}`, left + 8, y - 2, 9, navy, boldFont);
      alignRight(`${gap.current_score}% (${gap.severity === 'high' ? 'High priority' : 'Focus area'})`, right - 8, y - 2, 8.5, badgeColor, boldFont);
      let lineY = y - 15;
      for (const line of detailLines) {
        text(line, left + 8, lineY, 8.5, muted);
        lineY -= 12;
      }
      y -= boxHeight + 6;
    }
    y -= 6;
  }

  // Individual learning objectives
  if (record.objectives.length > 0) {
    sectionHeading('Individual Learning Objectives');
    for (const goal of record.objectives.slice(0, 8)) {
      ensureSpace(22);
      const statusLabel = goal.progress_pct != null ? `${goal.progress_pct}% · ${goal.status}` : goal.status;
      text(goal.title, left, y, 9, navy, boldFont);
      alignRight(statusLabel.toUpperCase(), right, y, 8, goal.status === 'completed' ? green : navy, boldFont);
      y -= 12;
      const meta = [goal.subject || 'General', goal.due_date ? `Target date: ${formatDate(goal.due_date)}` : null].filter(Boolean).join(' · ');
      text(meta, left, y, 8.5, muted);
      y -= 14;
    }
    y -= 6;
  }

  // Released marks & assessments
  if (record.results.length > 0) {
    sectionHeading('Released Marks & Assessments');
    ensureSpace(22);
    page.drawRectangle({ x: left, y: y - 15, width, height: 17, color: navy });
    text('Assessment / Assignment', left + 8, y - 10, 8.5, white, boldFont);
    text('Subject', left + 240, y - 10, 8.5, white, boldFont);
    alignRight('Mark', left + 410, y - 10, 8.5, white, boldFont);
    alignRight('Date', right - 8, y - 10, 8.5, white, boldFont);
    y -= 23;

    for (const res of record.results.slice(0, 12)) {
      const feedbackLines = res.feedback ? wrap(`Feedback: ${res.feedback}`, width - 16, 8) : [];
      ensureSpace(18 + feedbackLines.length * 11);
      text(res.assignment_title, left + 8, y, 9, navy, boldFont);
      text(res.subject_name, left + 240, y, 8.5, muted);
      alignRight(`${res.marks_awarded}%`, left + 410, y, 9, res.marks_awarded >= 65 ? green : amber, boldFont);
      alignRight(formatDate(res.released_at || res.submitted_at), right - 8, y, 8.5, muted);
      y -= 13;
      for (const fl of feedbackLines.slice(0, 2)) {
        text(fl, left + 12, y, 8, muted);
        y -= 11;
      }
      y -= 4;
    }
    y -= 6;
  }

  // Tutor feedback & lesson history
  if (record.lessons.length > 0) {
    sectionHeading('Recent Tutor Feedback & Lesson History');
    for (const lesson of record.lessons.slice(0, 6)) {
      const notes = [
        lesson.topics_covered ? `Topics: ${lesson.topics_covered}` : null,
        lesson.student_summary ? `Tutor note: ${lesson.student_summary}` : null,
        lesson.homework_assigned ? `Homework: ${lesson.homework_assigned}` : null,
      ].filter(Boolean).join(' | ');
      const lines = notes ? wrap(notes, width - 8, 8.5) : ['Session completed.'];
      ensureSpace(18 + lines.length * 12);
      text(`${formatDate(lesson.date)} · ${lesson.subject_name} (${lesson.tutor_name})`, left, y, 9, navy, boldFont);
      alignRight(lesson.attendance_status.toUpperCase(), right, y, 8, lesson.attendance_status === 'present' ? green : amber, boldFont);
      y -= 13;
      for (const line of lines.slice(0, 3)) {
        text(line, left + 6, y, 8.5, muted);
        y -= 11.5;
      }
      y -= 5;
    }
  }

  // Footer across all pages
  const pages = document.getPages();
  const company = record.issuer?.company_name || 'Project Odysseus';
  const contact = [record.issuer?.email, record.issuer?.phone].filter(Boolean).join(' · ');
  pages.forEach((p, idx) => {
    p.drawRectangle({ x: left, y: 36, width, height: 0.75, color: gold });
    p.drawText(clean(`${company}${contact ? ` · ${contact}` : ''} · Confidential Learner Progress Report`), {
      x: left,
      y: 22,
      size: 7.5,
      font,
      color: muted,
    });
    const pageLabel = `Page ${idx + 1} of ${pages.length}`;
    p.drawText(pageLabel, {
      x: right - font.widthOfTextAtSize(pageLabel, 7.5),
      y: 22,
      size: 7.5,
      font,
      color: muted,
    });
  });

  return document.save();
}
