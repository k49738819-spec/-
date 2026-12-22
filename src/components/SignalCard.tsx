import {
  TrendingUp,
  TrendingDown,
  PauseCircle,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  MinusCircle,
  EyeOff,
  Calculator,
  ShieldAlert,
} from 'lucide-react';
import type {ChartAnalysisResult, IndicatorStance, RiskPrefill} from '@/src/types/trading';
import {extractNumericPrice} from '@/src/data/markets';

interface SignalCardProps {
  result: ChartAnalysisResult;
  symbolFallback: string;
  timeframeFallback: string;
  analyzedAt?: string;
  onSendToRiskCalculator?: (prefill: RiskPrefill) => void;
}

const SIGNAL_META = {
  BUY: {
    label: 'شراء (BUY)',
    icon: TrendingUp,
    containerClass: 'border-emerald-500/40 bg-emerald-500/10',
    textClass: 'text-emerald-400',
  },
  SELL: {
    label: 'بيع (SELL)',
    icon: TrendingDown,
    containerClass: 'border-red-500/40 bg-red-500/10',
    textClass: 'text-red-400',
  },
  WAIT: {
    label: 'انتظار (WAIT)',
    icon: PauseCircle,
    containerClass: 'border-amber-500/40 bg-amber-500/10',
    textClass: 'text-amber-400',
  },
} as const;

const TREND_LABEL = {
  bullish: 'اتجاه صاعد',
  bearish: 'اتجاه هابط',
  sideways: 'اتجاه عرضي / تذبذب',
  unclear: 'اتجاه غير واضح',
} as const;

const VISIBILITY_LABEL = {
  clear: 'محور الأسعار واضح',
  partial: 'محور الأسعار واضح جزئياً',
  unreadable: 'محور الأسعار غير واضح — لم يتم اقتراح أسعار',
} as const;

function getStanceDisplay(stance: IndicatorStance) {
  switch (stance) {
    case 'bullish':
      return {label: 'داعم للصعود', icon: CheckCircle2, color: 'text-emerald-400'};
    case 'bearish':
      return {label: 'داعم للهبوط', icon: XCircle, color: 'text-red-400'};
    case 'neutral':
      return {label: 'حيادي', icon: MinusCircle, color: 'text-amber-400'};
    default:
      return {label: 'غير ظاهر بالصورة', icon: EyeOff, color: 'text-slate-500'};
  }
}

export function SignalCard({
  result,
  symbolFallback,
  timeframeFallback,
  analyzedAt,
  onSendToRiskCalculator,
}: SignalCardProps) {
  const meta = SIGNAL_META[result.signal] ?? SIGNAL_META.WAIT;
  const SignalIcon = meta.icon;

  const visibleChecks = result.indicatorChecks.filter((c) => c.stance !== 'not_visible');
  const bullishCount = visibleChecks.filter((c) => c.stance === 'bullish').length;
  const bearishCount = visibleChecks.filter((c) => c.stance === 'bearish').length;
  const neutralCount = visibleChecks.filter((c) => c.stance === 'neutral').length;
  const totalVisible = visibleChecks.length || 1;

  const entryNum = extractNumericPrice(result.entryPrice);
  const slNum = extractNumericPrice(result.stopLoss);
  const canSendToRisk =
    Boolean(onSendToRiskCalculator) &&
    result.signal !== 'WAIT' &&
    Boolean(entryNum) &&
    Boolean(slNum);

  const formattedTime = analyzedAt
    ? new Date(analyzedAt).toLocaleString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
        day: 'numeric',
        month: 'short',
      })
    : null;

  return (
    <div className="space-y-4">
      {/* Primary Verdict Banner */}
      <div className={`rounded-2xl border p-5 ${meta.containerClass}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-current/30 bg-[#070B14]/60 ${meta.textClass}`}>
              <SignalIcon className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-slate-300">
                <span className="font-mono font-semibold text-white" dir="ltr">
                  {result.detectedSymbol || symbolFallback}
                </span>
                <span className="mx-1.5 text-slate-500" aria-hidden="true">·</span>
                <span dir="ltr">{result.detectedTimeframe || timeframeFallback}</span>
                {formattedTime && (
                  <>
                    <span className="mx-1.5 text-slate-500" aria-hidden="true">·</span>
                    <span>{formattedTime}</span>
                  </>
                )}
              </p>
              <h2 className={`mt-0.5 text-2xl font-bold ${meta.textClass}`}>{meta.label}</h2>
            </div>
          </div>

          <div className="text-right text-xs text-slate-300">
            <p className="font-semibold text-slate-100">{TREND_LABEL[result.trendDirection]}</p>
            <p className="mt-0.5 text-slate-400">{VISIBILITY_LABEL[result.priceVisibility]}</p>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-100">{result.summaryArabic}</p>

        {!result.isClearChart && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/35 bg-[#070B14]/70 p-3 text-xs text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{result.chartQualityNote || 'الصورة غير واضحة بما يكفي لقراءة موثوقة. التزم بالانتظار والتقط صورة أوضح للشموع ومحور الأسعار.'}</span>
          </div>
        )}
      </div>

      {/* Trade Levels Grid (Never Invented) */}
      <div className="rounded-2xl border border-[#1E2D47] bg-[#0E1626] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#F1F5F9]">المستويات المستخرجة من الصورة</h3>
            <p className="mt-0.5 text-xs text-slate-400">{result.chartQualityNote}</p>
          </div>

          {canSendToRisk && onSendToRiskCalculator && (
            <button
              type="button"
              onClick={() =>
                onSendToRiskCalculator({
                  symbol: result.detectedSymbol || symbolFallback,
                  direction: result.signal === 'SELL' ? 'SELL' : 'BUY',
                  entryPrice: entryNum,
                  stopLoss: slNum,
                  tp1: extractNumericPrice(result.tp1) || undefined,
                  tp2: extractNumericPrice(result.tp2) || undefined,
                  tp3: extractNumericPrice(result.tp3) || undefined,
                })
              }
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#070B14] transition-colors hover:bg-[#E5C158] cursor-pointer whitespace-nowrap"
            >
              <Calculator className="h-4 w-4" />
              إرسال إلى حاسبة المخاطر
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            {label: 'سعر الدخول المقترح', value: result.entryPrice, color: 'text-[#F4D97B]'},
            {label: 'وقف الخسارة (SL)', value: result.stopLoss, color: 'text-red-400'},
            {label: 'الهدف الأول (TP1)', value: result.tp1, color: 'text-emerald-400'},
            {label: 'الهدف الثاني (TP2)', value: result.tp2, color: 'text-emerald-400'},
            {label: 'الهدف الثالث (TP3)', value: result.tp3, color: 'text-emerald-400'},
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-[#1E2D47] bg-[#070B14] p-3"
            >
              <span className="block text-[11px] text-slate-400">{item.label}</span>
              <span
                className={`mt-1 block font-mono text-sm font-semibold tabular-nums ${
                  item.value ? item.color : 'text-slate-500 font-sans text-xs'
                }`}
                dir={item.value ? 'ltr' : 'rtl'}
              >
                {item.value || 'غير واضح بالصورة'}
              </span>
            </div>
          ))}
        </div>

        {/* Support & Resistance + Patterns */}
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#1E2D47] pt-4 sm:grid-cols-3">
          <div>
            <h4 className="text-xs font-semibold text-emerald-400">مستويات الدعم المرئية</h4>
            {result.supportLevels.length > 0 ? (
              <p className="mt-1.5 font-mono text-sm text-slate-200 tabular-nums" dir="ltr">
                {result.supportLevels.join('  ·  ')}
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500">غير محددة بوضوح في الصورة</p>
            )}
          </div>
          <div>
            <h4 className="text-xs font-semibold text-red-400">مستويات المقاومة المرئية</h4>
            {result.resistanceLevels.length > 0 ? (
              <p className="mt-1.5 font-mono text-sm text-slate-200 tabular-nums" dir="ltr">
                {result.resistanceLevels.join('  ·  ')}
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500">غير محددة بوضوح في الصورة</p>
            )}
          </div>
          <div>
            <h4 className="text-xs font-semibold text-[#F4D97B]">نماذج الشموع والأنماط</h4>
            {result.candlestickPatterns.length > 0 ? (
              <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                {result.candlestickPatterns.join(' · ')}
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500">لا توجد نماذج واضحة ومكتملة</p>
            )}
          </div>
        </div>
      </div>

      {/* Indicator Agreement (NOT guaranteed win probability!) */}
      <div className="rounded-2xl border border-[#1E2D47] bg-[#0E1626] p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-base font-bold text-[#F1F5F9]">توافق المؤشرات والعوامل المرئية</h3>
          <span className="text-xs text-slate-400">
            مقياس توافق فني فقط وليس نسبة نجاح مضمونة
          </span>
        </div>

        {visibleChecks.length > 0 && (
          <div className="mt-3">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#070B14]">
              <div
                className="bg-emerald-500 transition-all"
                style={{width: `${(bullishCount / totalVisible) * 100}%`}}
              />
              <div
                className="bg-amber-500 transition-all"
                style={{width: `${(neutralCount / totalVisible) * 100}%`}}
              />
              <div
                className="bg-red-500 transition-all"
                style={{width: `${(bearishCount / totalVisible) * 100}%`}}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
              <span className="text-emerald-400">صعودي: {bullishCount}</span>
              <span className="text-amber-400">حيادي: {neutralCount}</span>
              <span className="text-red-400">هبوطي: {bearishCount}</span>
              <span className="text-slate-400">
                (من أصل {visibleChecks.length} عوامل ظاهرة بالصورة)
              </span>
            </div>
          </div>
        )}

        <ul className="mt-4 divide-y divide-[#1E2D47]">
          {result.indicatorChecks.map((check, idx) => {
            const st = getStanceDisplay(check.stance);
            const StanceIcon = st.icon;
            return (
              <li key={`${check.name}-${idx}`} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-100">{check.name}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{check.detail}</p>
                </div>
                <span className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium whitespace-nowrap ${st.color}`}>
                  <StanceIcon className="h-4 w-4 shrink-0" />
                  {st.label}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Reasoning & Risk Warnings */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[#1E2D47] bg-[#0E1626] p-4">
          <h3 className="text-sm font-bold text-[#F1F5F9]">أسباب القرار الفني</h3>
          <p className="mt-1 text-xs text-slate-400">{result.trendSummary}</p>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-200">
            {result.reasons.map((reason, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4AF37]" aria-hidden="true" />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-amber-500/25 bg-[#0E1626] p-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-bold text-amber-300">تنبيهات المخاطر</h3>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
            {result.riskWarnings.map((warning, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
                <span>{warning}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 border-t border-[#1E2D47] pt-3 text-[11px] leading-relaxed text-slate-400">
            هذا التحليل استرشادي وتعليمي فقط ولا يضمن أي أرباح. لا يقوم التطبيق بتنفيذ أي صفقات تلقائياً.
          </p>
        </div>
      </div>
    </div>
  );
}
