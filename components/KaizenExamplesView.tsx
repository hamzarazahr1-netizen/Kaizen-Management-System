import React, { useState } from 'react';
import {
  Lightbulb,
  ArrowRight,
  CheckCircle2,
  XCircle,
  ZoomIn,
  X,
  Wrench,
  ShieldCheck,
  Package,
  Home,
  Palette,
  Ruler,
  ClipboardCheck
} from 'lucide-react';
import { AppTab, User } from '../types';
import TrademarkStamp from './TrademarkStamp';

interface KaizenExamplesViewProps {
  user: User;
  onNavigateTab?: (tab: AppTab) => void;
}

interface VisualKaizenExample {
  id: string;
  badge: string;
  category: 'factory' | 'daily';
  title: string;
  titleUrdu: string;
  applicableTo: string;
  beforeImg: string;
  afterImg: string;
  beforeEn: string;
  beforeUr: string;
  afterEn: string;
  afterUr: string;
  benefitEn: string;
  benefitUr: string;
  impactTags: string[];
  icon: React.FC<{ className?: string }>;
}

interface RoutineKaizenExample {
  id: string;
  badge: string;
  category: 'factory' | 'daily';
  title: string;
  titleUrdu: string;
  applicableTo: string;
  beforeEn: string;
  beforeUr: string;
  afterEn: string;
  afterUr: string;
  benefitEn: string;
  icon: React.FC<{ className?: string }>;
}

const VISUAL_FACTORY_EXAMPLES: VisualKaizenExample[] = [
  {
    id: 'shadow-board',
    badge: 'Factory Example #1 · 5S',
    category: 'factory',
    title: 'Tool Shadow Board & Organized Workbench',
    titleUrdu: 'اوزاروں کا شیڈو بورڈ اور صاف ورک بینچ',
    applicableTo: 'Weldshop · Maintenance · Furniture · Chair · Foam Utility',
    beforeImg: '/assets/examples/tools-before.jpg',
    afterImg: '/assets/examples/tools-after.jpg',
    beforeEn: 'Wrenches, hammers, bolts, and power cords were scattered on a dusty bench. Operators wasted 10–15 minutes every shift searching for the right tool.',
    beforeUr: 'پانے، ہتھوڑے اور بولٹ میز پر بکھرے رہتے تھے، جس سے اوزار ڈھونڈنے میں ہر شفٹ 10 سے 15 منٹ ضائع ہوتے تھے۔',
    afterEn: 'Mounted a simple pegboard with tool outlines and small bolt bins underneath. Every tool now has one fixed home and missing tools are visible immediately.',
    afterUr: 'دیوار پر سادہ بورڈ لگا کر ہر اوزار کی جگہ مقرر کی اور نیچے بولٹ کے چھوٹے ڈبے رکھے۔ اب ہر چیز فوراً مل جاتی ہے۔',
    benefitEn: 'Faster changeovers, zero lost tools, safer & cleaner workstation.',
    benefitUr: 'وقت کی بچت، اوزار گم نہیں ہوتے اور کام کی جگہ محفوظ رہتی ہے۔',
    impactTags: ['Productivity', 'Safety', 'Cost Saving'],
    icon: Wrench
  },
  {
    id: 'safe-walkway',
    badge: 'Factory Example #2 · Safety',
    category: 'factory',
    title: 'Yellow Floor Marking & Safe Pedestrian Walkway',
    titleUrdu: 'فرش پر پیلی لائن اور محفوظ پیدل راستہ',
    applicableTo: 'All Factories · FG Store · RM Store · Logistic · Foam Section',
    beforeImg: '/assets/examples/walkway-before.jpg',
    afterImg: '/assets/examples/walkway-after.jpg',
    beforeEn: 'Pallets, cartons, and foam rolls blocked the aisle with no floor markings. Workers and trolleys had to squeeze past clutter, risking trips and collisions.',
    beforeUr: 'پیلٹ، کارٹن اور فوم رول راستے میں رکھے ہوتے تھے جس سے ٹکرانے اور گرنے کا خطرہ رہتا تھا۔',
    afterEn: 'Painted a bright green pedestrian lane with yellow storage boundaries. All stock stays strictly inside the marked storage boxes behind the line.',
    afterUr: 'راستے پر سبز اور اسٹوریج کے لیے پیلی لائن لگائی گئی۔ اب تمام سامان صرف نشان زدہ جگہ پر رکھا جاتا ہے۔',
    benefitEn: 'Zero blocked aisles, clear emergency exit, smoother trolley movement.',
    benefitUr: 'حادثات سے بچاؤ، صاف ایمرجنسی راستہ اور ٹرالی کی آسان آمدورفت۔',
    impactTags: ['Safety', 'Delivery', 'Quality'],
    icon: ShieldCheck
  },
  {
    id: 'material-racking',
    badge: 'Factory Example #3 · Storage',
    category: 'factory',
    title: 'Sorted Fabric, Foam & Hardware Racking',
    titleUrdu: 'کپڑے، فوم اور ہارڈویئر کی ترتیب وار ریکنگ',
    applicableTo: 'RM Store · Chair Store · Foam · Spring · Uncover · Accessories',
    beforeImg: '/assets/examples/storage-before.jpg',
    afterImg: '/assets/examples/storage-after.jpg',
    beforeEn: 'Upholstery fabric rolls, foam sheets, and hardware boxes leaned on the floor in mixed piles. Items got damaged, dusty, and hard to issue quickly.',
    beforeUr: 'کپڑے کے رول، فوم شیٹ اور ڈبے زمین پر بغیر ترتیب کے پڑے تھے، جس سے مال خراب اور ڈھونڈنا مشکل ہوتا تھا۔',
    afterEn: 'Sorted items into vertical racks, stacked foam sheets flat by grade, and placed small hardware in color-coded labeled plastic bins.',
    afterUr: 'ہر قسم کے مال کو الگ ریک، فوم کو فلیٹ اسٹیک اور چھوٹے پرزوں کو لیبل والے رنگین ڈبوں میں رکھا گیا۔',
    benefitEn: 'Easy counting, less material damage, quick FIFO picking for production.',
    benefitUr: 'اسٹاک گنتی آسان، نقصان کم اور پروڈکشن کو فوراً مال فراہم۔',
    impactTags: ['Quality', 'Cost Saving', 'Delivery'],
    icon: Package
  }
];

const ROUTINE_EXAMPLES: RoutineKaizenExample[] = [
  {
    id: 'daily-keys',
    badge: 'Daily Life Example',
    category: 'daily',
    title: 'Simple Key & Charger Hook at Home / Office',
    titleUrdu: 'روزمرہ زندگی کی مثال: چابیوں اور چارجر کا ہک',
    applicableTo: 'Easy Daily-Life Analogy for Everyone',
    beforeEn: 'Searching for bike keys, phone charger, or TV remote every morning and getting delayed.',
    beforeUr: 'ہر صبح چابیاں، موبائل چارجر یا ریموٹ ڈھونڈنے میں وقت ضائع اور دیر ہونا۔',
    afterEn: 'Place one small Rs. 50 wall hook near the door and always hang keys there. Zero searching forever!',
    afterUr: 'دروازے کے پاس ایک چھوٹا ہک لگا کر چابیاں ہمیشہ وہیں لٹکائیں۔ ڈھونڈنے کی پریشانی ختم!',
    benefitEn: 'That tiny habit is Kaizen — small, low-cost, everyday improvement.',
    icon: Home
  },
  {
    id: 'color-bins',
    badge: 'Factory Routine #4',
    category: 'factory',
    title: 'Color-Coded Labels for Foam Grades & Polish Cans',
    titleUrdu: 'فوم گریڈ اور پالش ڈبوں کے لیے رنگین لیبل',
    applicableTo: 'Foam · Spring · Rebound · Polish · Accessories',
    beforeEn: 'Similar-looking foam sheets or paint/polish tins were kept together, causing operators to pick the wrong grade by mistake.',
    beforeUr: 'ایک جیسے دکھنے والے فوم یا پالش کے ڈبے ساتھ ہونے کی وجہ سے غلط مال استعمال ہو جاتا تھا۔',
    afterEn: 'Put bold colored tape/stickers (e.g., Blue = Grade A, Yellow = Grade B) on shelves and containers.',
    afterUr: 'ہر گریڈ کے شیلف اور ڈبے پر الگ رنگ کا ٹیپ اور نام کا اسٹیکر لگایا۔',
    benefitEn: 'Prevents mixing mistakes, reduces rework, and helps new workers pick correctly on day one.',
    icon: Palette
  },
  {
    id: 'stopper-jig',
    badge: 'Factory Routine #5',
    category: 'factory',
    title: 'Fixed Stopper Guide for Repeated Cutting / Welding',
    titleUrdu: 'کٹنگ اور ویلڈنگ میں ناپ کی جگہ سادہ اسٹاپر',
    applicableTo: 'Weldshop · Carpentry · Furniture · Chair · Foam Cutting',
    beforeEn: 'Workers measured every pipe, wooden strip, or foam block separately with a measuring tape — slow and prone to 2–5mm errors.',
    beforeUr: 'کاریگر ہر پیس کو بار بار انچی ٹیپ سے ناپتا تھا جس میں وقت لگتا اور پیمائش میں فرق آ جاتا تھا۔',
    afterEn: 'Clamped a simple scrap-metal stopper block at the exact length on the table. Just slide, touch the stopper, and cut/weld!',
    afterUr: 'ٹیبل پر ایک سادہ اسٹاپر لگا دیا۔ اب پیس کو اسٹاپر سے لگا کر فوراً درست ناپ میں کاٹ یا ویلڈ کریں۔',
    benefitEn: 'Saves seconds per piece and keeps every unit uniform without rework.',
    icon: Ruler
  },
  {
    id: 'pen-lanyard',
    badge: 'Factory Routine #6',
    category: 'factory',
    title: 'Tethered Pen & Checklist Board at Inspection Desk',
    titleUrdu: 'کوالٹی اور پیکنگ ڈیسک پر بندھا ہوا قلم اور چیک لسٹ',
    applicableTo: 'Quality · Packing · PPMC · Admin · HSE',
    beforeEn: 'Inspection pen and marker kept disappearing, delaying shift logs and dispatch slips.',
    beforeUr: 'چیکنگ پوائنٹ سے قلم اور مارکر بار بار غائب ہو جاتے تھے جس سے ریکارڈ لکھنے میں دیر ہوتی تھی۔',
    afterEn: 'Tied the pen to the clipboard with a thin cord and hung the board on the machine side at eye level.',
    afterUr: 'قلم کو دھاگے سے کلپ بورڈ کے ساتھ باندھ کر مشین کے سائیڈ پر لگا دیا۔',
    benefitEn: 'Zero interruptions during checking, 100% timely shift entries.',
    icon: ClipboardCheck
  }
];

const KaizenExamplesView: React.FC<KaizenExamplesViewProps> = ({ user, onNavigateTab }) => {
  const [filter, setFilter] = useState<'all' | 'photo' | 'factory' | 'daily'>('all');
  const [zoomed, setZoomed] = useState<{ src: string; caption: string } | null>(null);

  const visibleVisuals = VISUAL_FACTORY_EXAMPLES.filter((item) => {
    if (filter === 'all' || filter === 'photo') return true;
    return item.category === filter;
  });

  const visibleRoutines = ROUTINE_EXAMPLES.filter((item) => {
    if (filter === 'photo') return false;
    if (filter === 'all') return true;
    return item.category === filter;
  });

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Intro Hero Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white rounded-2xl p-6 md:p-7 border border-slate-800 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-[11px] font-bold uppercase tracking-wider">
              <Lightbulb className="w-3.5 h-3.5" />
              <span>Simple Kaizen Guide · کائزن کی آسان مثالیں</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
              What is Kaizen? <span className="text-blue-300 font-semibold">— Small Daily Improvements</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              Kaizen does <strong>not</strong> require big money or machines. Any simple{' '}
              <strong>Before &rarr; After</strong> change that saves time, prevents mistakes, keeps your area clean,
              or makes work safer counts as a Kaizen!
            </p>
            <p
              dir="rtl"
              className="text-sm text-emerald-200 font-medium leading-loose text-right lg:text-left pt-0.5"
            >
              کائزن کے لیے بڑے بجٹ کی ضرورت نہیں۔ کوئی بھی چھوٹی تبدیلی (پہلے اور بعد میں) جو کام کو آسان، محفوظ، تیز یا صاف بنائے، وہ کائزن ہے۔
            </p>
          </div>

          {user.role === 'DEPARTMENT' && onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('submit')}
              className="px-5 py-3 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold uppercase tracking-wider rounded-xl transition-colors flex items-center justify-center gap-2 shrink-0 shadow-sm self-start lg:self-center"
            >
              <span>Submit Your Own Kaizen</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All Examples (7)' },
            { id: 'photo', label: 'Factory Photo Examples (3)' },
            { id: 'factory', label: 'All Factory Examples (6)' },
            { id: 'daily', label: 'Daily Life Analogy (1)' }
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id as typeof filter)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                filter === btn.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Photorealistic Factory Before & After Examples */}
      {visibleVisuals.length > 0 && (
        <div className="space-y-5">
          {visibleVisuals.map((ex) => {
            const Icon = ex.icon;
            return (
              <div
                key={ex.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs"
              >
                <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-blue-700 text-white shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700">
                        {ex.badge}
                      </span>
                      <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                        {ex.title}
                      </h3>
                      <p dir="rtl" className="text-xs font-semibold text-slate-600 mt-0.5 text-left">
                        {ex.titleUrdu}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 sm:justify-end">
                    {ex.impactTags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Before / After Photo Pair */}
                <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* BEFORE */}
                  <div className="border border-red-200 rounded-xl overflow-hidden bg-red-50/30 flex flex-col">
                    <div className="bg-red-600 text-white px-4 py-2 flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                        <XCircle className="w-3.5 h-3.5" />
                        <span>BEFORE · پہلے (Problem)</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setZoomed({
                            src: ex.beforeImg,
                            caption: `BEFORE — ${ex.title}`
                          })
                        }
                        className="text-[11px] font-bold text-red-100 hover:text-white flex items-center gap-1"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                        <span>Zoom</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setZoomed({
                          src: ex.beforeImg,
                          caption: `BEFORE — ${ex.title}`
                        })
                      }
                      className="block w-full aspect-[4/3] overflow-hidden bg-slate-200 group"
                    >
                      <img
                        src={ex.beforeImg}
                        alt={`Before: ${ex.title}`}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        referrerPolicy="no-referrer"
                      />
                    </button>
                    <div className="p-4 space-y-2 flex-1">
                      <p className="text-xs text-slate-800 leading-relaxed font-medium">{ex.beforeEn}</p>
                      <p dir="rtl" className="text-xs text-slate-600 leading-loose text-right">
                        {ex.beforeUr}
                      </p>
                    </div>
                  </div>

                  {/* AFTER */}
                  <div className="border border-emerald-200 rounded-xl overflow-hidden bg-emerald-50/30 flex flex-col">
                    <div className="bg-emerald-600 text-white px-4 py-2 flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>AFTER · بعد میں (Improvement)</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setZoomed({
                            src: ex.afterImg,
                            caption: `AFTER — ${ex.title}`
                          })
                        }
                        className="text-[11px] font-bold text-emerald-100 hover:text-white flex items-center gap-1"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                        <span>Zoom</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setZoomed({
                          src: ex.afterImg,
                          caption: `AFTER — ${ex.title}`
                        })
                      }
                      className="block w-full aspect-[4/3] overflow-hidden bg-slate-200 group"
                    >
                      <img
                        src={ex.afterImg}
                        alt={`After: ${ex.title}`}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        referrerPolicy="no-referrer"
                      />
                    </button>
                    <div className="p-4 space-y-2 flex-1">
                      <p className="text-xs text-slate-800 leading-relaxed font-medium">{ex.afterEn}</p>
                      <p dir="rtl" className="text-xs text-slate-600 leading-loose text-right">
                        {ex.afterUr}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Result Strip */}
                <div className="px-5 py-3 bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <p>
                    <strong className="text-emerald-400">Result / Benefit:</strong> {ex.benefitEn}
                  </p>
                  <p dir="rtl" className="text-slate-300 text-right shrink-0">
                    {ex.benefitUr}
                  </p>
                </div>
                <div className="px-5 py-2 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500">
                  <strong>Relevant Sections:</strong> {ex.applicableTo}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Additional Daily Routine & Factory Text Examples */}
      {visibleRoutines.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
              More Simple Daily-Life &amp; Shopfloor Before / After Ideas
            </h3>
            <span className="text-xs text-slate-500 font-semibold">
              {visibleRoutines.length} Quick Ideas
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {visibleRoutines.map((ex) => {
              const Icon = ex.icon;
              return (
                <div
                  key={ex.id}
                  className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col"
                >
                  <div className="px-4 py-3.5 border-b border-slate-100 flex items-start gap-3 bg-slate-50/70">
                    <div
                      className={`p-2 rounded-lg text-white shrink-0 ${
                        ex.category === 'daily' ? 'bg-amber-600' : 'bg-slate-900'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700">
                        {ex.badge}
                      </span>
                      <h4 className="text-sm font-extrabold text-slate-900 leading-snug">
                        {ex.title}
                      </h4>
                      <p dir="rtl" className="text-[11px] font-semibold text-slate-600 text-left mt-0.5">
                        {ex.titleUrdu}
                      </p>
                    </div>
                  </div>

                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                    <div className="rounded-lg bg-red-50/70 border border-red-200 p-3 space-y-1.5">
                      <span className="text-[10px] font-extrabold uppercase text-red-700 flex items-center gap-1">
                        <XCircle className="w-3 h-3" />
                        Before · پہلے
                      </span>
                      <p className="text-xs text-slate-800 leading-relaxed">{ex.beforeEn}</p>
                      <p dir="rtl" className="text-[11px] text-slate-600 leading-relaxed text-right">
                        {ex.beforeUr}
                      </p>
                    </div>
                    <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 p-3 space-y-1.5">
                      <span className="text-[10px] font-extrabold uppercase text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        After · بعد میں
                      </span>
                      <p className="text-xs text-slate-800 leading-relaxed">{ex.afterEn}</p>
                      <p dir="rtl" className="text-[11px] text-slate-600 leading-relaxed text-right">
                        {ex.afterUr}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-700 flex flex-wrap justify-between gap-2">
                    <span>
                      <strong className="text-emerald-700">Benefit:</strong> {ex.benefitEn}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Simple 3-Step Tip */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 text-xs text-blue-950">
          <p className="font-extrabold text-sm">How to capture your Kaizen in 30 seconds:</p>
          <p>
            1. Take a quick <strong>Before</strong> photo of the problem &rarr; 2. Apply your simple fix &rarr; 3. Take an{' '}
            <strong>After</strong> photo and submit via the QR code or <strong>Submit Kaizen</strong> tab!
          </p>
        </div>
        {user.role === 'DEPARTMENT' && onNavigateTab && (
          <button
            type="button"
            onClick={() => onNavigateTab('submit')}
            className="px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Open Submit Form &rarr;
          </button>
        )}
      </div>

      {/* Image Zoom Modal */}
      {zoomed && (
        <div
          className="fixed inset-0 z-[260] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomed(null)}
        >
          <div
            className="bg-white rounded-2xl overflow-hidden max-w-4xl w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <p className="text-sm font-extrabold text-slate-900">{zoomed.caption}</p>
              <button
                type="button"
                onClick={() => setZoomed(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                aria-label="Close zoom preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center max-h-[75vh] overflow-hidden">
              <img
                src={zoomed.src}
                alt={zoomed.caption}
                className="max-h-[75vh] w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </div>
      )}

      <div className="pt-2">
        <TrademarkStamp />
      </div>
    </div>
  );
};

export default KaizenExamplesView;
