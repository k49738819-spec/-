import {useState} from 'react';
import {
  Download,
  Smartphone,
  ShieldCheck,
  Trash2,
  ChevronDown,
  ChevronUp,
  History,
  Terminal,
  CheckCircle2,
  Package,
} from 'lucide-react';
import type {RiskPrefill, SavedAnalysis} from '@/src/types/trading';
import {usePWAInstall} from '@/src/hooks/usePWAInstall';
import {SignalCard} from '@/src/components/SignalCard';

interface HistoryAndAppViewProps {
  history: SavedAnalysis[];
  onDeleteAnalysis: (id: string) => void;
  onClearHistory: () => void;
  onSendToRiskCalculator: (prefill: RiskPrefill) => void;
}

const SIGNAL_LABEL = {
  BUY: {text: 'شراء', color: 'text-emerald-400'},
  SELL: {text: 'بيع', color: 'text-red-400'},
  WAIT: {text: 'انتظار', color: 'text-amber-400'},
} as const;

export function HistoryAndAppView({
  history,
  onDeleteAnalysis,
  onClearHistory,
  onSendToRiskCalculator,
}: HistoryAndAppViewProps) {
  const {isInstallable, isInstalled, isIOS, isAndroid, install} = usePWAInstall();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showApkGuide, setShowApkGuide] = useState(true);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#F1F5F9] sm:text-2xl">
          سجل التحليلات وتثبيت تطبيق Android
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          راجع تحليلاتك السابقة المحفوظة على جهازك وثبّت «مفتاح تداول» كتطبيق مستقل على هاتفك.
        </p>
      </div>

      {/* Android PWA Install Section */}
      <section className="rounded-2xl border border-[#D4AF37]/35 bg-[#0E1626] p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37]">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#F1F5F9]">تثبيت التطبيق على الهاتف (PWA)</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {isInstalled
                  ? 'التطبيق مثبت ويعمل حالياً بوضع التطبيق المستقل على جهازك.'
                  : isInstallable
                    ? 'متصفحك يدعم التثبيت المباشر بنقرة واحدة مع أيقونة مفتاح تداول الذهبية.'
                    : isIOS
                      ? 'على iPhone / iPad: اضغط زر المشاركة في Safari ثم «إضافة إلى الشاشة الرئيسية».'
                      : isAndroid
                        ? 'على Android Chrome: اضغط قائمة النقاط الثلاث (⋮) بالأعلى ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».'
                        : 'يمكنك تثبيت التطبيق من متصفح Chrome أو Edge على الهاتف أو الحاسوب بالضغط على أيقونة التثبيت في شريط العنوان.'}
              </p>
            </div>
          </div>

          {isInstalled ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              مثبت بالفعل
            </span>
          ) : (
            isInstallable && (
              <button
                type="button"
                onClick={() => void install()}
                className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-sm font-bold text-[#070B14] transition-colors hover:bg-[#E5C158] cursor-pointer whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                تثبيت الآن
              </button>
            )
          )}
        </div>

        {/* APK Build Guide Toggle */}
        <div className="mt-4 border-t border-[#1E2D47] pt-4">
          <button
            type="button"
            onClick={() => setShowApkGuide((v) => !v)}
            className="flex w-full items-center justify-between gap-2 text-right text-sm font-semibold text-[#F4D97B] cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Package className="h-4 w-4" />
              دليل إنشاء ملف APK لأجهزة Android (PWABuilder / Bubblewrap)
            </span>
            {showApkGuide ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {showApkGuide && (
            <div className="mt-4 grid grid-cols-1 gap-4 text-xs leading-relaxed text-slate-300 md:grid-cols-2">
              <div className="rounded-xl border border-[#1E2D47] bg-[#070B14] p-4">
                <h3 className="font-bold text-slate-100">الطريقة 1: PWABuilder (الأسهل دون برمجة)</h3>
                <ol className="mt-2.5 list-decimal space-y-1.5 pr-4 text-slate-300">
                  <li>انشر التطبيق أولاً للحصول على رابط HTTPS عام (مثل الرابط المنشور).</li>
                  <li>افتح موقع <span className="font-mono text-[#F4D97B]" dir="ltr">pwabuilder.com</span> وأدخل رابط التطبيق.</li>
                  <li>تحقق من اكتمال ملف Manifest والأيقونات (192x192 و512x512 وMaskable).</li>
                  <li>اختر <strong>Package For Stores ← Android</strong> ثم حمّل حزمة <strong>APK / AAB</strong> الموقعة.</li>
                  <li>انقل ملف الـ APK لهاتف Android وفعّل التثبيت من المصدر لتشغيله مباشرة.</li>
                </ol>
              </div>

              <div className="rounded-xl border border-[#1E2D47] bg-[#070B14] p-4">
                <div className="flex items-center gap-2">
                  <Terminal className="h-4 w-4 text-[#D4AF37]" />
                  <h3 className="font-bold text-slate-100">الطريقة 2: Bubblewrap (TWA عبر سطر الأوامر)</h3>
                </div>
                <pre
                  dir="ltr"
                  className="mt-2.5 overflow-x-auto rounded-lg border border-[#1E2D47] bg-[#0A101D] p-3 font-mono text-[11px] leading-relaxed text-slate-200"
                >
{`npm install -g @bubblewrap/cli
bubblewrap init --manifest=https://YOUR_DOMAIN/manifest.webmanifest
bubblewrap build`}
                </pre>
                <p className="mt-2 text-[11px] text-slate-400">
                  ينتج الأمر ملف <span className="font-mono text-slate-200">app-release-signed.apk</span> جاهزاً للتثبيت مع صلاحية الكاميرا عبر Chrome Trusted Web Activity.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Saved AI Analyses History */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-[#D4AF37]" />
            <h2 className="text-base font-bold text-[#F1F5F9]">
              سجل تحليلات الصور ({history.length})
            </h2>
          </div>

          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-500/30 px-3 text-xs text-red-400 hover:bg-red-500/10 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              مسح السجل
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="rounded-2xl border border-[#1E2D47] bg-[#0E1626] p-8 text-center">
            <p className="text-sm font-semibold text-slate-200">لا توجد تحليلات محفوظة بعد</p>
            <p className="mt-1 text-xs text-slate-400">
              عند تحليل أي لقطة شارت من تبويب «التحليل الذكي»، سيتم حفظ النتيجة هنا للرجوع إليها لاحقاً.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {history.map((item) => {
              const sig = SIGNAL_LABEL[item.result.signal] ?? SIGNAL_LABEL.WAIT;
              const isOpen = expandedId === item.id;
              return (
                <article
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-[#1E2D47] bg-[#0E1626]"
                >
                  <div className="flex items-center gap-3 p-3.5">
                    {item.thumbnailDataUrl && (
                      <img
                        src={item.thumbnailDataUrl}
                        alt={`لقطة شارت ${item.symbol}`}
                        className="h-14 w-16 shrink-0 rounded-lg border border-[#1E2D47] object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span className="font-mono font-bold text-white" dir="ltr">
                          {item.symbol}
                        </span>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="text-slate-400" dir="ltr">{item.timeframe}</span>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className={`font-bold ${sig.color}`}>{sig.text}</span>
                      </div>
                      <p className="mt-1 truncate text-xs text-slate-300">
                        {item.result.summaryArabic}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {new Date(item.createdAt).toLocaleString('ar-EG')}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? null : item.id)}
                        className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#1E2D47] text-slate-300 hover:bg-[#131E33] cursor-pointer"
                        aria-label={isOpen ? 'إخفاء التفاصيل' : 'عرض التفاصيل'}
                      >
                        {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAnalysis(item.id)}
                        className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-red-500/25 text-red-400 hover:bg-red-500/10 cursor-pointer"
                        aria-label="حذف التحليل"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-[#1E2D47] bg-[#070B14]/60 p-4">
                      <SignalCard
                        result={item.result}
                        symbolFallback={item.symbol}
                        timeframeFallback={item.timeframe}
                        analyzedAt={item.createdAt}
                        onSendToRiskCalculator={onSendToRiskCalculator}
                      />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Safety Commitment */}
      <section className="rounded-2xl border border-[#1E2D47] bg-[#0E1626] p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#D4AF37]" />
          <h2 className="text-base font-bold text-[#F1F5F9]">سياسة الأمان والشفافية</h2>
        </div>
        <ul className="mt-3 grid grid-cols-1 gap-2.5 text-xs leading-relaxed text-slate-300 sm:grid-cols-2">
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4AF37]" />
            <span>لا ينفّذ التطبيق أي صفقات تلقائياً ولا يتصل بحسابك في XM.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4AF37]" />
            <span>لا يعد بأي أرباح ولا يعرض نسب نجاح وهمية مضمونة.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4AF37]" />
            <span>لا يختلق أسعاراً حية عند انقطاع الاتصال أو غموض لقطة الشاشة.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4AF37]" />
            <span>تبقى جميع مفاتيح الذكاء الاصطناعي على الخادم فقط دون أي تخزين في المتصفح.</span>
          </li>
        </ul>
      </section>
    </div>
  );
}
