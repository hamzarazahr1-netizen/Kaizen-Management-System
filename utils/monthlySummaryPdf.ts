import { jsPDF } from 'jspdf';
import { Kaizen, SystemConfig } from '../types';
import {
  DEFAULT_SYSTEM_CONFIG,
  getConfigAllFacilities,
  getConfigDepartmentsForFactory
} from './systemConfig';
import { getCurrentMonthLabel, getLastSixMonths } from './participation';
import { loadBothLogos } from './qrPdf';

export interface MonthlySummaryReportOptions {
  kaizens: Kaizen[];
  month: string; // e.g., 'Nov 26'
  selectedLocation: string; // 'All' or location name
  selectedFactory: string;  // 'All' or factory name
  selectedDept?: string;    // 'All' or dept name
  config?: SystemConfig;
  filenamePrefix?: string;
}

const NAVY = '#001F5B';
const NAVY_MID = '#1E3A8A';
const LIGHT_BLUE = '#93C5FD';
const STEEL_BLUE = '#3B82F6';
const SLATE_BAR = '#94A3B8';
const RED_LINE = '#DC2626';
const TEXT_DARK = '#0F172A';
const TEXT_MUTED = '#475569';
const GRID = '#E2E8F0';
const BORDER = '#CBD5E1';

function parseDayOfMonth(k: Kaizen): number {
  // Prefer presentationDate (ISO YYYY-MM-DD), fallback to submissionDate
  const tryIso = (str: string): number | null => {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec((str || '').trim());
    if (m) {
      const d = parseInt(m[3], 10);
      if (d >= 1 && d <= 31) return d;
    }
    return null;
  };
  const isoDay = tryIso(k.presentationDate) ?? tryIso(k.submissionDate);
  if (isoDay !== null) return isoDay;

  const dObj = new Date(k.submissionDate || k.presentationDate || '');
  if (!Number.isNaN(dObj.getTime())) {
    const day = dObj.getDate();
    if (day >= 1 && day <= 31) return day;
  }
  return 1;
}

function makeHiDpiCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const scale = 3;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  return { canvas, ctx };
}

function shortDeptLabel(name: string): string {
  return name
    .replace(/\s+Section$/i, '')
    .replace(/^Accessories$/i, 'Access.')
    .slice(0, 14);
}

function formatMonthDisplay(month: string): string {
  const parts = (month || '').trim().split(/\s+/);
  if (parts.length === 2) return `${parts[0]}'${parts[1]}`;
  return month;
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let out = text;
  while (out.length > 2 && ctx.measureText(`${out}…`).width > maxW) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

// ---------- Panel 1: Section-wise Participation % Bar Chart ----------
function drawSectionParticipationChart(
  title: string,
  items: Array<{ name: string; pct: number; count: number; target: number }>
): string {
  const W = 740;
  const H = 205;
  const { canvas, ctx } = makeHiDpiCanvas(W, H);

  // Outer card border
  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

  // Title
  ctx.fillStyle = TEXT_DARK;
  ctx.font = 'bold 14px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, W / 2, 22);

  const padL = 32;
  const padR = 24;
  const padT = 46;
  const padB = items.length > 10 ? 52 : 34;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const maxPct = Math.max(100, ...items.map((i) => i.pct));
  const yMax = Math.ceil(maxPct / 20) * 20;

  // Baseline
  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT + chartH);
  ctx.lineTo(padL + chartW, padT + chartH);
  ctx.stroke();

  if (items.length === 0) {
    ctx.fillStyle = TEXT_MUTED;
    ctx.font = '11px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('No sections configured for this filter.', W / 2, padT + chartH / 2);
    return canvas.toDataURL('image/png');
  }

  const slotW = chartW / items.length;
  const barW = Math.min(34, Math.max(10, slotW * 0.52));

  // Bars & Labels
  items.forEach((item, idx) => {
    const cx = padL + idx * slotW + slotW / 2;
    const barH = Math.max(0, (item.pct / yMax) * chartH);
    const x = cx - barW / 2;
    const y = padT + chartH - barH;

    if (barH > 0) {
      ctx.fillStyle = NAVY;
      ctx.fillRect(x, y, barW, barH);
    }

    // % label on top
    ctx.fillStyle = TEXT_DARK;
    ctx.font = 'bold 8.5px Arial, sans-serif';
    ctx.textAlign = 'center';
    const pctText = `${Math.round(item.pct)}%`;
    ctx.fillText(pctText, cx, Math.max(padT - 6, y - 5));

    // X-axis label
    ctx.save();
    const label = shortDeptLabel(item.name);
    ctx.fillStyle = TEXT_DARK;
    ctx.font = 'bold 7.2px Arial, sans-serif';
    if (items.length > 10) {
      ctx.translate(cx, padT + chartH + 8);
      ctx.rotate(-Math.PI / 5);
      ctx.textAlign = 'right';
      ctx.fillText(truncateText(ctx, label, 58), 0, 0);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(truncateText(ctx, label, slotW - 4), cx, padT + chartH + 14);
    }
    ctx.restore();
  });

  // Crisp Red 100% Target Line
  const targetY = padT + chartH - (100 / yMax) * chartH;
  ctx.strokeStyle = RED_LINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(padL, targetY);
  ctx.lineTo(padL + chartW, targetY);
  ctx.stroke();

  // Small right-side label for 100% target
  ctx.fillStyle = RED_LINE;
  ctx.font = 'bold 7px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('100% Goal', padL + chartW, targetY - 4);

  return canvas.toDataURL('image/png');
}

// ---------- Panel 2: Last 6 Months Combo Trend Chart ----------
function drawSixMonthTrendChart(
  rows: Array<{ month: string; count: number; target: number; pct: number }>
): string {
  const W = 740;
  const H = 195;
  const { canvas, ctx } = makeHiDpiCanvas(W, H);

  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

  ctx.fillStyle = TEXT_DARK;
  ctx.font = 'bold 14px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.fillText('Kaizen Monthly Trend (Last 6 Months)', W / 2, 22);

  const padL = 40;
  const padR = 40;
  const padT = 40;
  const padB = 34;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const maxCount = Math.max(10, ...rows.map((r) => r.count));
  const leftMax = Math.ceil(maxCount / 5) * 5 + 5;
  const maxPct = Math.max(100, ...rows.map((r) => r.pct));
  const rightMax = Math.ceil(maxPct / 20) * 20;

  // Faint horizontal grid lines & axes labels
  const steps = 5;
  ctx.font = '8px Arial, sans-serif';
  for (let i = 0; i <= steps; i++) {
    const ratio = i / steps;
    const y = padT + chartH - ratio * chartH;
    ctx.strokeStyle = i === 0 ? BORDER : '#F1F5F9';
    ctx.lineWidth = i === 0 ? 1 : 0.7;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + chartW, y);
    ctx.stroke();

    // Left axis (Count)
    ctx.fillStyle = TEXT_MUTED;
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round(ratio * leftMax)), padL - 6, y + 3);

    // Right axis (%)
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(ratio * rightMax)}%`, padL + chartW + 6, y + 3);
  }

  const slotW = chartW / Math.max(1, rows.length);
  const barW = Math.min(38, slotW * 0.42);

  // Dark Navy Bars (Participation %)
  rows.forEach((r, idx) => {
    const cx = padL + idx * slotW + slotW / 2;
    const barH = Math.max(0, (r.pct / rightMax) * chartH);
    const x = cx - barW / 2;
    const y = padT + chartH - barH;

    if (barH > 0) {
      ctx.fillStyle = NAVY;
      ctx.fillRect(x, y, barW, barH);
    }

    // % label inside bar (or above if bar is very short)
    ctx.font = 'bold 8.5px Arial, sans-serif';
    ctx.textAlign = 'center';
    if (barH >= 20) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(`${Math.round(r.pct)}%`, cx, y + barH / 2 + 3);
    } else {
      ctx.fillStyle = TEXT_DARK;
      ctx.fillText(`${Math.round(r.pct)}%`, cx, y - 4);
    }

    // X-axis label
    ctx.fillStyle = TEXT_DARK;
    ctx.font = 'bold 9px Georgia, "Times New Roman", serif';
    ctx.fillText(formatMonthDisplay(r.month), cx, padT + chartH + 15);
  });

  // Red Trend Line (Number of Kaizens Received)
  const pts = rows.map((r, idx) => ({
    x: padL + idx * slotW + slotW / 2,
    y: padT + chartH - (r.count / leftMax) * chartH,
    count: r.count
  }));

  if (pts.length > 0) {
    ctx.strokeStyle = RED_LINE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();

    pts.forEach((p) => {
      ctx.fillStyle = RED_LINE;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Vertical thin leader line + count label
      const labelY = Math.max(padT - 2, p.y - 16);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 3);
      ctx.lineTo(p.x, labelY + 2);
      ctx.stroke();

      ctx.fillStyle = TEXT_DARK;
      ctx.font = 'bold 8.5px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(p.count), p.x, labelY - 1);
    });
  }

  // Mini Legend at bottom center
  const legY = H - 7;
  ctx.font = 'bold 7.5px Arial, sans-serif';
  ctx.fillStyle = NAVY;
  ctx.fillRect(W / 2 - 115, legY - 6, 10, 6);
  ctx.fillStyle = TEXT_DARK;
  ctx.textAlign = 'left';
  ctx.fillText('Participation %', W / 2 - 101, legY);

  ctx.strokeStyle = RED_LINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 + 12, legY - 3);
  ctx.lineTo(W / 2 + 24, legY - 3);
  ctx.stroke();
  ctx.fillStyle = TEXT_DARK;
  ctx.fillText('Kaizens Submitted', W / 2 + 28, legY);

  return canvas.toDataURL('image/png');
}

// ---------- Panel 3: Department-wise Record (Red Line Chart) ----------
function drawDepartmentRecordLineChart(
  items: Array<{ name: string; count: number }>
): string {
  const W = 490;
  const H = 175;
  const { canvas, ctx } = makeHiDpiCanvas(W, H);

  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

  ctx.fillStyle = TEXT_DARK;
  ctx.font = 'bold 12px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.fillText('Department wise Record', W / 2, 19);

  const sorted = [...items].sort((a, b) => b.count - a.count);
  const padL = 32;
  const padR = 16;
  const padT = 36;
  const padB = sorted.length > 8 ? 48 : 30;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const maxCount = Math.max(4, ...sorted.map((s) => s.count));

  // Rotated Y-axis label
  ctx.save();
  ctx.translate(11, padT + chartH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = TEXT_MUTED;
  ctx.font = '7px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Number of Kaizen Submitted', 0, 0);
  ctx.restore();

  // Baseline
  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT + chartH);
  ctx.lineTo(padL + chartW, padT + chartH);
  ctx.stroke();

  if (sorted.length === 0) {
    return canvas.toDataURL('image/png');
  }

  const slotW = chartW / sorted.length;
  const pts = sorted.map((item, idx) => ({
    x: padL + idx * slotW + slotW / 2,
    y: padT + chartH - (item.count / maxCount) * chartH,
    name: item.name,
    count: item.count
  }));

  ctx.strokeStyle = RED_LINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();

  pts.forEach((p) => {
    ctx.fillStyle = RED_LINE;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = TEXT_DARK;
    ctx.font = 'bold 8px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(p.count), p.x, p.y - 6);

    ctx.save();
    ctx.fillStyle = TEXT_DARK;
    ctx.font = 'bold 6.8px Arial, sans-serif';
    const label = shortDeptLabel(p.name);
    if (sorted.length > 8) {
      ctx.translate(p.x, padT + chartH + 7);
      ctx.rotate(-Math.PI / 5);
      ctx.textAlign = 'right';
      ctx.fillText(truncateText(ctx, label, 52), 0, 0);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(truncateText(ctx, label, slotW - 4), p.x, padT + chartH + 14);
    }
    ctx.restore();
  });

  return canvas.toDataURL('image/png');
}

// ---------- Panel 4: Workforce-wise Record (Pie Chart) ----------
function drawWorkforcePieChart(
  blueCount: number,
  whiteCount: number,
  unspecifiedCount: number
): string {
  const W = 246;
  const H = 175;
  const { canvas, ctx } = makeHiDpiCanvas(W, H);

  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

  ctx.fillStyle = TEXT_DARK;
  ctx.font = 'bold 12px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.fillText('Workforce wise Record', W / 2, 19);

  const slices = [
    { label: 'Blue Collar', value: blueCount, color: NAVY },
    { label: 'White Collar', value: whiteCount, color: LIGHT_BLUE },
    ...(unspecifiedCount > 0 ? [{ label: 'Unspecified', value: unspecifiedCount, color: SLATE_BAR }] : [])
  ].filter((s) => s.value > 0);

  const total = slices.reduce((s, x) => s + x.value, 0);
  const cx = W / 2;
  const cy = 88;
  const r = 46;

  if (total === 0) {
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = TEXT_MUTED;
    ctx.font = '9px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('No records', cx, cy + 3);
  } else {
    let angle = -Math.PI / 2;
    slices.forEach((slice) => {
      const span = (slice.value / total) * Math.PI * 2;
      ctx.fillStyle = slice.color;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, angle, angle + span);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Callout number slightly outside slice midpoint
      const mid = angle + span / 2;
      const lx = cx + Math.cos(mid) * (r + 13);
      const ly = cy + Math.sin(mid) * (r + 13) + 3;
      ctx.fillStyle = TEXT_DARK;
      ctx.font = 'bold 9px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(slice.value), lx, ly);

      angle += span;
    });
  }

  // Legend row at bottom
  const legendItems = [
    { label: `Blue Collar (${blueCount})`, color: NAVY },
    { label: `White Collar (${whiteCount})`, color: LIGHT_BLUE },
    ...(unspecifiedCount > 0 ? [{ label: `N/A (${unspecifiedCount})`, color: SLATE_BAR }] : [])
  ];
  const legY = H - 14;
  const itemW = W / legendItems.length;
  legendItems.forEach((li, idx) => {
    const startX = idx * itemW + 8;
    ctx.fillStyle = li.color;
    ctx.fillRect(startX, legY - 7, 7, 7);
    ctx.fillStyle = TEXT_DARK;
    ctx.font = 'bold 7.2px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(li.label, startX + 10, legY);
  });

  return canvas.toDataURL('image/png');
}

// ---------- Panel 5: Week-wise Record (Combo Chart) ----------
function drawWeekWiseChart(
  weeks: Array<{ label: string; count: number; target: number; pct: number }>
): string {
  const W = 490;
  const H = 165;
  const { canvas, ctx } = makeHiDpiCanvas(W, H);

  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

  ctx.fillStyle = TEXT_DARK;
  ctx.font = 'bold 12px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.fillText('Week wise Record', W / 2, 19);

  const padL = 26;
  const padR = 26;
  const padT = 38;
  const padB = 38;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const weeklyTarget = weeks[0]?.target || 1;
  const maxVal = Math.max(weeklyTarget * 1.15, ...weeks.map((w) => w.count), 4);
  const maxPct = Math.max(100, ...weeks.map((w) => w.pct));

  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT + chartH);
  ctx.lineTo(padL + chartW, padT + chartH);
  ctx.stroke();

  const slotW = chartW / 4;
  const barW = 36;

  // Grey bars representing weekly participation % (scaled to lower band for clean readability matching template)
  weeks.forEach((w, idx) => {
    const cx = padL + idx * slotW + slotW / 2;
    const barH = Math.max(2, (w.pct / maxPct) * (chartH * 0.42));
    ctx.fillStyle = SLATE_BAR;
    ctx.fillRect(cx - barW / 2, padT + chartH - barH, barW, barH);

    ctx.fillStyle = TEXT_DARK;
    ctx.font = 'bold 8.5px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(w.pct)}%`, cx, padT + chartH - barH - 4);

    ctx.fillStyle = TEXT_DARK;
    ctx.font = 'bold 8.5px Georgia, "Times New Roman", serif';
    ctx.fillText(w.label, cx, padT + chartH + 14);
  });

  // Red Horizontal Target Line
  const targetY = padT + chartH - (weeklyTarget / maxVal) * chartH;
  ctx.strokeStyle = RED_LINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(padL + slotW * 0.15, targetY);
  ctx.lineTo(padL + chartW - slotW * 0.15, targetY);
  ctx.stroke();

  weeks.forEach((w, idx) => {
    const cx = padL + idx * slotW + slotW / 2;
    ctx.fillStyle = TEXT_DARK;
    ctx.font = 'bold 8.5px Arial, sans-serif';
    ctx.textAlign = 'center';
    const tgtText = Number.isInteger(w.target) ? String(w.target) : w.target.toFixed(1);
    ctx.fillText(tgtText, cx, targetY - 6);
  });

  // Blue Line for Kaizens Received
  const pts = weeks.map((w, idx) => ({
    x: padL + idx * slotW + slotW / 2,
    y: padT + chartH - (w.count / maxVal) * chartH,
    count: w.count
  }));
  ctx.strokeStyle = STEEL_BLUE;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();

  pts.forEach((p) => {
    ctx.fillStyle = STEEL_BLUE;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = TEXT_DARK;
    ctx.font = 'bold 8.5px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(p.count), p.x, p.y - 6);
  });

  // Legend
  const legY = H - 8;
  ctx.font = 'bold 7.5px Arial, sans-serif';
  ctx.fillStyle = SLATE_BAR;
  ctx.fillRect(W / 2 - 132, legY - 6, 10, 6);
  ctx.fillStyle = TEXT_DARK;
  ctx.textAlign = 'left';
  ctx.fillText('Participation %', W / 2 - 118, legY);

  ctx.strokeStyle = STEEL_BLUE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 38, legY - 3);
  ctx.lineTo(W / 2 - 26, legY - 3);
  ctx.stroke();
  ctx.fillText('Kaizen Received', W / 2 - 22, legY);

  ctx.strokeStyle = RED_LINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 + 64, legY - 3);
  ctx.lineTo(W / 2 + 76, legY - 3);
  ctx.stroke();
  ctx.fillText('Kaizen Target', W / 2 + 80, legY);

  return canvas.toDataURL('image/png');
}

// ---------- Panel 6: Overall Record Triangle Radar ----------
function drawOverallTriangleChart(
  monthlyTarget: number,
  received: number,
  difference: number
): string {
  const W = 246;
  const H = 165;
  const { canvas, ctx } = makeHiDpiCanvas(W, H);

  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

  ctx.fillStyle = TEXT_DARK;
  ctx.font = 'bold 12px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.fillText('Overall Record', W / 2, 19);

  const cx = W / 2;
  const cy = 98;
  const R = 54;
  const maxVal = Math.max(monthlyTarget, received, difference, 1);

  const angles = [
    -Math.PI / 2,      // Top: Monthly Target
    Math.PI / 6,       // Bottom-right: Kaizen Received
    (5 * Math.PI) / 6  // Bottom-left: Difference
  ];

  // Concentric grid triangles
  [0.25, 0.5, 0.75, 1].forEach((scale) => {
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    angles.forEach((a, idx) => {
      const px = cx + Math.cos(a) * R * scale;
      const py = cy + Math.sin(a) * R * scale;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
  });

  // Data triangle polygon
  const vals = [monthlyTarget, received, difference];
  const dataPts = vals.map((v, i) => ({
    x: cx + Math.cos(angles[i]) * R * Math.min(1, Math.max(0.04, v / maxVal)),
    y: cy + Math.sin(angles[i]) * R * Math.min(1, Math.max(0.04, v / maxVal))
  }));

  ctx.fillStyle = 'rgba(30, 64, 175, 0.55)';
  ctx.strokeStyle = NAVY_MID;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  dataPts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Vertex labels
  ctx.fillStyle = TEXT_DARK;
  ctx.font = 'bold 8px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Monthly Target (${monthlyTarget})`, cx, cy - R - 8);

  ctx.textAlign = 'center';
  ctx.fillText('Kaizen Received', cx + R * Math.cos(angles[1]) + 2, cy + R * Math.sin(angles[1]) + 12);
  ctx.font = 'bold 9px Arial, sans-serif';
  ctx.fillText(String(received), cx + R * Math.cos(angles[1]) + 2, cy + R * Math.sin(angles[1]) + 22);

  ctx.font = 'bold 8px Georgia, "Times New Roman", serif';
  ctx.fillText('Difference', cx + R * Math.cos(angles[2]) - 4, cy + R * Math.sin(angles[2]) + 12);
  ctx.font = 'bold 9px Arial, sans-serif';
  ctx.fillText(String(difference), cx + R * Math.cos(angles[2]) - 4, cy + R * Math.sin(angles[2]) + 22);

  return canvas.toDataURL('image/png');
}

export async function downloadMonthlySummaryPdf(
  options: MonthlySummaryReportOptions
): Promise<void> {
  const config = options.config || DEFAULT_SYSTEM_CONFIG;
  const targetMonth = options.month && options.month !== 'All' ? options.month : getCurrentMonthLabel();
  const deptTarget = Math.max(1, config.monthlyDeptTarget);
  const selectedDept = options.selectedDept || 'All';

  const allFacilities = getConfigAllFacilities(config).filter(
    (f) =>
      (options.selectedLocation === 'All' || f.location === options.selectedLocation) &&
      (options.selectedFactory === 'All' || f.factory === options.selectedFactory)
  );

  // Scoped kaizens across all months (for 6-month trend)
  const scopedAllMonths = options.kaizens.filter(
    (k) =>
      (options.selectedLocation === 'All' || k.location === options.selectedLocation) &&
      (options.selectedFactory === 'All' || k.factory === options.selectedFactory) &&
      (selectedDept === 'All' || k.department === selectedDept)
  );

  const monthKaizens = scopedAllMonths.filter((k) => k.month === targetMonth);

  // Build department breakdown respecting consistent monthly target = deptTarget (e.g., 4/dept/mo)
  const deptMap = new Map<string, { name: string; count: number; target: number }>();
  allFacilities.forEach((fac) => {
    const units = getConfigDepartmentsForFactory(fac.factory, config).filter(
      (u) => selectedDept === 'All' || u === selectedDept
    );
    units.forEach((dept) => {
      const count = monthKaizens.filter(
        (k) => k.location === fac.location && k.factory === fac.factory && k.department === dept
      ).length;
      const existing = deptMap.get(dept);
      if (existing) {
        existing.count += count;
        existing.target += deptTarget;
      } else {
        deptMap.set(dept, { name: dept, count, target: deptTarget });
      }
    });
  });

  const sectionItems = Array.from(deptMap.values())
    .map((d) => ({
      name: d.name,
      count: d.count,
      target: d.target,
      pct: d.target > 0 ? (d.count / d.target) * 100 : 0
    }))
    .sort((a, b) => b.pct - a.pct || b.count - a.count);

  const totalDeptSlots = allFacilities.reduce((sum, fac) => {
    const units = getConfigDepartmentsForFactory(fac.factory, config).filter(
      (u) => selectedDept === 'All' || u === selectedDept
    );
    return sum + units.length;
  }, 0);

  const monthlyTargetTotal = totalDeptSlots * deptTarget;
  const totalReceived = monthKaizens.length;
  const overallParticipationPct =
    monthlyTargetTotal > 0 ? (totalReceived / monthlyTargetTotal) * 100 : 0;
  const difference = Math.max(0, monthlyTargetTotal - totalReceived);

  // Last 6 months trend ending in targetMonth
  const sixMonths = getLastSixMonths(targetMonth);
  const sixMonthRows = sixMonths.map((m) => {
    const count = scopedAllMonths.filter((k) => k.month === m).length;
    return {
      month: m,
      count,
      target: monthlyTargetTotal,
      pct: monthlyTargetTotal > 0 ? (count / monthlyTargetTotal) * 100 : 0
    };
  });

  // Workforce breakdown
  const blueCount = monthKaizens.filter((k) => k.workforceType === 'Blue Collar').length;
  const whiteCount = monthKaizens.filter((k) => k.workforceType === 'White Collar').length;
  const unspecifiedCount = monthKaizens.length - blueCount - whiteCount;

  // Week-wise breakdown (4 weeks)
  const weeklyTarget = Math.max(1, Math.round((monthlyTargetTotal / 4) * 10) / 10);
  const weekBuckets = [0, 0, 0, 0];
  monthKaizens.forEach((k) => {
    const day = parseDayOfMonth(k);
    if (day <= 7) weekBuckets[0] += 1;
    else if (day <= 14) weekBuckets[1] += 1;
    else if (day <= 21) weekBuckets[2] += 1;
    else weekBuckets[3] += 1;
  });
  const weekRows = weekBuckets.map((count, i) => ({
    label: `Week#0${i + 1}`,
    count,
    target: weeklyTarget,
    pct: weeklyTarget > 0 ? (count / weeklyTarget) * 100 : 0
  }));

  const monthLabelDisp = formatMonthDisplay(targetMonth);
  const scopeText = `${
    options.selectedLocation === 'All' ? 'All Pakistan' : options.selectedLocation
  } · ${
    options.selectedFactory === 'All' ? 'All Factories' : options.selectedFactory
  }${selectedDept !== 'All' ? ` · ${selectedDept}` : ''}`;

  // Render all 6 high-DPI panels in parallel/fast sync canvas calls
  const [logos, imgSecPct, imgTrend, imgDeptLine, imgPie, imgWeek, imgTriangle] =
    await Promise.all([
      loadBothLogos(),
      Promise.resolve(
        drawSectionParticipationChart(`One Step up Participation - ${monthLabelDisp}`, sectionItems)
      ),
      Promise.resolve(drawSixMonthTrendChart(sixMonthRows)),
      Promise.resolve(drawDepartmentRecordLineChart(sectionItems)),
      Promise.resolve(drawWorkforcePieChart(blueCount, whiteCount, unspecifiedCount)),
      Promise.resolve(drawWeekWiseChart(weekRows)),
      Promise.resolve(drawOverallTriangleChart(monthlyTargetTotal, totalReceived, difference))
    ]);

  // Build A4 Portrait PDF matching the exact attached report structure
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();  // 210mm
  const pageH = pdf.internal.pageSize.getHeight(); // 297mm
  const margin = 8;
  const contentW = pageW - margin * 2; // 194mm

  // Outer Frame
  pdf.setDrawColor(15, 23, 42);
  pdf.setLineWidth(0.35);
  pdf.rect(margin - 1.5, margin - 1.5, contentW + 3, pageH - (margin - 1.5) * 2);

  // Compact Executive Header Bar
  pdf.setFillColor(0, 31, 91);
  pdf.rect(margin, margin, contentW, 18, 'F');

  pdf.setFillColor(255, 255, 255);
  pdf.rect(margin + 2, margin + 2, 42, 14, 'F');
  if (logos.furnishings) {
    const fH = 9.5;
    const fW = Math.min(18, fH * (logos.furnishings.width / logos.furnishings.height));
    pdf.addImage(logos.furnishings.dataUrl, 'JPEG', margin + 4, margin + 4.2, fW, fH);
  }
  if (logos.molty) {
    const mH = 10;
    const mW = Math.min(16, mH * (logos.molty.width / logos.molty.height));
    pdf.addImage(logos.molty.dataUrl, 'PNG', margin + 25, margin + 4, mW, mH);
  }

  pdf.setTextColor(255, 255, 255);
  pdf.setFont('times', 'bold');
  pdf.setFontSize(13.5);
  pdf.text(`Monthly Kaizen Executive Summary — ${monthLabelDisp}`, margin + 48, margin + 8);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.8);
  pdf.setTextColor(203, 213, 225);
  pdf.text(
    `${scopeText}   |   Target: ${deptTarget} Kaizens/Dept/Mo (${totalDeptSlots} Depts = ${monthlyTargetTotal}/Mo)`,
    margin + 48,
    margin + 13.8
  );

  // Right KPI Badge
  pdf.setFillColor(255, 255, 255);
  pdf.rect(pageW - margin - 30, margin + 2.5, 28, 13, 'F');
  pdf.setTextColor(0, 31, 91);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(6.2);
  pdf.text('PARTICIPATION', pageW - margin - 16, margin + 6.5, { align: 'center' });
  pdf.setFontSize(11);
  pdf.text(`${Math.round(overallParticipationPct)}%`, pageW - margin - 16, margin + 12.8, {
    align: 'center'
  });

  let y = margin + 20.5;

  // Panel 1: Section-wise Participation %
  const p1H = 56;
  pdf.addImage(imgSecPct, 'PNG', margin, y, contentW, p1H);
  y += p1H + 2.5;

  // Panel 2: Last 6 Months Kaizen Trend
  const p2H = 54;
  pdf.addImage(imgTrend, 'PNG', margin, y, contentW, p2H);
  y += p2H + 2.5;

  // Dark Navy Mid Banner (matching attached screenshot)
  pdf.setFillColor(0, 31, 91);
  pdf.rect(margin, y, contentW, 10.5, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('times', 'bold');
  pdf.setFontSize(12);
  pdf.text(`One Step up Kaizen Record - ${monthLabelDisp}`, margin + 6, y + 7);
  pdf.text(
    `Average Participation:   ${Math.round(overallParticipationPct)}%   (${totalReceived}/${monthlyTargetTotal})`,
    pageW - margin - 6,
    y + 7,
    { align: 'right' }
  );
  y += 12.5;

  // Row 3: Dept-wise Record (left 66%) + Workforce-wise Pie (right 33%)
  const leftW = contentW * 0.665;
  const rightW = contentW - leftW - 2;
  const row3H = 52;
  pdf.addImage(imgDeptLine, 'PNG', margin, y, leftW, row3H);
  pdf.addImage(imgPie, 'PNG', margin + leftW + 2, y, rightW, row3H);
  y += row3H + 2;

  // Row 4: Week-wise Record (left 66%) + Overall Record Triangle (right 33%)
  const row4H = 50;
  pdf.addImage(imgWeek, 'PNG', margin, y, leftW, row4H);
  pdf.addImage(imgTriangle, 'PNG', margin + leftW + 2, y, rightW, row4H);
  y += row4H + 3;

  // Bottom quick stats strip
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(203, 213, 225);
  pdf.rect(margin, y, contentW, 13, 'FD');
  const accepted = monthKaizens.filter((k) => k.status === 'Accepted').length;
  const pending = monthKaizens.filter((k) => k.status === 'Pending').length;
  const rejected = monthKaizens.filter((k) => k.status === 'Rejected').length;
  const activeDepts = sectionItems.filter((s) => s.count > 0).length;

  const statCols = [
    { l: 'Monthly Target', v: `${monthlyTargetTotal}` },
    { l: 'Kaizens Received', v: `${totalReceived}` },
    { l: 'Remaining Gap', v: `${difference}` },
    { l: 'Active Sections', v: `${activeDepts} / ${totalDeptSlots}` },
    { l: 'Accepted / Pending / Rej.', v: `${accepted} / ${pending} / ${rejected}` }
  ];
  const sw = contentW / statCols.length;
  statCols.forEach((sc, i) => {
    const sx = margin + i * sw;
    if (i > 0) {
      pdf.setDrawColor(226, 232, 240);
      pdf.line(sx, y + 2, sx, y + 11);
    }
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(6.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(sc.l.toUpperCase(), sx + sw / 2, y + 4.8, { align: 'center' });
    pdf.setFontSize(9.5);
    pdf.setTextColor(15, 23, 42);
    pdf.text(sc.v, sx + sw / 2, y + 10.2, { align: 'center' });
  });

  // Footer
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.2);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    'TM Developed by Lean & Transformation Department-Master lifestyle Karachi.',
    margin,
    pageH - 4.5
  );
  pdf.text(
    `Generated: ${new Date().toLocaleDateString()} · Email-Ready Monthly Summary`,
    pageW - margin,
    pageH - 4.5,
    { align: 'right' }
  );

  const safePrefix = (options.filenamePrefix || 'Master_Kaizen_Monthly_Summary')
    .replace(/[^a-zA-Z0-9_-]+/g, '_');
  const safeMonth = targetMonth.replace(/\s+/g, '_');
  pdf.save(`${safePrefix}_${safeMonth}.pdf`);
}
