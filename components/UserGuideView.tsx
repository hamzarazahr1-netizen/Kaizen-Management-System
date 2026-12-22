import React, { useState } from 'react';
import {
  BookOpen,
  FileDown,
  QrCode,
  LogIn,
  CheckCircle2,
  KeyRound,
  Trophy,
  Calculator,
  Camera,
  ShieldAlert,
  LayoutDashboard
} from 'lucide-react';
import { MONTHLY_DEPT_KAIZEN_TARGET } from '../types';
import {
  LOGIN_PASSWORD_STEPS,
  PORTAL_NAVIGATION_ITEMS,
  SUBMISSION_STEPS,
  downloadBilingualUserGuidePdf
} from '../utils/userGuidePdf';
import TrademarkStamp from './TrademarkStamp';

const URDU_CLASS = 'text-right leading-[2.1] text-slate-800';
const URDU_FONT_STYLE = { fontFamily: '"Noto Naskh Arabic", Tahoma, Arial, sans-serif' };

const UserGuideView: React.FC = () => {
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      await downloadBilingualUserGuidePdf();
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner + Download PDF CTA */}
      <div className="bg-slate-900 text-white rounded-xl border border-slate-800 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-300 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Bilingual Guide Book · English & Easy Urdu</span>
          </p>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            How to Use Master Kaizen Portal
          </h2>
          <p
            dir="rtl"
            style={URDU_FONT_STYLE}
            className="text-base sm:text-lg font-bold text-emerald-300 text-right lg:text-left"
          >
            ماسٹر کائزن پورٹل استعمال کرنے کا آسان طریقہ
          </p>
          <p className="text-xs text-slate-300 pt-0.5">
            Read below or download the 4-page printable A4 PDF guide (with embedded scannable QR code) to share on notice boards and WhatsApp.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          disabled={isDownloading}
          className="px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-extrabold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 shrink-0 disabled:opacity-60 shadow-lg"
        >
          <FileDown className="w-4 h-4" />
          <span>{isDownloading ? 'Preparing PDF Guide...' : 'Download Guide Book (PDF)'}</span>
        </button>
      </div>

      {/* What is Kaizen + Two Ways to Access */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h3 className="text-sm font-extrabold text-emerald-800 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>What is Kaizen?</span>
            </h3>
            <span dir="rtl" style={URDU_FONT_STYLE} className="text-sm font-bold text-emerald-700">
              کائزن کیا ہے؟
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Kaizen means small, continuous improvement that makes work easier, safer, faster, higher quality, or lower cost. Anyone can submit an <strong>Idea</strong> or an <strong>Implemented</strong> improvement.
          </p>
          <p dir="rtl" style={URDU_FONT_STYLE} className={`${URDU_CLASS} text-xs bg-emerald-50/60 border border-emerald-100 rounded-lg p-3`}>
            کائزن کا مطلب چھوٹی مگر مسلسل بہتری ہے جس سے کام آسان، محفوظ، تیز، معیاری یا کم خرچ ہو جائے۔ ہر ملازم اپنا نیا آئیڈیا یا مکمل شدہ بہتری جمع کروا سکتا ہے۔
          </p>
        </div>

        <div className="bg-white border border-blue-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h3 className="text-sm font-extrabold text-blue-900 flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-blue-700" />
              <span>Way 1: Scan QR Code</span>
            </h3>
            <span className="text-[10px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded">
              No Login
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Scan the printed shopfloor QR poster using your phone camera. The quick submission form opens immediately with <strong>no password required</strong>.
          </p>
          <p dir="rtl" style={URDU_FONT_STYLE} className={`${URDU_CLASS} text-xs bg-blue-50/60 border border-blue-100 rounded-lg p-3`}>
            فیکٹری میں لگا کیو آر کوڈ اپنے موبائل کیمرے سے اسکین کریں۔ فارم فوراً کھل جائے گا — کسی پاس ورڈ کی ضرورت نہیں!
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <LogIn className="w-4 h-4 text-slate-700" />
              <span>Way 2: Portal Login</span>
            </h3>
            <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
              Track Status
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Open the portal link on mobile or PC, select your City, Factory & Section, and sign in to submit Kaizens, track approvals, view participation %, and download PDFs.
          </p>
          <p dir="rtl" style={URDU_FONT_STYLE} className={`${URDU_CLASS} text-xs bg-slate-50 border border-slate-200 rounded-lg p-3`}>
            پورٹل لنک کھولیں، اپنا شہر، فیکٹری اور سیکشن چُن کر لاگ ان کریں تاکہ کائزن جمع کروائیں، منظوری، ماہانہ شرکت (%) اور انعام دیکھ سکیں۔
          </p>
        </div>
      </div>

      {/* 6 Easy Steps to Submit a Kaizen */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              6 Easy Steps to Submit a Kaizen
            </h3>
            <p className="text-xs text-slate-500">Same simple flow for QR Code and Portal</p>
          </div>
          <p dir="rtl" style={URDU_FONT_STYLE} className="text-sm font-bold text-blue-700">
            کائزن جمع کروانے کے 6 آسان مراحل
          </p>
        </div>

        <div className="space-y-3">
          {SUBMISSION_STEPS.map((step) => (
            <div
              key={step.number}
              className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50/70"
            >
              <div className="flex items-start gap-3">
                <span className="w-7 h-7 rounded-full bg-blue-700 text-white font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">
                  {step.number}
                </span>
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">{step.enTitle}</h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{step.enBody}</p>
                </div>
              </div>
              <div
                dir="rtl"
                style={URDU_FONT_STYLE}
                className="md:border-r md:border-slate-200 md:pr-4 text-right space-y-1"
              >
                <h4 className="text-sm font-bold text-slate-900">{step.urTitle}</h4>
                <p className="text-xs text-slate-700 leading-[2.05]">{step.urBody}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-900">
            <Camera className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p>
              <strong>Photo Tip:</strong> Attach bright, clear <strong>Before & After</strong> photos. Clear pictures help the Committee approve faster and award higher scores.
            </p>
          </div>
          <p dir="rtl" style={URDU_FONT_STYLE} className="text-xs font-bold text-amber-900 text-right shrink-0">
            مشورہ: پہلے اور بعد کی صاف اور روشن تصویر لگائیں تاکہ جلد منظوری اور اچھے نمبر ملیں۔
          </p>
        </div>
      </div>

      {/* Department Login & First-Time Password Change */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-slate-800" />
              <span>Department Login & Password Change</span>
            </h3>
            <p className="text-xs text-slate-500">
              Default first-time password is <span className="font-mono font-bold text-slate-800">123</span> — update it to protect your section
            </p>
          </div>
          <p dir="rtl" style={URDU_FONT_STYLE} className="text-sm font-bold text-blue-700">
            لاگ ان اور پاس ورڈ تبدیل کرنے کا طریقہ
          </p>
        </div>

        <div className="space-y-3">
          {LOGIN_PASSWORD_STEPS.map((step) => (
            <div
              key={`lp-${step.number}`}
              className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50/70"
            >
              <div className="flex items-start gap-3">
                <span className="w-7 h-7 rounded-full bg-slate-900 text-white font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">
                  {step.number}
                </span>
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">{step.enTitle}</h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{step.enBody}</p>
                </div>
              </div>
              <div
                dir="rtl"
                style={URDU_FONT_STYLE}
                className="md:border-r md:border-slate-200 md:pr-4 text-right space-y-1"
              >
                <h4 className="text-sm font-bold text-slate-900">{step.urTitle}</h4>
                <p className="text-xs text-slate-700 leading-[2.05]">{step.urBody}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-red-900">
            <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <p>
              <strong>Important:</strong> Never change another department&apos;s password. Always verify your City, Factory & Section name first.
            </p>
          </div>
          <p dir="rtl" style={URDU_FONT_STYLE} className="text-xs font-bold text-red-900 text-right">
            اہم ہدایت: کسی دوسرے ڈیپارٹمنٹ کا پاس ورڈ ہرگز تبدیل نہ کریں۔
          </p>
        </div>
      </div>

      {/* Portal Sidebar Menu Quick Reference */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <LayoutDashboard className="w-4 h-4 text-emerald-700" />
            <span>Using the Portal & Sidebar Menu</span>
          </h3>
          <p dir="rtl" style={URDU_FONT_STYLE} className="text-sm font-bold text-emerald-700">
            پورٹل اور سائیڈ بار مینو کا استعمال
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PORTAL_NAVIGATION_ITEMS.map((item) => (
            <div key={item.number} className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-blue-800">
                  {item.number}. {item.enTitle}
                </h4>
                <span dir="rtl" style={URDU_FONT_STYLE} className="text-xs font-bold text-slate-800">
                  {item.urTitle}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{item.enBody}</p>
              <p dir="rtl" style={URDU_FONT_STYLE} className="text-xs text-slate-700 leading-[1.95] text-right pt-1 border-t border-slate-200/70">
                {item.urBody}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Participation Formula & Cash Rewards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Calculator className="w-4 h-4 text-blue-700" />
              <span>Participation Target ({MONTHLY_DEPT_KAIZEN_TARGET} / Month)</span>
            </h3>
            <span dir="rtl" style={URDU_FONT_STYLE} className="text-xs font-bold text-blue-700">
              شرکت کا حساب
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2 text-center text-xs font-extrabold tabular-nums">
            {[0, 1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className={`py-2.5 rounded-lg border ${
                  n === MONTHLY_DEPT_KAIZEN_TARGET
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : n > MONTHLY_DEPT_KAIZEN_TARGET
                    ? 'bg-blue-50 text-blue-800 border-blue-200'
                    : 'bg-slate-50 text-slate-800 border-slate-200'
                }`}
              >
                <span className="block text-[10px] opacity-80">{n} / {MONTHLY_DEPT_KAIZEN_TARGET}</span>
                <span>{Math.round((n / MONTHLY_DEPT_KAIZEN_TARGET) * 100)}%</span>
              </div>
            ))}
          </div>

          <div className="space-y-2.5 text-xs text-slate-600">
            <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-200">
              <p className="font-extrabold text-blue-900">Department Participation %</p>
              <p className="font-mono text-slate-800 mt-0.5">(Submitted Kaizens ÷ {MONTHLY_DEPT_KAIZEN_TARGET}) × 100</p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Anyone can submit more than {MONTHLY_DEPT_KAIZEN_TARGET} — participation increases accordingly (e.g., 3/{MONTHLY_DEPT_KAIZEN_TARGET} = <strong>150%</strong>, 4/{MONTHLY_DEPT_KAIZEN_TARGET} = <strong>200%</strong>).
              </p>
              <p dir="rtl" style={URDU_FONT_STYLE} className="text-right text-blue-950 mt-1 leading-[1.9]">
                ہر ڈیپارٹمنٹ کا ماہانہ ہدف 2 کائزن ہے۔ مثلاً 1 کائزن جمع ہو تو 1÷2 = 50%، 2 کائزن = 100% اور 3 کائزن = 150% شرکت۔
              </p>
            </div>
            <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200">
              <p className="font-extrabold text-emerald-900">Factory Overall Participation %</p>
              <p className="font-mono text-slate-800 mt-0.5">All Submitted Kaizens ÷ ({MONTHLY_DEPT_KAIZEN_TARGET} × No. of Depts) × 100</p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Example: Molty Foam (5 sections × {MONTHLY_DEPT_KAIZEN_TARGET} = 10 target). If 5 Kaizens submitted (incl. Pending &amp; Accepted) → 5 ÷ 10 = <strong>50.0%</strong>
              </p>
              <p dir="rtl" style={URDU_FONT_STYLE} className="text-right text-emerald-950 mt-1 leading-[1.9]">
                فیکٹری کی مجموعی شرکت = تمام جمع شدہ کائزن (بشمول پینڈنگ اور منظور شدہ) ÷ (2 × کل ڈیپارٹمنٹس)۔ مثلاً 5 سیکشن کا ہدف 10 ہے اور 5 کائزن جمع ہوں تو 50% شرکت۔
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-600" />
              <span>Monthly Cash Rewards (PKR)</span>
            </h3>
            <span dir="rtl" style={URDU_FONT_STYLE} className="text-xs font-bold text-emerald-700">
              ماہانہ نقد انعامات
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-lg bg-blue-50 border border-blue-200">
              <span className="font-bold text-slate-700 block">Accepted Idea</span>
              <span className="text-xl font-extrabold text-blue-700 tabular-nums">50 PKR</span>
              <span dir="rtl" style={URDU_FONT_STYLE} className="block text-right text-[11px] text-slate-700 mt-1">
                منظور شدہ آئیڈیا
              </span>
            </div>
            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200">
              <span className="font-bold text-slate-700 block">Accepted Implemented</span>
              <span className="text-xl font-extrabold text-emerald-700 tabular-nums">200 PKR</span>
              <span dir="rtl" style={URDU_FONT_STYLE} className="block text-right text-[11px] text-slate-700 mt-1">
                منظور شدہ مکمل کائزن
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
            <div className="p-3 rounded-lg bg-emerald-100/70 border border-emerald-300">
              <span className="font-extrabold text-emerald-900 block">1st Position</span>
              <span className="text-sm font-extrabold text-emerald-800 tabular-nums block mt-0.5">+1,300 PKR</span>
              <span className="text-[10px] text-emerald-700">Total 1,500</span>
            </div>
            <div className="p-3 rounded-lg bg-sky-100/70 border border-sky-300">
              <span className="font-extrabold text-sky-900 block">2nd Position</span>
              <span className="text-sm font-extrabold text-sky-800 tabular-nums block mt-0.5">+700 PKR</span>
              <span className="text-[10px] text-sky-700">Total 900</span>
            </div>
            <div className="p-3 rounded-lg bg-amber-100/70 border border-amber-300">
              <span className="font-extrabold text-amber-900 block">3rd Position</span>
              <span className="text-sm font-extrabold text-amber-800 tabular-nums block mt-0.5">+500 PKR</span>
              <span className="text-[10px] text-amber-700">Total 700</span>
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            Top 3 positions are selected every month independently for each Location & Factory using the 7 weighted evaluation criteria (rating 1 to 3).
          </p>

          <button
            type="button"
            onClick={handleDownload}
            disabled={isDownloading}
            className="w-full py-2.5 bg-slate-900 hover:bg-blue-800 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            <FileDown className="w-4 h-4" />
            <span>{isDownloading ? 'Generating 4-Page PDF...' : 'Download Full Printable PDF Guide (EN / اردو)'}</span>
          </button>
        </div>
      </div>

      <div className="pt-2">
        <TrademarkStamp />
      </div>
    </div>
  );
};

export default UserGuideView;
