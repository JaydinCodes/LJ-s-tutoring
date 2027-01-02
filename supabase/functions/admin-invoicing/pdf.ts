import pdfLib from 'npm:pdf-lib@1.17.1/dist/pdf-lib.min.js';
import type { PDFFont, PDFPage } from 'npm:pdf-lib@1.17.1';

const { PDFDocument, StandardFonts, rgb } = pdfLib as typeof import('npm:pdf-lib@1.17.1');

export interface InvoiceDocument {
  kind: 'invoice' | 'receipt';
  state: 'original' | 'voided' | 'reversed';
  number: string;
  invoice_number: string;
  filename: string;
  path: string;
  issuer: Record<string, string | null>;
  student: string;
  date: string;
  due_on: string;
  subtotal: number;
  discount: number;
  total: number;
  lines: Array<{ description: string; quantity: number; minutes: number | null; unit_price: number; amount: number; flat_group_fee?: boolean }>;
}

const navy = rgb(0.063, 0.09, 0.16);
const muted = rgb(0.28, 0.34, 0.42);
const gold = rgb(0.88, 0.65, 0.19);
const pale = rgb(0.955, 0.966, 0.978);
const white = rgb(1, 1, 1);
const red = rgb(0.62, 0.10, 0.12);
const money = (amount: number) => `R ${Number(amount).toFixed(2)}`;
const dateLabel = new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium', timeZone: 'UTC' });
const date = (iso: string) => dateLabel.format(new Date(`${iso}T00:00:00Z`));

let logoBytesPromise: Promise<Uint8Array> | undefined;
function loadLogoBytes() {
  logoBytesPromise ??= Deno.readFile(new URL('./assets/odysseus.png', import.meta.url));
  return logoBytesPromise;
}

export async function renderInvoiceDocument(record: InvoiceDocument) {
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
  const kind = record.kind === 'invoice' ? 'Invoice' : 'Payment receipt';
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
    for (const paragraph of clean(value).split('\n')) {
      let line = '';
      for (let word of paragraph.split(/\s+/).filter(Boolean)) {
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

  function drawPageHeader() {
    page.drawRectangle({ x: 0, y: pageHeight - 8, width: pageWidth, height: 8, color: gold });
    page.drawRectangle({ x: left, y: pageHeight - 92, width, height: 60, color: navy });
    const logoSize = logo.scaleToFit(52, 52);
    page.drawImage(logo, { x: left + 7, y: pageHeight - 88, ...logoSize });
    text('PROJECT ODYSSEUS', left + 72, pageHeight - 68, 15, white, boldFont);
    text(kind, left, pageHeight - 128, 26, navy, boldFont);
    text(record.number, left, pageHeight - 149, 11, muted, boldFont);
    if (record.state !== 'original') alignRight(record.state.toUpperCase(), right, pageHeight - 123, 13, red, boldFont);
    y = pageHeight - 182;
  }

  function addPage() {
    page = document.addPage([pageWidth, pageHeight]);
    drawPageHeader();
  }

  function paragraph(lines: string[], x: number, start: number, size = 10) {
    let baseline = start;
    for (const line of lines) {
      text(line, x, baseline, size);
      baseline -= 14;
    }
    return baseline;
  }

  function tableHeader() {
    page.drawRectangle({ x: left, y: y - 10, width, height: 24, color: pale });
    text('DESCRIPTION', left + 8, y, 9, muted, boldFont);
    alignRight('QUANTITY', left + 299, y, 9, muted, boldFont);
    alignRight('UNIT PRICE', left + 404, y, 9, muted, boldFont);
    alignRight('AMOUNT', right - 8, y, 9, muted, boldFont);
    y -= 30;
  }

  drawPageHeader();
  text('ISSUED BY', left, y, 9, muted, boldFont);
  const issuer = [record.issuer.company_name, record.issuer.address, record.issuer.email, record.issuer.registration]
    .flatMap((part) => part ? wrap(part, width / 2 - 22) : []);
  const issuerEnd = paragraph(issuer, left, y - 18);
  const account = left + width / 2 + 10;
  text(record.kind === 'invoice' ? 'BILLED TO' : 'RECEIVED FROM', account, y, 9, muted, boldFont);
  y = paragraph(wrap(record.student, width / 2 - 12), account, y - 18);
  y = paragraph(record.kind === 'invoice'
    ? [`Issued ${date(record.date)}`, `Due ${date(record.due_on)}`, `Payment reference ${record.invoice_number}`]
    : [`Received ${date(record.date)}`, `Invoice ${record.invoice_number}`], account, y - 8);
  y = Math.min(issuerEnd, y) - 24;

  if (record.kind === 'invoice') {
    tableHeader();
    for (const line of record.lines) {
      const description = wrap(line.description, 215);
      const height = Math.max(24, description.length * 14 + 9);
      if (y - height < 70) { addPage(); tableHeader(); }
      paragraph(description, left + 8, y);
      const hourly = line.minutes && !line.flat_group_fee;
      alignRight(line.flat_group_fee ? '1 session' : hourly ? `${line.minutes} min` : String(line.quantity), left + 299, y);
      alignRight(money(line.unit_price) + (hourly ? ' / h' : ''), left + 404, y);
      alignRight(money(line.amount), right - 8, y);
      page.drawLine({ start: { x: left, y: y - height + 9 }, end: { x: right, y: y - height + 9 }, color: pale });
      y -= height;
    }
  }

  const bank = [
    `Bank: ${record.issuer.bank}`, `Account holder: ${record.issuer.account_holder}`,
    `Account number: ${record.issuer.account_number}`, `Branch code: ${record.issuer.branch_code}`,
    `Payment reference: ${record.invoice_number}`,
  ].flatMap((line) => wrap(line, width - 16));
  const showBank = record.kind === 'invoice' && record.state === 'original';
  if (y - (showBank ? 123 + bank.length * 14 : 90) < 55) addPage();
  y -= 20;
  if (record.kind === 'invoice') {
    text('Subtotal', right - 200, y);
    alignRight(money(record.subtotal), right - 8, y);
    y -= 19;
    text('Discount', right - 200, y);
    alignRight(money(record.discount), right - 8, y);
    y -= 26;
  }
  page.drawRectangle({ x: left, y: y - 12, width, height: 34, color: pale });
  text(record.kind === 'invoice' ? 'Invoice total (ZAR)' : 'Payment amount (ZAR)', left + 8, y, 12, navy, boldFont);
  alignRight(money(record.total), right - 8, y, 14, navy, boldFont);
  y -= 39;
  if (showBank) {
    text('EFT PAYMENT DETAILS', left, y, 9, muted, boldFont);
    paragraph(bank, left, y - 18);
  } else if (record.state !== 'original') {
    text(record.kind === 'invoice' ? 'This invoice has been voided.' : 'This payment has been reversed.', left, y, 10, red, boldFont);
  }

  const pages = document.getPages();
  for (const [index, current] of pages.entries()) {
    page = current;
    text(record.number, left, 30, 8, muted);
    alignRight(`${index + 1} / ${pages.length}`, right, 30, 8, muted);
  }
  document.setTitle(`${kind} ${record.number}`);
  document.setAuthor('Project Odysseus');
  return document.save();
}
