export interface SnapshotSectionRow {
  name: string;
  submissions: number;
  target: number;
  participation: number;
  label?: string;
}

export interface SnapshotFacilityRow {
  label: string;
  total: number;
  target: number;
  participation: number;
  pending: number;
}

export interface DailySnapshotOptions {
  title: string;
  subtitle?: string;
  locationLabel: string;
  factoryLabel: string;
  sectionLabel: string;
  monthLabel: string;
  totalReceived: number;
  ideasCount: number;
  implCount: number;
  acceptedCount: number;
  pendingCount: number;
  rejectedCount: number;
  participationPct: number;
  targetTotal: number;
  deptTarget: number;
  totalRewardsPkr?: number;
  facilities?: SnapshotFacilityRow[];
  sections?: SnapshotSectionRow[];
  filename?: string;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 3 && ctx.measureText(`${clipped}...`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}...`;
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function triggerPngDownload(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Renders a crisp 1080px-wide WhatsApp-ready PNG daily progress card
 * reflecting the exact currently applied filters, KPIs, factories, and sections.
 */
export async function downloadDailySnapshotPng(opts: DailySnapshotOptions): Promise<void> {
  const W = 1080;
  const PAD = 44;
  const INNER_W = W - PAD * 2;

  const showFacilities = Boolean(opts.facilities && opts.facilities.length > 1);
  const facRows = showFacilities ? opts.facilities!.slice(0, 8) : [];
  const secRows = (opts.sections || []).slice(0, 22);

  // Dynamic height calculation so every section row is crisp and never clipped
  let H = 190; // Header banner
  H += 98; // Active Filter Pills strip
  H += 176; // 4 KPI cards row
  H += 72; // Outcome summary bar
  if (facRows.length > 0) {
    H += 66 + facRows.length * 48 + 26;
  }
  if (secRows.length > 0) {
    H += 72 + secRows.length * 40 + 30;
  } else {
    H += 100;
  }
  H += 82; // Footer

  const scale = 2; // 2x Retina sharpness for crisp WhatsApp viewing
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, W, H);

  // Top Header Navy Banner
  const headerGrad = ctx.createLinearGradient(0, 0, W, 178);
  headerGrad.addColorStop(0, '#0f172a');
  headerGrad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, W, 178);

  // Bottom accent line on header
  ctx.fillStyle = '#10b981';
  ctx.fillRect(0, 174, W, 4);

  // Load company logos cleanly if available
  const [furnishings, molty] = await Promise.all([
    loadImg('/assets/aistudio/Master_Furnishings_68c64c06.jpeg'),
    loadImg('/assets/aistudio/Master_Logo_17bc2ec9.png')
  ]);

  let logoBoxRightX = W - PAD;
  if (furnishings || molty) {
    const pillH = 54;
    const pillW = furnishings && molty ? 196 : 104;
    const pillX = W - PAD - pillW;
    const pillY = 30;
    roundRect(ctx, pillX, pillY, pillW, pillH, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    if (furnishings && molty) {
      const fH = 34;
      const fW = Math.min(82, fH * (furnishings.width / Math.max(1, furnishings.height)));
      const mH = 36;
      const mW = Math.min(82, mH * (molty.width / Math.max(1, molty.height)));
      ctx.drawImage(furnishings, pillX + 10, pillY + (pillH - fH) / 2, fW, fH);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pillX + pillW / 2, pillY + 10);
      ctx.lineTo(pillX + pillW / 2, pillY + pillH - 10);
      ctx.stroke();
      ctx.drawImage(molty, pillX + pillW - mW - 10, pillY + (pillH - mH) / 2, mW, mH);
    } else if (furnishings) {
      const fH = 34;
      const fW = Math.min(84, fH * (furnishings.width / Math.max(1, furnishings.height)));
      ctx.drawImage(furnishings, pillX + (pillW - fW) / 2, pillY + (pillH - fH) / 2, fW, fH);
    } else if (molty) {
      const mH = 36;
      const mW = Math.min(84, mH * (molty.width / Math.max(1, molty.height)));
      ctx.drawImage(molty, pillX + (pillW - mW) / 2, pillY + (pillH - mH) / 2, mW, mH);
    }
    logoBoxRightX = pillX - 18;
  }

  const now = new Date();
  const dateStamp = now.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#93c5fd';
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillText('MASTER GROUP OF INDUSTRIES  ·  DAILY KAIZEN PROGRESS REPORT', PAD, 30);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 31px Arial, sans-serif';
  ctx.fillText(fitText(ctx, opts.title, logoBoxRightX - PAD), PAD, 56);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 15px Arial, sans-serif';
  const subText = opts.subtitle || `Target: ${opts.deptTarget} Kaizens / Dept / Month (Pending & Accepted count)`;
  ctx.fillText(fitText(ctx, subText, INNER_W), PAD, 102);

  // Date Stamp badge inside header bottom-left
  roundRect(ctx, PAD, 132, 265, 28, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillText(`Captured: ${dateStamp}`, PAD + 12, 139);

  let y = 198;

  // Applied Filters Strip
  roundRect(ctx, PAD, y, INNER_W, 76, 12);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.stroke();

  const filterItems = [
    { label: 'LOCATION', value: opts.locationLabel },
    { label: 'FACTORY', value: opts.factoryLabel },
    { label: 'SECTION', value: opts.sectionLabel },
    { label: 'PERIOD / MONTH', value: opts.monthLabel }
  ];
  const colW = INNER_W / 4;
  filterItems.forEach((item, idx) => {
    const cx = PAD + idx * colW;
    if (idx > 0) {
      ctx.strokeStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(cx, y + 14);
      ctx.lineTo(cx, y + 62);
      ctx.stroke();
    }
    ctx.fillStyle = '#64748b';
    ctx.font = '700 11px Arial, sans-serif';
    ctx.fillText(item.label, cx + 16, y + 16);
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 15px Arial, sans-serif';
    ctx.fillText(fitText(ctx, item.value, colW - 26), cx + 16, y + 38);
  });

  y += 96;

  // 4 Big KPI Cards
  const gap = 16;
  const cardW = (INNER_W - gap * 3) / 4;
  const cardH = 154;
  const kpis: Array<{
    label: string;
    value: string;
    sub: string;
    accent: string;
    bg: string;
    bar?: number;
  }> = [
    {
      label: 'TOTAL RECEIVED',
      value: String(opts.totalReceived),
      sub: `Ideas: ${opts.ideasCount}  ·  Impl: ${opts.implCount}`,
      accent: '#0f172a',
      bg: '#ffffff'
    },
    {
      label: 'PARTICIPATION %',
      value: `${opts.participationPct.toFixed(1)}%`,
      sub: `${opts.totalReceived} / ${opts.targetTotal} Target`,
      accent: opts.participationPct >= 100 ? '#059669' : '#1d4ed8',
      bg: '#ffffff',
      bar: opts.participationPct
    },
    {
      label: 'ACCEPTED / PENDING',
      value: `${opts.acceptedCount} / ${opts.pendingCount}`,
      sub: `Rejected: ${opts.rejectedCount}`,
      accent: '#d97706',
      bg: '#ffffff'
    },
    {
      label: 'DEPT MONTHLY TARGET',
      value: `${opts.deptTarget}/mo`,
      sub: 'Consistent per section',
      accent: '#047857',
      bg: '#ecfdf5'
    }
  ];

  kpis.forEach((k, idx) => {
    const cx = PAD + idx * (cardW + gap);
    roundRect(ctx, cx, y, cardW, cardH, 12);
    ctx.fillStyle = k.bg;
    ctx.fill();
    ctx.strokeStyle = k.bg === '#ecfdf5' ? '#a7f3d0' : '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Top accent bar
    ctx.fillStyle = k.accent;
    roundRect(ctx, cx, y, cardW, 6, 4);
    ctx.fill();

    ctx.fillStyle = '#475569';
    ctx.font = '700 12px Arial, sans-serif';
    ctx.fillText(k.label, cx + 18, y + 24);

    ctx.fillStyle = k.accent;
    ctx.font = '800 38px Arial, sans-serif';
    ctx.fillText(fitText(ctx, k.value, cardW - 36), cx + 18, y + 52);

    if (typeof k.bar === 'number') {
      const barY = y + 105;
      roundRect(ctx, cx + 18, barY, cardW - 36, 9, 4);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
      const fillW = Math.max(4, Math.min(1, k.bar / 100) * (cardW - 36));
      roundRect(ctx, cx + 18, barY, fillW, 9, 4);
      ctx.fillStyle = k.bar >= 100 ? '#10b981' : '#2563eb';
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.font = '700 13px Arial, sans-serif';
      ctx.fillText(fitText(ctx, k.sub, cardW - 36), cx + 18, y + 123);
    } else {
      ctx.fillStyle = '#64748b';
      ctx.font = '700 13px Arial, sans-serif';
      ctx.fillText(fitText(ctx, k.sub, cardW - 36), cx + 18, y + 114);
    }
  });

  y += cardH + 18;

  // Compact Status Legend Strip
  roundRect(ctx, PAD, y, INNER_W, 50, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.stroke();

  const statuses = [
    { dot: '#059669', text: `Accepted: ${opts.acceptedCount}` },
    { dot: '#d97706', text: `Pending Review: ${opts.pendingCount}` },
    { dot: '#dc2626', text: `Rejected: ${opts.rejectedCount}` },
    { dot: '#1d4ed8', text: `Submitted: ${opts.totalReceived} / ${opts.targetTotal}` }
  ];
  const sStep = INNER_W / 4;
  statuses.forEach((s, idx) => {
    const sx = PAD + idx * sStep + 22;
    ctx.beginPath();
    ctx.arc(sx, y + 25, 6, 0, Math.PI * 2);
    ctx.fillStyle = s.dot;
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 14px Arial, sans-serif';
    ctx.fillText(s.text, sx + 14, y + 17);
  });

  y += 70;

  // Optional Factory Comparison Panel
  if (facRows.length > 0) {
    const panelH = 54 + facRows.length * 48 + 14;
    roundRect(ctx, PAD, y, INNER_W, panelH, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 16px Arial, sans-serif';
    ctx.fillText('Factory-Wise Participation Summary', PAD + 20, y + 18);

    ctx.fillStyle = '#64748b';
    ctx.font = '600 12px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Submitted / Target  ·  Participation %', W - PAD - 20, y + 20);
    ctx.textAlign = 'left';

    let fy = y + 50;
    facRows.forEach((fac) => {
      ctx.fillStyle = '#1e293b';
      ctx.font = '700 14px Arial, sans-serif';
      ctx.fillText(fitText(ctx, fac.label, 330), PAD + 20, fy + 10);

      const barX = PAD + 360;
      const barW = INNER_W - 360 - 205;
      roundRect(ctx, barX, fy + 10, barW, 18, 6);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
      if (fac.participation > 0) {
        const fw = Math.max(8, Math.min(1, fac.participation / 100) * barW);
        roundRect(ctx, barX, fy + 10, fw, 18, 6);
        ctx.fillStyle = fac.participation >= 100 ? '#10b981' : '#1d4ed8';
        ctx.fill();
      }

      ctx.textAlign = 'right';
      ctx.fillStyle = fac.participation >= 100 ? '#047857' : '#0f172a';
      ctx.font = '800 14px Arial, sans-serif';
      ctx.fillText(
        `${fac.total}/${fac.target}  ·  ${fac.participation.toFixed(1)}%`,
        W - PAD - 20,
        fy + 10
      );
      ctx.textAlign = 'left';

      ctx.strokeStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.moveTo(PAD + 20, fy + 40);
      ctx.lineTo(W - PAD - 20, fy + 40);
      ctx.stroke();

      fy += 48;
    });

    y += panelH + 20;
  }

  // Section-Wise Participation Panel
  if (secRows.length > 0) {
    const panelH = 58 + secRows.length * 40 + 18;
    roundRect(ctx, PAD, y, INNER_W, panelH, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 16px Arial, sans-serif';
    ctx.fillText('Section-Wise Progress & Target Tracking', PAD + 20, y + 18);

    ctx.fillStyle = '#64748b';
    ctx.font = '600 12px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`Target = ${opts.deptTarget} Kaizens / Dept / Month`, W - PAD - 20, y + 20);
    ctx.textAlign = 'left';

    let sy = y + 54;
    secRows.forEach((sec, idx) => {
      if (idx % 2 === 0) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(PAD + 12, sy - 4, INNER_W - 24, 34);
      }

      ctx.fillStyle = '#0f172a';
      ctx.font = '700 14px Arial, sans-serif';
      ctx.fillText(fitText(ctx, sec.name, 260), PAD + 22, sy + 6);

      const barX = PAD + 290;
      const barW = INNER_W - 290 - 210;
      roundRect(ctx, barX, sy + 5, barW, 18, 6);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();

      const pct = Math.max(0, sec.participation);
      if (pct > 0) {
        const fw = Math.max(8, Math.min(1, pct / 100) * barW);
        roundRect(ctx, barX, sy + 5, fw, 18, 6);
        ctx.fillStyle = pct >= 100 ? '#10b981' : pct >= 50 ? '#2563eb' : '#f59e0b';
        ctx.fill();
      }

      // 100% Target Marker line on right edge of bar
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(barX + barW, sy + 2);
      ctx.lineTo(barX + barW, sy + 26);
      ctx.stroke();

      ctx.textAlign = 'right';
      ctx.fillStyle = pct >= 100 ? '#047857' : pct >= 50 ? '#1e3a8a' : pct > 0 ? '#b45309' : '#64748b';
      ctx.font = '800 14px Arial, sans-serif';
      const rightText = sec.label || `${sec.submissions}/${sec.target}  ·  ${Math.round(pct)}%`;
      ctx.fillText(rightText, W - PAD - 22, sy + 6);
      ctx.textAlign = 'left';

      sy += 40;
    });

    y += panelH + 20;
  } else {
    roundRect(ctx, PAD, y, INNER_W, 80, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.font = '600 15px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('No Kaizen records found for the currently applied filters.', W / 2, y + 32);
    ctx.textAlign = 'left';
    y += 100;
  }

  // Footer
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, H - 62, W, 62);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    'Master Group Kaizen Management System  ·  Shareable Daily WhatsApp Report',
    W / 2,
    H - 46
  );
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 12px Arial, sans-serif';
  ctx.fillText(
    '™ Developed by Lean & Transformation Department-Master lifestyle Karachi.',
    W / 2,
    H - 25
  );

  const safeSlug = (opts.filename || `Kaizen_Daily_Snapshot_${opts.locationLabel}_${opts.monthLabel}`)
    .replace(/[^a-zA-Z0-9_\-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const dataUrl = canvas.toDataURL('image/png');
  triggerPngDownload(dataUrl, `${safeSlug}.png`);
}
