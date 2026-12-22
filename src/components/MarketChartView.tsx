import {useMemo, useState} from 'react';
import {Camera, Calculator, TrendingUp, SlidersHorizontal, ArrowUpRight} from 'lucide-react';
import {MARKETS, TIMEFRAMES} from '@/src/data/markets';
import type {MarketInstrument, TimeframeOption} from '@/src/types/trading';
import {TradingViewChart} from '@/src/components/TradingViewChart';
import {TradingViewTechnical} from '@/src/components/TradingViewTechnical';

interface MarketChartViewProps {
  selectedMarket: MarketInstrument;
  onSelectMarket: (market: MarketInstrument) => void;
  selectedTimeframe: TimeframeOption;
  onSelectTimeframe: (tf: TimeframeOption) => void;
  onGoToVision: () => void;
  onGoToRisk: () => void;
}

export function MarketChartView({
  selectedMarket,
  onSelectMarket,
  selectedTimeframe,
  onSelectTimeframe,
  onGoToVision,
  onGoToRisk,
}: MarketChartViewProps) {
  const [indicators, setIndicators] = useState({
    ema20: true,
    ema50: true,
    ema200: true,
    rsi: true,
    macd: true,
  });

  // Classic Pivot calculator from user-entered High / Low / Close (never fabricated)
  const [pivotHigh, setPivotHigh] = useState('');
  const [pivotLow, setPivotLow] = useState('');
  const [pivotClose, setPivotClose] = useState('');

  const toggleIndicator = (key: keyof typeof indicators) => {
    setIndicators((prev) => ({...prev, [key]: !prev[key]}));
  };

  const pivots = useMemo(() => {
    const h = parseFloat(pivotHigh);
    const l = parseFloat(pivotLow);
    const c = parseFloat(pivotClose);
    if (!Number.isFinite(h) || !Number.isFinite(l) || !Number.isFinite(c) || h <= 0 || l <= 0 || c <= 0 || h < l) {
      return null;
    }
    const pp = (h + l + c) / 3;
    const range = h - l;
    return {
      pp,
      r1: 2 * pp - l,
      r2: pp + range,
      r3: h + 2 * (pp - l),
      s1: 2 * pp - h,
      s2: pp - range,
      s3: l - 2 * (h - pp),
    };
  }, [pivotHigh, pivotLow, pivotClose]);

  const fmt = (val: number) => val.toFixed(selectedMarket.decimals);

  return (
    <div className="space-y-5">
      {/* Market Pair Selector Bar */}
      <section aria-label="اختيار السوق">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          {MARKETS.map((market) => {
            const active = market.id === selectedMarket.id;
            return (
              <button
                key={market.id}
                type="button"
                onClick={() => onSelectMarket(market)}
                className={`min-h-[44px] shrink-0 rounded-xl border px-3.5 py-2 text-right transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F4D97B]'
                    : 'border-[#1E2D47] bg-[#0E1626] text-slate-300 hover:border-[#293D5E] hover:text-white'
                }`}
              >
                <span className="block font-mono text-xs font-semibold tracking-tight" dir="ltr">
                  {market.symbol}
                </span>
                <span className="block text-[11px] text-slate-400">{market.arabicName}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split Grid: Live Chart (8 cols on lg) + Side Consensus Rail (4 cols on lg) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 lg:col-span-8">
          {/* Chart Toolbar: Active Market, Timeframe Tabs, Quick AI CTA */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[#1E2D47] bg-[#0E1626] p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-mono text-lg font-bold text-[#F1F5F9]" dir="ltr">
                  {selectedMarket.symbol}
                </h1>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="truncate text-sm text-slate-300">{selectedMarket.arabicName}</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                بيانات مباشرة عبر TradingView · الإطار الزمني: {selectedTimeframe.label}
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-[#1E2D47] bg-[#070B14] p-1" role="tablist" aria-label="الإطار الزمني">
              {TIMEFRAMES.map((tf) => {
                const active = tf.value === selectedTimeframe.value;
                return (
                  <button
                    key={tf.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onSelectTimeframe(tf)}
                    className={`min-h-[38px] flex-1 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:flex-none sm:px-3 ${
                      active
                        ? 'bg-[#D4AF37] text-[#070B14] font-semibold'
                        : 'text-slate-300 hover:bg-[#131E33] hover:text-white'
                    }`}
                  >
                    {tf.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Indicator Toggles Row */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 pl-1 text-xs font-medium text-slate-400">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#D4AF37]" />
              المؤشرات على الشارت:
            </span>
            {(
              [
                ['ema20', 'EMA 20'],
                ['ema50', 'EMA 50'],
                ['ema200', 'EMA 200'],
                ['rsi', 'RSI'],
                ['macd', 'MACD'],
              ] as const
            ).map(([key, label]) => {
              const active = indicators[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleIndicator(key)}
                  aria-pressed={active}
                  className={`min-h-[36px] rounded-lg border px-3 py-1 font-mono text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#F4D97B]'
                      : 'border-[#1E2D47] bg-[#0E1626] text-slate-400 hover:text-slate-200'
                  }`}
                  dir="ltr"
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Live TradingView Advanced Chart */}
          <TradingViewChart
            symbol={selectedMarket.tradingViewSymbol}
            interval={selectedTimeframe.value}
            enabledIndicators={indicators}
          />

          {/* Quick Actions Bar */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={onGoToVision}
              className="flex min-h-[54px] items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/12 px-4 py-3 text-right transition-colors hover:bg-[#D4AF37]/20 cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <Camera className="h-5 w-5 shrink-0 text-[#D4AF37]" />
                <div>
                  <span className="block text-sm font-bold text-[#F4D97B]">تحليل لقطة الشارت بالذكاء الاصطناعي</span>
                  <span className="block text-xs text-slate-300">كاميرا الهاتف أو رفع صورة من المعرض</span>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-[#D4AF37]" />
            </button>

            <button
              type="button"
              onClick={onGoToRisk}
              className="flex min-h-[54px] items-center justify-between gap-3 rounded-xl border border-[#1E2D47] bg-[#0E1626] px-4 py-3 text-right transition-colors hover:border-[#293D5E] hover:bg-[#131E33] cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <Calculator className="h-5 w-5 shrink-0 text-[#D4AF37]" />
                <div>
                  <span className="block text-sm font-bold text-[#F1F5F9]">حاسبة المخاطر وحجم اللوت (XM)</span>
                  <span className="block text-xs text-slate-400">اضبط نسبة المخاطرة قبل فتح أي صفقة</span>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>
          </div>
        </div>

        {/* Right Side Rail (RTL Left Visually): Technical Analysis Gauge + Manual Support/Resistance Calculator */}
        <aside className="space-y-4 lg:col-span-4">
          <TradingViewTechnical
            symbol={selectedMarket.tradingViewSymbol}
            interval={selectedTimeframe.tvTechnicalInterval}
          />

          {/* Classic Support & Resistance Calculator (Zero Fabricated Data) */}
          <div className="rounded-2xl border border-[#1E2D47] bg-[#0E1626] p-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 shrink-0 text-[#D4AF37]" />
              <h3 className="text-sm font-bold text-[#F1F5F9]">حاسبة الدعوم والمقاومات (Pivot)</h3>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              أدخل أعلى سعر وأدنى سعر وإغلاق الشمعة السابقة من الشارت لحساب مستويات الدعم والمقاومة رياضياً بدقة دون أسعار مختلقة.
            </p>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-slate-400">الأعلى (High)</span>
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  dir="ltr"
                  value={pivotHigh}
                  onChange={(e) => setPivotHigh(e.target.value)}
                  placeholder="0.00"
                  className="min-h-[42px] w-full rounded-lg border border-[#1E2D47] bg-[#070B14] px-2.5 font-mono text-xs text-white tabular-nums placeholder:text-slate-600 focus:border-[#D4AF37]"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-slate-400">الأدنى (Low)</span>
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  dir="ltr"
                  value={pivotLow}
                  onChange={(e) => setPivotLow(e.target.value)}
                  placeholder="0.00"
                  className="min-h-[42px] w-full rounded-lg border border-[#1E2D47] bg-[#070B14] px-2.5 font-mono text-xs text-white tabular-nums placeholder:text-slate-600 focus:border-[#D4AF37]"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-slate-400">الإغلاق (Close)</span>
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  dir="ltr"
                  value={pivotClose}
                  onChange={(e) => setPivotClose(e.target.value)}
                  placeholder="0.00"
                  className="min-h-[42px] w-full rounded-lg border border-[#1E2D47] bg-[#070B14] px-2.5 font-mono text-xs text-white tabular-nums placeholder:text-slate-600 focus:border-[#D4AF37]"
                />
              </label>
            </div>

            {pivots ? (
              <div className="mt-4 divide-y divide-[#1E2D47] rounded-xl border border-[#1E2D47] bg-[#070B14] text-xs">
                <div className="flex items-center justify-between px-3 py-2 text-red-400">
                  <span>مقاومة 3 (R3)</span>
                  <span className="font-mono font-medium tabular-nums" dir="ltr">{fmt(pivots.r3)}</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 text-red-400">
                  <span>مقاومة 2 (R2)</span>
                  <span className="font-mono font-medium tabular-nums" dir="ltr">{fmt(pivots.r2)}</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 text-red-300">
                  <span>مقاومة 1 (R1)</span>
                  <span className="font-mono font-medium tabular-nums" dir="ltr">{fmt(pivots.r1)}</span>
                </div>
                <div className="flex items-center justify-between bg-[#D4AF37]/10 px-3 py-2 font-semibold text-[#F4D97B]">
                  <span>نقطة الارتكاز (PP)</span>
                  <span className="font-mono tabular-nums" dir="ltr">{fmt(pivots.pp)}</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 text-emerald-300">
                  <span>دعم 1 (S1)</span>
                  <span className="font-mono font-medium tabular-nums" dir="ltr">{fmt(pivots.s1)}</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 text-emerald-400">
                  <span>دعم 2 (S2)</span>
                  <span className="font-mono font-medium tabular-nums" dir="ltr">{fmt(pivots.s2)}</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 text-emerald-400">
                  <span>دعم 3 (S3)</span>
                  <span className="font-mono font-medium tabular-nums" dir="ltr">{fmt(pivots.s3)}</span>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-center text-[11px] text-slate-500">
                أدخل القيم الثلاث لعرض مستويات الدعم والمقاومة المحسوبة.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
