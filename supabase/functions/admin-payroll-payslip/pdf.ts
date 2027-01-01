import pdfLib from 'npm:pdf-lib@1.17.1/dist/pdf-lib.min.js';
import type { PDFFont, PDFPage } from 'npm:pdf-lib@1.17.1';

const { PDFDocument, StandardFonts, rgb } = pdfLib as typeof import('npm:pdf-lib@1.17.1');

export interface PayslipDocument {
  invoice_id: string;
  number: string;
  state: 'draft' | 'approved' | 'paid';
  path: string;
  filename: string;
  issuer: Record<string, string | null>;
  tutor_name: string;
  tutor_email: string;
  period_start: string;
  period_end: string;
  period_status: string;
  paid_on: string | null;
  total_minutes: number;
  session_earnings: number;
  adjustment_total: number;
  total_amount: number;
  lines: Array<{
    line_type: 'session' | 'adjustment';
    description: string;
    minutes: number;
    rate: number;
    group_session_flat_rate?: boolean;
    amount: number;
  }>;
}

const navy = rgb(0.063, 0.09, 0.16);
const muted = rgb(0.28, 0.34, 0.42);
const gold = rgb(0.88, 0.65, 0.19);
const pale = rgb(0.955, 0.966, 0.978);
const white = rgb(1, 1, 1);
const green = rgb(0.06, 0.45, 0.25);
const amber = rgb(0.68, 0.42, 0.04);

const money = (amount: number) => {
  const n = Number(amount);
  return n < 0 ? `-R ${Math.abs(n).toFixed(2)}` : `R ${n.toFixed(2)}`;
};
const hoursLabel = (minutes: number) => `${(Number(minutes) / 60).toFixed(2)} h (${minutes} min)`;
const dateFormatter = new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium', timeZone: 'UTC' });
const formatDate = (iso: string) => dateFormatter.format(new Date(`${iso}T00:00:00Z`));

let logoBytesPromise: Promise<Uint8Array> | undefined;
function loadLogoBytes() {
  logoBytesPromise ??= Deno.readFile(new URL('./assets/odysseus.png', import.meta.url));
  return logoBytesPromise;
}

export async function renderPayslipDocument(record: PayslipDocument) {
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

  function text(value: string, x: number, baseline: number, size = 10, color = navy, activeFont: PDFFont = font) {
    page.drawText(clean(value).replace(/\n/g, ' '), { x, y: baseline, size, font: activeFont, color });
  }

  function alignRight(value: string, x: number, baseline: number, size = 10, color = navy, activeFont: PDFFont = font) {
    const safe = clean(value).replace(/\n/g, ' ');
    page.drawText(safe, { x: x - activeFont.widthOfTextAtSize(safe, size), y: baseline, size, font: activeFont, color });
  }

  function wrap(value: string, maxWidth: number, size = 10, activeFont: PDFFont = font) {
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

  function paragraph(lines: string[], x: number, start: number, size = 10) {
    let baseline = start;
    for (const line of lines) {
      text(line, x, baseline, size);
      baseline -= 14;
    }
    return baseline;
  }

  function drawPageHeader() {
    page.drawRectangle({ x: 0, y: pageHeight - 8, width: pageWidth, height: 8, color: gold });
    page.drawRectangle({ x: left, y: pageHeight - 92, width, height: 60, color: navy });
    const logoSize = logo.scaleToFit(52, 52);
    page.drawImage(logo, { x: left + 7, y: pageHeight - 88, ...logoSize });
    text('PROJECT ODYSSEUS', left + 72, pageHeight - 68, 15, white, boldFont);
    text('Tutor Payslip', left, pageHeight - 128, 24, navy, boldFont);
    text(record.number, left, pageHeight - 148, 11, muted, boldFont);
    const badgeColor = record.state === 'paid' ? green : record.state === 'draft' ? amber : navy;
    alignRight(record.state.toUpperCase(), right, pageHeight - 124, 12, badgeColor, boldFont);
    y = pageHeight - 180;
  }

  function addPage() {
    page = document.addPage([pageWidth, pageHeight]);
    drawPageHeader();
  }

  function tableHeader() {
    page.drawRectangle({ x: left, y: y - 10, width, height: 24, color: pale });
    text('ITEM', left + 8, y, 9, muted, boldFont);
    alignRight('DURATION', left + 315, y, 9, muted, boldFont);
    alignRight('RATE', left + 410, y, 9, muted, boldFont);
    alignRight('AMOUNT', right - 8, y, 9, muted, boldFont);
    y -= 30;
  }

  drawPageHeader();
  text('ISSUED BY', left, y, 9, muted, boldFont);
  const issuerLines = [record.issuer.company_name, record.issuer.address, record.issuer.email, record.issuer.registration]
    .flatMap((part) => part ? wrap(part, width / 2 - 22) : []);
  const issuerEnd = paragraph(issuerLines, left, y - 18);

  const rightCol = left + width / 2 + 10;
  text('TUTOR', rightCol, y, 9, muted, boldFont);
  y = paragraph(wrap(record.tutor_name, width / 2 - 12), rightCol, y - 18);
  const metaLines = [
    record.tutor_email || null,
    `Pay period: ${formatDate(record.period_start)} – ${formatDate(record.period_end)}`,
    `Hours worked: ${hoursLabel(record.total_minutes)}`,
    record.paid_on ? `Paid on: ${formatDate(record.paid_on)}` : `Period status: ${record.period_status}`,
  ].filter((part): part is string => Boolean(part));
  y = paragraph(metaLines, rightCol, y - 4);
  y = Math.min(issuerEnd, y) - 24;

  tableHeader();
  for (const line of record.lines) {
    const description = wrap(line.description, 240);
    const height = Math.max(24, description.length * 14 + 9);
    if (y - height < 80) {
      addPage();
      tableHeader();
    }
    paragraph(description, left + 8, y);
    alignRight(line.line_type === 'session' ? `${line.minutes} min` : 'Adjustment', left + 315, y);
    alignRight(line.line_type === 'session' ? `${money(line.rate)} / ${line.group_session_flat_rate ? 'session' : 'h'}` : '—', left + 410, y);
    alignRight(money(line.amount), right - 8, y);
    page.drawLine({ start: { x: left, y: y - height + 9 }, end: { x: right, y: y - height + 9 }, color: pale });
    y -= height;
  }

  if (y - 115 < 55) addPage();
  y -= 20;
  text('Session earnings', right - 210, y);
  alignRight(money(record.session_earnings), right - 8, y);
  y -= 18;
  text('Adjustments (bonuses / deductions)', right - 210, y);
  alignRight(money(record.adjustment_total), right - 8, y);
  y -= 26;

  page.drawRectangle({ x: left, y: y - 12, width, height: 34, color: pale });
  text('Net payout (ZAR)', left + 8, y, 12, navy, boldFont);
  alignRight(money(record.total_amount), right - 8, y, 14, navy, boldFont);

  const pages = document.getPages();
  for (const [index, current] of pages.entries()) {
    page = current;
    text(record.number, left, 30, 8, muted);
    alignRight(`${index + 1} / ${pages.length}`, right, 30, 8, muted);
  }
  document.setTitle(`Tutor Payslip ${record.number}`);
  document.setAuthor('Project Odysseus');
  return document.save();
}
