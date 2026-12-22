import { jsPDF } from 'jspdf';
import { MONTHLY_DEPT_KAIZEN_TARGET } from '../types';
import {
  buildCentralizedQuickSubmitUrl,
  fetchCloudPortalSettings,
  generateQrDataUrl,
  loadBothLogos,
  LoadedImage
} from './qrPdf';

// Shared bilingual guide content used in both PDF generation and the in-app User Guide view
export interface BilingualStep {
  number: string;
  enTitle: string;
  enBody: string;
  urTitle: string;
  urBody: string;
}

export const SUBMISSION_STEPS: BilingualStep[] = [
  {
    number: '1',
    enTitle: 'Open the Kaizen Form',
    enBody:
      'Scan the printed QR code on the factory floor with your mobile camera, OR log in to your Section Portal and click "Submit Kaizen" in the left sidebar.',
    urTitle: 'کائزن فارم کھولیں',
    urBody:
      'فیکٹری میں لگا کیو آر کوڈ اپنے موبائل کیمرے سے اسکین کریں، یا اپنے سیکشن پورٹل میں لاگ ان کر کے بائیں مینو سے "Submit Kaizen" پر کلک کریں۔'
  },
  {
    number: '2',
    enTitle: 'Select City, Factory & Section',
    enBody:
      'Choose your City (Karachi, Lahore, or Mirpur), Factory (Master Lifestyle or Master Molty Foam), and your exact Section / Department name.',
    urTitle: 'شہر، فیکٹری اور سیکشن منتخب کریں',
    urBody:
      'اپنا شہر (کراچی، لاہور یا میرپور)، فیکٹری (ماسٹر لائف اسٹائل یا ماسٹر مولٹی فوم) اور اپنے سیکشن کا صحیح نام منتخب کریں۔'
  },
  {
    number: '3',
    enTitle: 'Enter Name, Month & Type',
    enBody:
      'Type your Name (Initiator), pick the reporting Month, and select Type: "Idea" (new suggestion) or "Implemented" (already completed work).',
    urTitle: 'نام، مہینہ اور قسم درج کریں',
    urBody:
      'اپنا نام لکھیں، مہینہ منتخب کریں، اور قسم چُنیں: "Idea" (نئی تجویز) یا "Implemented" (جو بہتری مکمل ہو چکی ہو)۔'
  },
  {
    number: '4',
    enTitle: 'Write Problem & Solution',
    enBody:
      'Explain clearly what problem existed before and what improvement you made or propose. Short, simple sentences work best.',
    urTitle: 'مسئلہ اور حل لکھیں',
    urBody:
      'آسان الفاظ میں لکھیں کہ پہلے کیا مسئلہ تھا اور آپ نے کیا بہتری کی یا کیا تجویز دی ہے۔ جملے مختصر اور واضح رکھیں۔'
  },
  {
    number: '5',
    enTitle: 'Tick Benefits & Upload Photos',
    enBody:
      'Tick the impact boxes (Cost Saving, Productivity, Quality, Safety, Delivery). Attach clear Before and After photos using your camera or gallery.',
    urTitle: 'فوائد چُنیں اور تصاویر لگائیں',
    urBody:
      'فائدے کے خانوں پر نشان لگائیں (بچت، پیداوار، کوالٹی، سیفٹی، ڈلیوری)۔ پہلے (Before) اور بعد (After) کی صاف تصاویر اپ لوڈ کریں۔'
  },
  {
    number: '6',
    enTitle: 'Submit & Save Your Kaizen ID',
    enBody:
      'Tap "Submit Kaizen". When the confirmation message appears, note your auto-generated Kaizen ID (e.g., K-MF-UC-2612001) to track status.',
    urTitle: 'جمع کروائیں اور آئی ڈی محفوظ کریں',
    urBody:
      '"Submit Kaizen" بٹن دبائیں۔ کامیابی کا پیغام آنے پر اپنا کائزن آئی ڈی نمبر محفوظ کر لیں تاکہ بعد میں اسٹیٹس چیک کر سکیں۔'
  }
];

export const LOGIN_PASSWORD_STEPS: BilingualStep[] = [
  {
    number: '1',
    enTitle: 'First-Time Section Login',
    enBody:
      'Open the Portal Link, select "Section Portal", pick your City, Factory & Section, and enter the default starting password: 123.',
    urTitle: 'پہلی بار سیکشن لاگ ان',
    urBody:
      'پورٹل لنک کھولیں، "Section Portal" چُنیں، اپنا شہر، فیکٹری اور سیکشن منتخب کریں اور پہلی بار ابتدائی پاس ورڈ 123 درج کریں۔'
  },
  {
    number: '2',
    enTitle: 'Confirm It Is Your Department',
    enBody:
      'A bilingual popup will ask: "Is this your own department?" Click "Yes, My Department" only if correct — otherwise click Logout and choose the right section.',
    urTitle: 'اپنے ڈیپارٹمنٹ کی تصدیق کریں',
    urBody:
      'اسکرین پر پاپ اپ پوچھے گا: کیا یہ آپ کا اپنا ڈیپارٹمنٹ ہے؟ درست ہونے پر "جی ہاں" دبائیں، ورنہ Logout کر کے اپنا صحیح سیکشن کھولیں۔'
  },
  {
    number: '3',
    enTitle: 'Create Your Unique Password',
    enBody:
      'Enter Old Password (123), type your New Password (minimum 4 characters, cannot be 123), and Confirm New Password. Save it safely — 123 will stop working.',
    urTitle: 'نیا ذاتی پاس ورڈ بنائیں',
    urBody:
      'پرانا پاس ورڈ (123) لکھیں، پھر نیا پاس ورڈ (کم از کم 4 حروف، 123 کے علاوہ) دو بار لکھ کر محفوظ کریں۔ اس کے بعد 123 کام نہیں کرے گا۔'
  },
  {
    number: '4',
    enTitle: 'Forgot Password? Easy Recovery',
    enBody:
      'If your section forgets its saved password, contact the Opex Team / Super Admin. They can verify or reset your portal back to 123 anytime.',
    urTitle: 'پاس ورڈ بھول جانے کی صورت میں',
    urBody:
      'اگر پاس ورڈ بھول جائیں تو اوپیکس (Opex) ٹیم یا سپر ایڈمن سے رابطہ کریں۔ وہ آپ کا پاس ورڈ دیکھ یا دوبارہ 123 پر ری سیٹ کر سکتے ہیں۔'
  }
];

export const PORTAL_NAVIGATION_ITEMS: BilingualStep[] = [
  {
    number: 'A',
    enTitle: 'Dashboard',
    enBody: `View monthly Kaizen count, participation % vs. target of ${MONTHLY_DEPT_KAIZEN_TARGET}/month, reward totals, and Top 3 winners.`,
    urTitle: 'ڈیش بورڈ (Dashboard)',
    urBody: `ماہانہ کائزن کی تعداد، ${MONTHLY_DEPT_KAIZEN_TARGET} کائزن ہدف کے مطابق شرکت (%)، کل انعامات اور ٹاپ 3 ونرز دیکھیں۔`
  },
  {
    number: 'B',
    enTitle: 'Records Management',
    enBody: 'Track every Kaizen status (Pending, Accepted, Rejected), read Committee feedback, and download 1-Page PDF reports.',
    urTitle: 'ریکارڈز (Records)',
    urBody: 'ہر کائزن کا اسٹیٹس (زیرِ غور / منظور / مسترد)، کمیٹی کا فیڈبیک دیکھیں اور 1 صفحے کی PDF ڈاؤن لوڈ کریں۔'
  },
  {
    number: 'C',
    enTitle: 'Show / Hide Sidebar Menu',
    enBody: 'Click "Hide Menu" / "Show Menu" on the top bar (or the menu icon on mobile) anytime to widen your workspace.',
    urTitle: 'سائیڈ بار مینو کھولیں / بند کریں',
    urBody: 'اسکرین پر زیادہ جگہ کے لیے اوپر موجود "Hide/Show Menu" بٹن (یا موبائل پر مینو آئیکن) دبائیں۔'
  },
  {
    number: 'D',
    enTitle: 'Change Password Anytime',
    enBody: 'Department users can update their password again anytime from the "Change Password" button at the bottom of the sidebar.',
    urTitle: 'پاس ورڈ تبدیل کریں',
    urBody: 'ڈیپارٹمنٹ یوزرز سائیڈ بار کے نیچے "Change Password" بٹن سے جب چاہیں اپنا پاس ورڈ بدل سکتے ہیں۔'
  }
];

const URDU_PDF_FONT =
  '"Noto Naskh Arabic", "Tahoma", "Segoe UI", "Arial", sans-serif';

async function ensureGuideFontsLoaded(): Promise<void> {
  try {
    if (document.fonts) {
      const sample = 'ماسٹر کائزن پورٹل استعمال کرنے کا آسان طریقہ بہتری کی جانب قدم';
      await Promise.all([
        document.fonts.load('600 32px "Noto Naskh Arabic"', sample),
        document.fonts.load('700 40px "Noto Naskh Arabic"', sample),
        document.fonts.load('700 36px "Noto Nastaliq Urdu"', sample)
      ]);
      await document.fonts.ready;
    }
  } catch {
    // Continue with available system Arabic/Urdu font
  }
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

interface UrduBlockOptions {
  widthMm: number;
  fontSizePx: number;
  fontWeight?: '600' | '700';
  color?: string;
  bgColor?: string;
  align?: 'right' | 'center';
  lineHeightMultiplier?: number;
  paddingX?: number;
  paddingY?: number;
  maxHeightMm?: number;
}

/**
 * Renders crisp, properly shaped RTL Urdu text via high-DPI HTML5 canvas
 * so jsPDF embeds sharp, unclipped Urdu sentences without needing custom TTF fonts.
 */
function renderUrduCanvas(
  text: string,
  opts: UrduBlockOptions
): { dataUrl: string; widthMm: number; heightMm: number } {
  const pxPerMm = 10; // ~254 DPI — sharp for both screen and A4 print
  const canvasW = Math.max(120, Math.round(opts.widthMm * pxPerMm));
  const padX = opts.paddingX ?? 10;
  const padY = opts.paddingY ?? 8;
  const weight = opts.fontWeight ?? '600';
  const align = opts.align ?? 'right';
  const lineStep = Math.round(opts.fontSizePx * (opts.lineHeightMultiplier ?? 1.55));

  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = canvasW;
  measureCanvas.height = 100;
  const mCtx = measureCanvas.getContext('2d')!;
  mCtx.font = `${weight} ${opts.fontSizePx}px ${URDU_PDF_FONT}`;
  mCtx.direction = 'rtl';

  const paragraphs = text.split('\n');
  const allLines: string[] = [];
  for (const para of paragraphs) {
    if (!para.trim()) continue;
    allLines.push(...wrapCanvasText(mCtx, para, canvasW - padX * 2));
  }

  const rawHeightPx = Math.max(
    opts.fontSizePx + padY * 2 + 8,
    allLines.length * lineStep + padY * 2 + 4
  );

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = rawHeightPx;
  const ctx = canvas.getContext('2d')!;

  if (opts.bgColor && opts.bgColor !== 'transparent') {
    ctx.fillStyle = opts.bgColor;
    ctx.fillRect(0, 0, canvasW, rawHeightPx);
  }

  ctx.direction = 'rtl';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${opts.fontSizePx}px ${URDU_PDF_FONT}`;
  ctx.fillStyle = opts.color ?? '#0f172a';

  const xPos = align === 'center' ? canvasW / 2 : canvasW - padX;
  allLines.forEach((line, idx) => {
    const yPos = padY + lineStep * idx + lineStep / 2;
    ctx.fillText(line, xPos, yPos, canvasW - padX * 2);
  });

  let heightMm = rawHeightPx / pxPerMm;
  let widthMm = opts.widthMm;
  if (opts.maxHeightMm && heightMm > opts.maxHeightMm) {
    const ratio = opts.maxHeightMm / heightMm;
    heightMm = opts.maxHeightMm;
    widthMm = opts.widthMm * ratio;
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    widthMm,
    heightMm
  };
}

function drawPageChrome(
  pdf: jsPDF,
  pageNum: number,
  totalPages: number,
  sectionTag: string,
  logos: { furnishings: LoadedImage | null; molty: LoadedImage | null }
) {
  const pageW = pdf.internal.pageSize.getWidth(); // 210mm
  const pageH = pdf.internal.pageSize.getHeight(); // 297mm

  // Outer frame
  pdf.setDrawColor(203, 213, 225);
  pdf.setLineWidth(0.45);
  pdf.rect(9, 9, pageW - 18, pageH - 18);

  // Header band
  pdf.setFillColor(15, 23, 42);
  pdf.rect(9, 9, pageW - 18, 20, 'F');
  pdf.setFillColor(29, 78, 216);
  pdf.rect(9, 29, pageW - 18, 1.4, 'F');

  // Logo badge left
  pdf.setFillColor(248, 250, 252);
  pdf.rect(12, 11.5, 42, 15, 'F');
  if (logos.furnishings) {
    const fH = 9.5;
    const fW = Math.min(18, fH * (logos.furnishings.width / logos.furnishings.height));
    pdf.addImage(logos.furnishings.dataUrl, 'JPEG', 14, 14.2, fW, fH);
  }
  if (logos.molty) {
    const mH = 10.5;
    const mW = Math.min(16, mH * (logos.molty.width / logos.molty.height));
    pdf.addImage(logos.molty.dataUrl, 'PNG', 35, 13.7, mW, mH);
  }

  // Title center-left
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.text('MASTER KAIZEN PORTAL  ·  USER GUIDE BOOK', 58, 17.5);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.8);
  pdf.setTextColor(148, 163, 184);
  pdf.text('English & Easy Urdu  ·  Karachi · Lahore · Mirpur', 58, 23.2);

  // Section badge right
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(147, 197, 253);
  pdf.text(sectionTag.toUpperCase(), pageW - 13, 17.5, { align: 'right' });
  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(203, 213, 225);
  pdf.text(`Page ${pageNum} of ${totalPages}`, pageW - 13, 23.2, { align: 'right' });

  // Footer band with light trademark
  pdf.setDrawColor(226, 232, 240);
  pdf.setLineWidth(0.35);
  pdf.line(12, pageH - 17, pageW - 12, pageH - 17);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.2);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    'Master Group of Industries  ·  Master Lifestyle Pvt. Ltd. & Master Molty Foam',
    13,
    pageH - 12.2
  );

  // Light-transparency trademark matching app convention
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.2);
  pdf.setTextColor(156, 163, 175);
  pdf.text('TM Developed by Lean & Transformation Department-Master lifestyle Karachi.', pageW - 13, pageH - 12.2, { align: 'right' });
}

function drawBilingualStepCard(
  pdf: jsPDF,
  step: BilingualStep,
  x: number,
  y: number,
  w: number,
  h: number,
  accentRgb: [number, number, number] = [29, 78, 216]
) {
  // Card box
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(203, 213, 225);
  pdf.setLineWidth(0.35);
  pdf.roundedRect(x, y, w, h, 2, 2, 'FD');

  // Left accent bar
  pdf.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  pdf.rect(x, y, 2.2, h, 'F');

  // Step number circle
  pdf.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  pdf.circle(x + 8.5, y + 8.5, 4.2, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.text(step.number, x + 8.5, y + 9.5, { align: 'center' });

  // Vertical divider between EN (left) and UR (right)
  const midX = x + w * 0.52;
  pdf.setDrawColor(226, 232, 240);
  pdf.setLineWidth(0.3);
  pdf.line(midX, y + 3.5, midX, y + h - 3.5);

  // English Side (Left)
  const enX = x + 15;
  const enW = midX - enX - 3.5;
  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.text(step.enTitle, enX, y + 7.5);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.1);
  pdf.setTextColor(51, 65, 85);
  const enLines = pdf.splitTextToSize(step.enBody, enW);
  pdf.text(enLines, enX, y + 13.0, { lineHeightFactor: 1.38 });

  // Urdu Side (Right, RTL via crisp canvas)
  const urW = x + w - midX - 5;
  const urTitleImg = renderUrduCanvas(step.urTitle, {
    widthMm: urW,
    fontSizePx: 29,
    fontWeight: '700',
    color: '#0f172a',
    bgColor: '#f8fafc',
    align: 'right',
    paddingX: 4,
    paddingY: 2,
    lineHeightMultiplier: 1.35,
    maxHeightMm: 7.5
  });
  pdf.addImage(
    urTitleImg.dataUrl,
    'PNG',
    x + w - 2.8 - urTitleImg.widthMm,
    y + 2.5,
    urTitleImg.widthMm,
    urTitleImg.heightMm
  );

  const urBodyImg = renderUrduCanvas(step.urBody, {
    widthMm: urW,
    fontSizePx: 24,
    fontWeight: '600',
    color: '#334155',
    bgColor: '#f8fafc',
    align: 'right',
    paddingX: 4,
    paddingY: 2,
    lineHeightMultiplier: 1.5,
    maxHeightMm: Math.max(8, h - 12.2)
  });
  pdf.addImage(
    urBodyImg.dataUrl,
    'PNG',
    x + w - 2.8 - urBodyImg.widthMm,
    y + 10.2,
    urBodyImg.widthMm,
    urBodyImg.heightMm
  );
}

export async function downloadBilingualUserGuidePdf(): Promise<void> {
  await ensureGuideFontsLoaded();
  const [logos, settings] = await Promise.all([
    loadBothLogos(),
    fetchCloudPortalSettings()
  ]);

  const qrUrl = buildCentralizedQuickSubmitUrl(settings.permanentBaseUrl);
  const qrDataUrl = await generateQrDataUrl(qrUrl, 480);

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth(); // 210mm
  const margin = 13;
  const contentW = pageW - margin * 2; // 184mm
  const totalPages = 4;

  // =========================================================================
  // PAGE 1: WELCOME, WHAT IS KAIZEN, TARGET & 2 WAYS TO ACCESS
  // =========================================================================
  drawPageChrome(pdf, 1, totalPages, 'Overview', logos);

  // Hero Banner
  pdf.setFillColor(239, 246, 255);
  pdf.setDrawColor(191, 219, 254);
  pdf.setLineWidth(0.5);
  pdf.roundedRect(margin, 36, contentW, 46, 2.5, 2.5, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(29, 78, 216);
  pdf.text('SIMPLE BILINGUAL GUIDE BOOK  ·  ENGLISH & URDU', pageW / 2, 43.5, { align: 'center' });

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(19);
  pdf.setTextColor(15, 23, 42);
  pdf.text('HOW TO USE MASTER KAIZEN PORTAL', pageW / 2, 53.5, { align: 'center' });

  const heroUrdu = renderUrduCanvas('ماسٹر کائزن پورٹل استعمال کرنے کا آسان طریقہ', {
    widthMm: contentW - 14,
    fontSizePx: 46,
    fontWeight: '700',
    color: '#1e3a8a',
    bgColor: '#eff6ff',
    align: 'center',
    paddingY: 4,
    lineHeightMultiplier: 1.45,
    maxHeightMm: 14
  });
  pdf.addImage(
    heroUrdu.dataUrl,
    'PNG',
    (pageW - heroUrdu.widthMm) / 2,
    57.5,
    heroUrdu.widthMm,
    heroUrdu.heightMm
  );

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.2);
  pdf.setTextColor(71, 85, 105);
  pdf.text(
    'Karachi · Lahore · Mirpur   |   Master Lifestyle Pvt. Ltd. & Master Molty Foam',
    pageW / 2,
    76.5,
    { align: 'center' }
  );

  // What is Kaizen Box
  let curY = 89;
  pdf.setFillColor(255, 255, 255);
  pdf.setDrawColor(203, 213, 225);
  pdf.roundedRect(margin, curY, contentW, 33, 2, 2, 'FD');
  pdf.setFillColor(5, 150, 105);
  pdf.rect(margin, curY, contentW, 7.5, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.8);
  pdf.text('WHAT IS KAIZEN?', margin + 4, curY + 5.1);

  const kaizenUrHdr = renderUrduCanvas('کائزن کیا ہے؟', {
    widthMm: 50,
    fontSizePx: 27,
    fontWeight: '700',
    color: '#ffffff',
    bgColor: '#059669',
    align: 'right',
    paddingX: 4,
    paddingY: 0,
    maxHeightMm: 6.2
  });
  pdf.addImage(kaizenUrHdr.dataUrl, 'PNG', margin + contentW - 3 - kaizenUrHdr.widthMm, curY + 0.6, kaizenUrHdr.widthMm, kaizenUrHdr.heightMm);

  const midP1 = margin + contentW * 0.5;
  pdf.setDrawColor(226, 232, 240);
  pdf.line(midP1, curY + 10, midP1, curY + 30.5);

  pdf.setTextColor(30, 41, 59);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.8);
  const whatEn = pdf.splitTextToSize(
    'Kaizen means small, continuous improvement that makes work easier, safer, faster, better quality, or lower cost. Every employee can share an Idea or a completed Improvement anytime.',
    contentW * 0.5 - 8
  );
  pdf.text(whatEn, margin + 4, curY + 14.5, { lineHeightFactor: 1.42 });

  const whatUr = renderUrduCanvas(
    'کائزن کا مطلب چھوٹی مگر مسلسل بہتری ہے جس سے کام آسان، محفوظ، تیز، معیاری یا کم خرچ ہو جائے۔ ہر ملازم اپنا نیا آئیڈیا یا مکمل شدہ بہتری کسی بھی وقت جمع کروا سکتا ہے۔',
    {
      widthMm: contentW * 0.5 - 7,
      fontSizePx: 25,
      fontWeight: '600',
      color: '#1e293b',
      bgColor: '#ffffff',
      align: 'right',
      paddingX: 4,
      paddingY: 2,
      lineHeightMultiplier: 1.5,
      maxHeightMm: 21
    }
  );
  pdf.addImage(whatUr.dataUrl, 'PNG', margin + contentW - 3 - whatUr.widthMm, curY + 9.8, whatUr.widthMm, whatUr.heightMm);

  // Two Ways to Use the Portal
  curY = 129;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text('TWO EASY WAYS TO ACCESS THE PORTAL', margin, curY);
  const twoWaysUr = renderUrduCanvas('پورٹل استعمال کرنے کے دو آسان طریقے', {
    widthMm: 86,
    fontSizePx: 28,
    fontWeight: '700',
    color: '#1d4ed8',
    bgColor: '#ffffff',
    align: 'right',
    paddingX: 2,
    paddingY: 0,
    maxHeightMm: 7
  });
  pdf.addImage(twoWaysUr.dataUrl, 'PNG', margin + contentW - twoWaysUr.widthMm, curY - 5, twoWaysUr.widthMm, twoWaysUr.heightMm);

  curY += 5;
  const colGap = 5;
  const cardW = (contentW - colGap) / 2;
  const cardH = 67;

  // Way 1: Scan QR Code
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(29, 78, 216);
  pdf.setLineWidth(0.5);
  pdf.roundedRect(margin, curY, cardW, cardH, 2.5, 2.5, 'FD');
  pdf.setFillColor(29, 78, 216);
  pdf.rect(margin, curY, cardW, 8, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.text('WAY 1: SCAN QR CODE (NO LOGIN)', margin + 3.5, curY + 5.4);

  // Embedded scannable QR
  pdf.setFillColor(255, 255, 255);
  pdf.setDrawColor(203, 213, 225);
  pdf.rect(margin + 4, curY + 11.5, 28, 28, 'FD');
  pdf.addImage(qrDataUrl, 'PNG', margin + 5, curY + 12.5, 26, 26);

  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.2);
  pdf.text('Fastest for Shopfloor Staff', margin + 35, curY + 15.5);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.8);
  pdf.setTextColor(51, 65, 85);
  const w1En = pdf.splitTextToSize(
    'Open your phone camera and scan the factory QR poster (or this QR code). The submission form opens right away — no password needed!',
    cardW - 38
  );
  pdf.text(w1En, margin + 35, curY + 20.5, { lineHeightFactor: 1.38 });

  const w1Ur = renderUrduCanvas(
    'فیکٹری میں لگا کیو آر کوڈ (یا اوپر دیا گیا کوڈ) موبائل کیمرے سے اسکین کریں۔ فارم فوراً کھل جائے گا — کسی پاس ورڈ کی ضرورت نہیں!',
    {
      widthMm: cardW - 8,
      fontSizePx: 23,
      fontWeight: '600',
      color: '#1e3a8a',
      bgColor: '#f8fafc',
      align: 'right',
      paddingX: 4,
      paddingY: 2,
      lineHeightMultiplier: 1.5,
      maxHeightMm: 21
    }
  );
  pdf.addImage(w1Ur.dataUrl, 'PNG', margin + cardW - 4 - w1Ur.widthMm, curY + 42.5, w1Ur.widthMm, w1Ur.heightMm);

  // Way 2: Portal Link Login
  const x2 = margin + cardW + colGap;
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(15, 23, 42);
  pdf.setLineWidth(0.5);
  pdf.roundedRect(x2, curY, cardW, cardH, 2.5, 2.5, 'FD');
  pdf.setFillColor(15, 23, 42);
  pdf.rect(x2, curY, cardW, 8, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.text('WAY 2: PORTAL LOGIN (TRACK PROGRESS)', x2 + 3.5, curY + 5.4);

  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.2);
  pdf.text('Best for Supervisors & Departments', x2 + 4, curY + 15.5);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.8);
  pdf.setTextColor(51, 65, 85);
  const w2En = pdf.splitTextToSize(
    'Open the portal link on mobile or PC. Select your City, Factory & Section, then sign in. You can submit Kaizens, check approval status, view participation %, and download 1-page PDFs.',
    cardW - 8
  );
  pdf.text(w2En, x2 + 4, curY + 20.5, { lineHeightFactor: 1.4 });

  const w2Ur = renderUrduCanvas(
    'موبائل یا کمپیوٹر پر پورٹل لنک کھولیں، اپنا شہر، فیکٹری اور سیکشن چُن کر لاگ ان کریں۔ یہاں سے کائزن جمع کروائیں، منظوری چیک کریں، ماہانہ شرکت (%) اور انعام دیکھیں۔',
    {
      widthMm: cardW - 8,
      fontSizePx: 23,
      fontWeight: '600',
      color: '#0f172a',
      bgColor: '#f8fafc',
      align: 'right',
      paddingX: 4,
      paddingY: 2,
      lineHeightMultiplier: 1.5,
      maxHeightMm: 22
    }
  );
  pdf.addImage(w2Ur.dataUrl, 'PNG', x2 + cardW - 4 - w2Ur.widthMm, curY + 41.5, w2Ur.widthMm, w2Ur.heightMm);

  // Quick Monthly Target & Guide Contents Strip
  curY = 208;
  pdf.setFillColor(236, 253, 245);
  pdf.setDrawColor(167, 243, 208);
  pdf.roundedRect(margin, curY, contentW, 27, 2, 2, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(6, 95, 70);
  pdf.text(
    `MONTHLY DEPARTMENT TARGET: ${MONTHLY_DEPT_KAIZEN_TARGET} KAIZENS PER MONTH  (100%)`,
    pageW / 2,
    curY + 7.2,
    { align: 'center' }
  );

  const targetExamples = [0, 1, 2, 3, 4].map((n) => ({
    label: `${n} / ${MONTHLY_DEPT_KAIZEN_TARGET}`,
    pct: `${Math.round((n / MONTHLY_DEPT_KAIZEN_TARGET) * 100)}%`
  }));
  const pillW = (contentW - 24) / 5;
  targetExamples.forEach((ex, idx) => {
    const px = margin + 4 + idx * (pillW + 4);
    const isTarget = idx === MONTHLY_DEPT_KAIZEN_TARGET;
    pdf.setFillColor(isTarget ? 5 : 255, isTarget ? 150 : 255, isTarget ? 105 : 255);
    pdf.setDrawColor(110, 231, 183);
    pdf.roundedRect(px, curY + 10.5, pillW, 7.5, 1.2, 1.2, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.6);
    pdf.setTextColor(isTarget ? 255 : 6, isTarget ? 255 : 78, isTarget ? 255 : 59);
    pdf.text(`${ex.label} = ${ex.pct}`, px + pillW / 2, curY + 15.3, { align: 'center' });
  });

  const targetUr = renderUrduCanvas(
    `ہر ڈیپارٹمنٹ کا ماہانہ ہدف ${MONTHLY_DEPT_KAIZEN_TARGET} کائزن ہے۔ 1 جمع = 50%، 2 جمع = 100% اور 3 جمع = 150% شرکت۔`,
    {
      widthMm: contentW - 10,
      fontSizePx: 23,
      fontWeight: '700',
      color: '#065f46',
      bgColor: '#ecfdf5',
      align: 'center',
      paddingY: 1,
      maxHeightMm: 6.5
    }
  );
  pdf.addImage(targetUr.dataUrl, 'PNG', (pageW - targetUr.widthMm) / 2, curY + 19.3, targetUr.widthMm, targetUr.heightMm);

  // Table of Contents strip
  curY = 242;
  pdf.setFillColor(241, 245, 249);
  pdf.setDrawColor(203, 213, 225);
  pdf.roundedRect(margin, curY, contentW, 29, 2, 2, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.2);
  pdf.setTextColor(15, 23, 42);
  pdf.text('INSIDE THIS GUIDE BOOK:', margin + 4, curY + 6.5);

  const tocItems = [
    ['Page 1', 'Overview & 2 Ways to Open Portal'],
    ['Page 2', '6 Easy Steps to Submit a Kaizen'],
    ['Page 3', 'Department Login & Password Change'],
    ['Page 4', 'Participation Formula & Cash Rewards']
  ];
  tocItems.forEach(([pg, desc], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const tx = margin + 4 + col * (contentW / 2 - 2);
    const ty = curY + 13.5 + row * 8;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(29, 78, 216);
    pdf.text(pg, tx, ty);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(51, 65, 85);
    pdf.text(`—  ${desc}`, tx + 13, ty);
  });

  // =========================================================================
  // PAGE 2: 6 EASY STEPS TO SUBMIT A KAIZEN
  // =========================================================================
  pdf.addPage();
  drawPageChrome(pdf, 2, totalPages, 'How to Submit', logos);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text('6 EASY STEPS TO SUBMIT A KAIZEN', margin, 40.5);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(100, 116, 139);
  pdf.text('Works for both Shopfloor QR Code and Department Portal', margin, 45.2);

  const p2Ur = renderUrduCanvas('کائزن جمع کروانے کے 6 آسان مراحل', {
    widthMm: 88,
    fontSizePx: 33,
    fontWeight: '700',
    color: '#1d4ed8',
    bgColor: '#ffffff',
    align: 'right',
    paddingX: 2,
    paddingY: 0,
    maxHeightMm: 8.5
  });
  pdf.addImage(p2Ur.dataUrl, 'PNG', margin + contentW - p2Ur.widthMm, 35.2, p2Ur.widthMm, p2Ur.heightMm);

  let stepY = 50.5;
  const stepH = 31.5;
  const stepGap = 3.8;
  SUBMISSION_STEPS.forEach((step, idx) => {
    const accent: [number, number, number] =
      idx === 5 ? [5, 150, 105] : idx % 2 === 0 ? [29, 78, 216] : [2, 132, 199];
    drawBilingualStepCard(pdf, step, margin, stepY, contentW, stepH, accent);
    stepY += stepH + stepGap;
  });

  // Photo tip box
  const tipY = stepY + 1;
  pdf.setFillColor(254, 243, 199);
  pdf.setDrawColor(252, 211, 77);
  pdf.roundedRect(margin, tipY, contentW, 13, 2, 2, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.8);
  pdf.setTextColor(146, 64, 14);
  pdf.text('PHOTO TIP:', margin + 4, tipY + 5.4);
  pdf.setFont('helvetica', 'normal');
  pdf.text(
    'Take bright, clear Before & After photos. Good pictures help the Committee approve faster and give higher scores!',
    margin + 22,
    tipY + 5.4
  );
  const tipUr = renderUrduCanvas(
    'مشورہ: پہلے اور بعد کی صاف اور روشن تصویر لگائیں تاکہ کمیٹی آپ کا کائزن جلدی منظور کرے اور اچھے نمبر دے۔',
    {
      widthMm: contentW - 8,
      fontSizePx: 21,
      fontWeight: '700',
      color: '#92400e',
      bgColor: '#fef3c7',
      align: 'right',
      paddingX: 2,
      paddingY: 0,
      maxHeightMm: 5.5
    }
  );
  pdf.addImage(tipUr.dataUrl, 'PNG', margin + contentW - 4 - tipUr.widthMm, tipY + 6.9, tipUr.widthMm, tipUr.heightMm);

  // =========================================================================
  // PAGE 3: DEPARTMENT LOGIN, PASSWORD CHANGE & PORTAL NAVIGATION
  // =========================================================================
  pdf.addPage();
  drawPageChrome(pdf, 3, totalPages, 'Login & Password', logos);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(15, 23, 42);
  pdf.text('DEPARTMENT LOGIN & PASSWORD CHANGE', margin, 40.5);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(100, 116, 139);
  pdf.text('Default first-time password is 123 — change it to keep your section private', margin, 45.2);

  const p3Ur = renderUrduCanvas('لاگ ان اور پاس ورڈ تبدیل کرنے کا طریقہ', {
    widthMm: 88,
    fontSizePx: 31,
    fontWeight: '700',
    color: '#1d4ed8',
    bgColor: '#ffffff',
    align: 'right',
    paddingX: 2,
    paddingY: 0,
    maxHeightMm: 8
  });
  pdf.addImage(p3Ur.dataUrl, 'PNG', margin + contentW - p3Ur.widthMm, 35.2, p3Ur.widthMm, p3Ur.heightMm);

  let lpY = 50.5;
  const lpH = 30;
  LOGIN_PASSWORD_STEPS.forEach((step, idx) => {
    const accent: [number, number, number] = idx === 1 ? [217, 119, 6] : [15, 23, 42];
    drawBilingualStepCard(pdf, step, margin, lpY, contentW, lpH, accent);
    lpY += lpH + 3.6;
  });

  // Important security note
  pdf.setFillColor(254, 242, 242);
  pdf.setDrawColor(254, 202, 202);
  pdf.roundedRect(margin, lpY + 1, contentW, 13, 1.8, 1.8, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.6);
  pdf.setTextColor(153, 27, 27);
  pdf.text(
    'IMPORTANT: Never change another department\'s password. Always verify your City, Factory & Section before saving.',
    margin + 4,
    lpY + 6.0
  );
  const secUr = renderUrduCanvas(
    'اہم ہدایت: کسی دوسرے ڈیپارٹمنٹ کا پاس ورڈ ہرگز تبدیل نہ کریں۔ پاس ورڈ بدلنے سے پہلے اپنا نام اور سیکشن ضرور چیک کریں۔',
    {
      widthMm: contentW - 8,
      fontSizePx: 20.5,
      fontWeight: '700',
      color: '#991b1b',
      bgColor: '#fef2f2',
      align: 'right',
      paddingX: 2,
      paddingY: 0,
      maxHeightMm: 5.5
    }
  );
  pdf.addImage(secUr.dataUrl, 'PNG', margin + contentW - 4 - secUr.widthMm, lpY + 7.6, secUr.widthMm, secUr.heightMm);

  // Using the Portal Sidebar
  let navY = lpY + 21;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text('USING YOUR PORTAL & SIDEBAR MENU', margin, navY);
  const navUr = renderUrduCanvas('پورٹل اور سائیڈ بار مینو کا استعمال', {
    widthMm: 82,
    fontSizePx: 27,
    fontWeight: '700',
    color: '#059669',
    bgColor: '#ffffff',
    align: 'right',
    paddingX: 2,
    paddingY: 0,
    maxHeightMm: 7
  });
  pdf.addImage(navUr.dataUrl, 'PNG', margin + contentW - navUr.widthMm, navY - 4.6, navUr.widthMm, navUr.heightMm);

  navY += 4.5;
  const navBoxW = (contentW - 4) / 2;
  const navBoxH = 29;
  PORTAL_NAVIGATION_ITEMS.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const bx = margin + col * (navBoxW + 4);
    const by = navY + row * (navBoxH + 3.5);
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(203, 213, 225);
    pdf.roundedRect(bx, by, navBoxW, navBoxH, 2, 2, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.4);
    pdf.setTextColor(29, 78, 216);
    pdf.text(`${item.number}. ${item.enTitle}`, bx + 3.5, by + 6);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.4);
    pdf.setTextColor(51, 65, 85);
    const lines = pdf.splitTextToSize(item.enBody, navBoxW - 7);
    pdf.text(lines, bx + 3.5, by + 10.6, { lineHeightFactor: 1.32 });

    const uImg = renderUrduCanvas(item.urBody, {
      widthMm: navBoxW - 6,
      fontSizePx: 20,
      fontWeight: '600',
      color: '#0f172a',
      bgColor: '#f8fafc',
      align: 'right',
      paddingX: 2,
      paddingY: 1,
      lineHeightMultiplier: 1.4,
      maxHeightMm: 10.5
    });
    pdf.addImage(uImg.dataUrl, 'PNG', bx + navBoxW - 3 - uImg.widthMm, by + navBoxH - uImg.heightMm - 1.5, uImg.widthMm, uImg.heightMm);
  });

  // =========================================================================
  // PAGE 4: PARTICIPATION FORMULA, CASH REWARDS & EVALUATION CRITERIA
  // =========================================================================
  pdf.addPage();
  drawPageChrome(pdf, 4, totalPages, 'Targets & Rewards', logos);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(15, 23, 42);
  pdf.text('PARTICIPATION FORMULA & CASH REWARDS', margin, 40.5);
  const p4Ur = renderUrduCanvas('شرکت کا حساب اور نقد انعامات', {
    widthMm: 78,
    fontSizePx: 31,
    fontWeight: '700',
    color: '#059669',
    bgColor: '#ffffff',
    align: 'right',
    paddingX: 2,
    paddingY: 0,
    maxHeightMm: 8
  });
  pdf.addImage(p4Ur.dataUrl, 'PNG', margin + contentW - p4Ur.widthMm, 35.2, p4Ur.widthMm, p4Ur.heightMm);

  // Formula Card
  let y4 = 48;
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(203, 213, 225);
  pdf.roundedRect(margin, y4, contentW, 56, 2, 2, 'FD');

  pdf.setFillColor(15, 23, 42);
  pdf.rect(margin, y4, contentW, 8, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.text(`HOW PARTICIPATION % IS CALCULATED (MONTHLY TARGET = ${MONTHLY_DEPT_KAIZEN_TARGET} / DEPT)`, margin + 4, y4 + 5.4);

  const halfW = (contentW - 10) / 2;
  // Left sub-box: Department formula
  pdf.setFillColor(255, 255, 255);
  pdf.setDrawColor(191, 219, 254);
  pdf.roundedRect(margin + 3.5, y4 + 11, halfW, 41, 1.8, 1.8, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(29, 78, 216);
  pdf.text('1. Department Participation %', margin + 6.5, y4 + 16.5);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(15, 23, 42);
  pdf.text(`(Submitted ÷ ${MONTHLY_DEPT_KAIZEN_TARGET}) × 100`, margin + 6.5, y4 + 22);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.3);
  pdf.setTextColor(51, 65, 85);
  pdf.text(`Example: 1 Kaizen = 1/${MONTHLY_DEPT_KAIZEN_TARGET} = 50%  |  2 = 100%`, margin + 6.5, y4 + 27);
  pdf.text(`More than ${MONTHLY_DEPT_KAIZEN_TARGET}? e.g. 3/${MONTHLY_DEPT_KAIZEN_TARGET} = 150%, 4/${MONTHLY_DEPT_KAIZEN_TARGET} = 200%`, margin + 6.5, y4 + 31.5);

  const deptFormUr = renderUrduCanvas(
    `ڈیپارٹمنٹ کی شرکت = (جمع شدہ کائزن ÷ ${MONTHLY_DEPT_KAIZEN_TARGET}) × 100\nمثال: 1 = 50%  |  2 = 100%  |  3 = 150%`,
    {
      widthMm: halfW - 6,
      fontSizePx: 21,
      fontWeight: '600',
      color: '#1e3a8a',
      bgColor: '#ffffff',
      align: 'right',
      paddingX: 2,
      paddingY: 1,
      lineHeightMultiplier: 1.48,
      maxHeightMm: 16
    }
  );
  pdf.addImage(deptFormUr.dataUrl, 'PNG', margin + 3.5 + halfW - 3 - deptFormUr.widthMm, y4 + 34.8, deptFormUr.widthMm, deptFormUr.heightMm);

  // Right sub-box: Factory Average formula
  const rx = margin + halfW + 6.5;
  pdf.setFillColor(255, 255, 255);
  pdf.setDrawColor(167, 243, 208);
  pdf.roundedRect(rx, y4 + 11, halfW, 41, 1.8, 1.8, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(5, 150, 105);
  pdf.text('2. Factory Overall Participation %', rx + 3, y4 + 16.5);
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(7.3);
  pdf.setTextColor(15, 23, 42);
  pdf.text(`Total Submitted ÷ (${MONTHLY_DEPT_KAIZEN_TARGET} × Depts)`, rx + 3, y4 + 22);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.2);
  pdf.setTextColor(51, 65, 85);
  const facExLines = pdf.splitTextToSize(
    `Example (5 sections × ${MONTHLY_DEPT_KAIZEN_TARGET} = 10 target): 5 Kaizens received (incl. Pending) = 5 ÷ 10 = 50%.`,
    halfW - 6
  );
  pdf.text(facExLines, rx + 3, y4 + 26.8, { lineHeightFactor: 1.32 });

  const facFormUr = renderUrduCanvas(
    `فیکٹری شرکت = کل جمع شدہ کائزن ÷ (${MONTHLY_DEPT_KAIZEN_TARGET} × کل ڈیپارٹمنٹس)۔ (5 سیکشن کا ہدف 10، اگر 5 کائزن ملیں تو 50%)`,
    {
      widthMm: halfW - 6,
      fontSizePx: 20.5,
      fontWeight: '600',
      color: '#065f46',
      bgColor: '#ffffff',
      align: 'right',
      paddingX: 2,
      paddingY: 1,
      lineHeightMultiplier: 1.45,
      maxHeightMm: 16
    }
  );
  pdf.addImage(facFormUr.dataUrl, 'PNG', rx + halfW - 3 - facFormUr.widthMm, y4 + 35, facFormUr.widthMm, facFormUr.heightMm);

  // Cash Rewards Section
  y4 = 112;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text('MONTHLY CASH REWARD STRUCTURE (PKR)', margin, y4);
  const rewUr = renderUrduCanvas('ماہانہ نقد انعامات (روپے)', {
    widthMm: 62,
    fontSizePx: 26,
    fontWeight: '700',
    color: '#059669',
    bgColor: '#ffffff',
    align: 'right',
    paddingX: 2,
    paddingY: 0,
    maxHeightMm: 6.5
  });
  pdf.addImage(rewUr.dataUrl, 'PNG', margin + contentW - rewUr.widthMm, y4 - 4.4, rewUr.widthMm, rewUr.heightMm);

  y4 += 4;
  const rewardCards = [
    { title: 'Accepted Idea', amount: '50 PKR', sub: 'Base Reward', ur: 'منظور شدہ آئیڈیا', bg: [239, 246, 255], fg: [29, 78, 216] },
    { title: 'Implemented', amount: '200 PKR', sub: 'Base Reward', ur: 'مکمل شدہ کائزن', bg: [236, 253, 245], fg: [5, 150, 105] },
    { title: '1st Position', amount: '+1,300 PKR', sub: 'Total 1,500 PKR', ur: 'پہلی پوزیشن (بونس)', bg: [220, 252, 231], fg: [22, 101, 52] },
    { title: '2nd Position', amount: '+700 PKR', sub: 'Total 900 PKR', ur: 'دوسری پوزیشن (بونس)', bg: [224, 242, 254], fg: [3, 105, 161] },
    { title: '3rd Position', amount: '+500 PKR', sub: 'Total 700 PKR', ur: 'تیسری پوزیشن (بونس)', bg: [254, 243, 199], fg: [146, 64, 14] }
  ];
  const rcGap = 3;
  const rcW = (contentW - rcGap * 4) / 5;
  rewardCards.forEach((rc, i) => {
    const x = margin + i * (rcW + rcGap);
    pdf.setFillColor(rc.bg[0], rc.bg[1], rc.bg[2]);
    pdf.setDrawColor(203, 213, 225);
    pdf.roundedRect(x, y4, rcW, 33, 2, 2, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.6);
    pdf.setTextColor(51, 65, 85);
    pdf.text(rc.title, x + rcW / 2, y4 + 7, { align: 'center' });

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10.5);
    pdf.setTextColor(rc.fg[0], rc.fg[1], rc.fg[2]);
    pdf.text(rc.amount, x + rcW / 2, y4 + 14.8, { align: 'center' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(rc.sub, x + rcW / 2, y4 + 20.2, { align: 'center' });

    const rUr = renderUrduCanvas(rc.ur, {
      widthMm: rcW - 3,
      fontSizePx: 18,
      fontWeight: '700',
      color: '#0f172a',
      bgColor: `rgb(${rc.bg[0]},${rc.bg[1]},${rc.bg[2]})`,
      align: 'center',
      paddingX: 1,
      paddingY: 1,
      maxHeightMm: 8.5
    });
    pdf.addImage(rUr.dataUrl, 'PNG', x + (rcW - rUr.widthMm) / 2, y4 + 22.8, rUr.widthMm, rUr.heightMm);
  });

  pdf.setFont('helvetica', 'italic');
  pdf.setFontSize(7.3);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    '* Top 3 monthly positions are ranked independently for each Location & Factory (Karachi, Lahore & Mirpur).',
    margin,
    y4 + 38
  );

  // 7 Evaluation Criteria Table
  y4 = 161;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.2);
  pdf.setTextColor(15, 23, 42);
  pdf.text('7 EVALUATION CRITERIA (HOW WINNERS ARE SCORED · 1 TO 3)', margin, y4);

  y4 += 3.5;
  const criteriaRows: Array<[string, string, string]> = [
    ['1. Problem Identification & Target', '15%', 'مسئلے کی واضح نشاندہی'],
    ['2. Root Cause Analysis', '20%', 'مسئلے کی اصل وجہ کی تلاش'],
    ['3. Creativity / Innovation', '10%', 'نیا اور آسان خیال / تخلیقی حل'],
    ['4. Impact on Results (Before vs After)', '25%', 'عملی فائدہ اور واضح بہتری'],
    ['5. Sustainability / Standardization', '10%', 'مستقل حل اور ایس او پی پر عمل'],
    ['6. Employee Involvement & Teamwork', '10%', 'ٹیم ورک اور ورکرز کی شمولیت'],
    ['7. Ability to Yokoten (Replicate)', '10%', 'دوسرے سیکشنز میں لاگو کرنے کی صلاحیت']
  ];

  // Table header
  pdf.setFillColor(2, 132, 199);
  pdf.rect(margin, y4, contentW, 7.5, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.8);
  pdf.text('Criterion', margin + 3.5, y4 + 5.1);
  pdf.text('Weight', margin + 100, y4 + 5.1, { align: 'center' });
  pdf.text('Meaning (Urdu)', margin + contentW - 4, y4 + 5.1, { align: 'right' });

  let cy = y4 + 7.5;
  criteriaRows.forEach(([label, weight, urLabel], idx) => {
    const bgHex = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
    pdf.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
    pdf.setDrawColor(226, 232, 240);
    pdf.rect(margin, cy, contentW, 8.6, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.8);
    pdf.setTextColor(15, 23, 42);
    pdf.text(label, margin + 3.5, cy + 5.6);

    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(2, 132, 199);
    pdf.text(weight, margin + 100, cy + 5.6, { align: 'center' });

    const cUr = renderUrduCanvas(urLabel, {
      widthMm: 68,
      fontSizePx: 21,
      fontWeight: '600',
      color: '#334155',
      bgColor: bgHex,
      align: 'right',
      paddingX: 3,
      paddingY: 0,
      maxHeightMm: 6.8
    });
    pdf.addImage(cUr.dataUrl, 'PNG', margin + contentW - 3 - cUr.widthMm, cy + 0.9, cUr.widthMm, cUr.heightMm);
    cy += 8.6;
  });

  // Quick Note for Location Admins & Committee
  const admY = cy + 6;
  pdf.setFillColor(241, 245, 249);
  pdf.setDrawColor(148, 163, 184);
  pdf.roundedRect(margin, admY, contentW, 33, 2, 2, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text('QUICK NOTE FOR FACTORY ADMINS & KAIZEN COMMITTEE', margin + 4, admY + 6.5);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.6);
  pdf.setTextColor(51, 65, 85);
  const admBullets = [
    '• Location Admins (Karachi, Lahore, Mirpur) view and evaluate only their own city factories.',
    '• While reviewing a Kaizen, Admins can edit descriptions or add a missing After photo before accepting/rejecting.',
    '• Finance & Analytics tab provides Excel workbooks (with embedded Before/After photos), CSVs, and PDF booklets.',
    '• Super Admin views all Pakistan factories, compares monthly averages, manages the Password List, and cleans records.'
  ];
  admBullets.forEach((line, i) => {
    pdf.text(line, margin + 4, admY + 12.2 + i * 4.7);
  });

  const footerUr = renderUrduCanvas(
    'بہتری کا آغاز آپ سے ہوتا ہے — آج ہی اپنا کائزن جمع کروائیں!',
    {
      widthMm: contentW - 8,
      fontSizePx: 23,
      fontWeight: '700',
      color: '#059669',
      bgColor: '#f1f5f9',
      align: 'center',
      paddingY: 0,
      maxHeightMm: 6
    }
  );
  pdf.addImage(footerUr.dataUrl, 'PNG', (pageW - footerUr.widthMm) / 2, admY + 26.8, footerUr.widthMm, footerUr.heightMm);

  pdf.save('Master_Kaizen_User_Guide_EN_Urdu.pdf');
}
