import {useEffect, useMemo, useState} from 'react';
import {AlertTriangle, CheckCircle2, Info, RotateCcw, ShieldCheck} from 'lucide-react';
import {MARKETS, findMarketBySymbol} from '@/src/data/markets';
import type {MarketInstrument, RiskPrefill, XmAccountType} from '@/src/types/trading';

interface RiskCalculatorViewProps {
  selectedMarket: MarketInstrument;
  prefill: RiskPrefill | null;
  onClearPrefill: () => void;
}

const STORAGE_BALANCE_KEY = 'trading_key_balance_usd';
const STORAGE_RISK_KEY = 'trading_key_risk_pct';
const STORAGE_ACCOUNT_KEY = 'trading_key_xm_account';

const RISK_PRESETS = [0.5, 1, 1.5, 2, 3];
const LEVERAGE_OPTIONS = [100, 200, 500, 888, 1000];

export function RiskCalculatorView({
  selectedMarket,
  prefill,
  onClearPrefill,
}: RiskCalculatorViewProps) {
  const [balance, setBalance] = useState(() => localStorage.getItem(STORAGE_BALANCE_KEY) || '1000');
  const [riskPct, setRiskPct] = useState(() => localStorage.getItem(STORAGE_RISK_KEY) || '1');
  const [accountType, setAccountType] = useState<XmAccountType>(() => {
    const saved = localStorage.getItem(STORAGE_ACCOUNT_KEY);
    return saved === 'micro' ? 'micro' : 'standard';
  });
  const [leverage, setLeverage] = useState<number>(500);
  const [marketId, setMarketId] = useState(selectedMarket.id);
  const [direction, setDirection] = useState<'BUY' | 'SELL'>('BUY');
  const [entry, setEntry] = useState('');
  const [stopLoss, setStopLoss] = useState('');
  const [tp1, setTp1] = useState('');
  const [tp2, setTp2] = useState('');
  const [tp3, setTp3] = useState('');
  const [prefillBanner, setPrefillBanner] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_BALANCE_KEY, balance);
  }, [balance]);

  useEffect(() => {
    localStorage.setItem(STORAGE_RISK_KEY, riskPct);
  }, [riskPct]);

  useEffect(() => {
    localStorage.setItem(STORAGE_ACCOUNT_KEY, accountType);
  }, [accountType]);

  // Apply AI Vision prefill when user taps "Send to Risk Calculator"
  useEffect(() => {
    if (!prefill) return;
    const matched = findMarketBySymbol(prefill.symbol);
    if (matched) setMarketId(matched.id);
    setDirection(prefill.direction);
    setEntry(prefill.entryPrice);
    setStopLoss(prefill.stopLoss);
    setTp1(prefill.tp1 || '');
    setTp2(prefill.tp2 || '');
    setTp3(prefill.tp3 || '');
    setPrefillBanner(`تم استيراد مستويات ${prefill.symbol} من تحليل الصورة الذكي.`);
    onClearPrefill();
  }, [prefill, onClearPrefill]);

  const market = useMemo(
    () => MARKETS.find((m) => m.id === marketId) ?? MARKETS[0],
    [marketId],
  );

  const contractSize =
    accountType === 'micro' ? market.microContractSize : market.standardContractSize;

  const calculation = useMemo(() => {
    const bal = parseFloat(balance);
    const rPct = parseFloat(riskPct);
    const entryVal = parseFloat(entry);
    const slVal = parseFloat(stopLoss);

    if (!Number.isFinite(bal) || bal <= 0 || !Number.isFinite(rPct) || rPct <= 0) {
      return {error: null, ready: false};
    }

    const riskAmountUsd = bal * (rPct / 100);

    if (!Number.isFinite(entryVal) || !Number.isFinite(slVal) || entryVal <= 0 || slVal <= 0) {
      return {error: null, ready: false, riskAmountUsd};
    }

    if (entryVal === slVal) {
      return {error: 'يجب أن يختلف سعر وقف الخسارة عن سعر الدخول.', ready: false, riskAmountUsd};
    }

    if (direction === 'BUY' && slVal >= entryVal) {
      return {error: 'في صفقة الشراء يجب أن يكون وقف الخسارة أسفل سعر الدخول.', ready: false, riskAmountUsd};
    }
    if (direction === 'SELL' && slVal <= entryVal) {
      return {error: 'في صفقة البيع يجب أن يكون وقف الخسارة أعلى سعر الدخول.', ready: false, riskAmountUsd};
    }

    const priceDiff = Math.abs(entryVal - slVal);
    const slPips = priceDiff / market.pipSize;

    // Dollar value per 1.0 price move per 1 standard/micro lot in account currency (USD):
    // - Quote USD (XAU/USD, EUR/USD, GBP/USD, AUD/USD, NZD/USD): exact USD loss = priceDiff * contractSize * lots
    // - Quote JPY/CHF/CAD (base is USD): USD loss ≈ (priceDiff / exitPrice) * contractSize * lots
    // - Cross JPY (EUR/JPY, GBP/JPY): approximation note displayed clearly when live USD/JPY isn't entered
    let lossPerLotUsd: number;
    let isApproximateConversion = false;

    if (market.quoteCurrency === 'USD') {
      lossPerLotUsd = priceDiff * contractSize;
    } else if (market.symbol.startsWith('USD/')) {
      lossPerLotUsd = (priceDiff / slVal) * contractSize;
    } else {
      // Cross pair (EUR/JPY, GBP/JPY) without live USD/JPY conversion rate fetched:
      // Assume ~150 JPY/USD only if clearly flagged? NO — never invent hidden rates!
      // Instead, ask user to use USD-quoted pairs OR note clearly that cross-pair lot sizing uses quote-currency basis.
      lossPerLotUsd = (priceDiff / slVal) * contractSize;
      isApproximateConversion = true;
    }

    const exactLots = riskAmountUsd / lossPerLotUsd;
    // Floor to 0.01 lot step (XM minimum step) so actual risk never exceeds target risk %
    const safeLots = Math.floor(exactLots * 100) / 100;
    const actualRiskUsd = safeLots * lossPerLotUsd;
    const units = safeLots * contractSize;

    // Pip value per 1.00 lot in USD
    const pipValuePerLotUsd =
      market.quoteCurrency === 'USD'
        ? market.pipSize * contractSize
        : (market.pipSize / slVal) * contractSize;

    // Approximate margin in USD (accurate for USD base / XAU/USD; approximate for non-USD base without live FX rate)
    const notionalUsd = market.symbol.startsWith('USD/')
      ? units
      : units * entryVal;
    const estimatedMarginUsd = leverage > 0 ? notionalUsd / leverage : 0;

    const computeTarget = (raw: string, label: string) => {
      const val = parseFloat(raw);
      if (!Number.isFinite(val) || val <= 0) return null;
      const validDir = direction === 'BUY' ? val > entryVal : val < entryVal;
      if (!validDir) return {label, invalid: true as const};
      const dist = Math.abs(val - entryVal);
      const pips = dist / market.pipSize;
      const rr = dist / priceDiff;
      const profitUsd = safeLots * (dist / priceDiff) * lossPerLotUsd;
      return {label, invalid: false as const, price: val, pips, rr, profitUsd};
    };

    const targets = [
      computeTarget(tp1, 'TP1'),
      computeTarget(tp2, 'TP2'),
      computeTarget(tp3, 'TP3'),
    ].filter((t): t is NonNullable<typeof t> => t !== null);

    return {
      ready: true,
      error: null,
      riskAmountUsd,
      slPips,
      exactLots,
      safeLots,
      actualRiskUsd,
      units,
      pipValuePerLotUsd,
      estimatedMarginUsd,
      targets,
      isApproximateConversion,
      belowMinLot: exactLots < 0.01,
      highRiskWarning: rPct > 2,
    };
  }, [balance, riskPct, entry, stopLoss, direction, market, contractSize, leverage, tp1, tp2, tp3]);

  const resetLevels = () => {
    setEntry('');
    setStopLoss('');
    setTp1('');
    setTp2('');
    setTp3('');
    setPrefillBanner(null);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#F1F5F9] sm:text-2xl">
          إدارة المخاطر وحاسبة حجم اللوت (XM)
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          احسب حجم العقد الآمن بدقة بناءً على رصيد حسابك ونسبة المخاطرة قبل تنفيذ أي صفقة يدوياً على منصة XM.
        </p>
      </div>

      {prefillBanner && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-3 text-xs text-[#F4D97B]">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {prefillBanner}
          </span>
          <button
            type="button"
            onClick={() => setPrefillBanner(null)}
            className="text-xs font-semibold underline cursor-pointer"
          >
            إخفاء
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Inputs Column */}
        <div className="space-y-4 rounded-2xl border border-[#1E2D47] bg-[#0E1626] p-4 sm:p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#F1F5F9]">بيانات الحساب والصفقة</h2>
            <button
              type="button"
              onClick={resetLevels}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#1E2D47] px-3 text-xs text-slate-300 hover:bg-[#131E33] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              مسح المستويات
            </button>
          </div>

          {/* Account Type Segmented Control */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-300">نوع حساب XM</span>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#1E2D47] bg-[#070B14] p-1">
              <button
                type="button"
                onClick={() => setAccountType('standard')}
                className={`min-h-[42px] rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  accountType === 'standard'
                    ? 'bg-[#D4AF37] text-[#070B14]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Standard / Ultra Low
              </button>
              <button
                type="button"
                onClick={() => setAccountType('micro')}
                className={`min-h-[42px] rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  accountType === 'micro'
                    ? 'bg-[#D4AF37] text-[#070B14]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Micro (1,000 / 1 oz)
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              حجم العقد الحالي لـ{' '}
              <span className="font-mono text-slate-200" dir="ltr">{market.symbol}</span>:{' '}
              <span className="font-mono font-semibold text-[#F4D97B] tabular-nums" dir="ltr">
                {contractSize.toLocaleString('en-US')} {market.id === 'xauusd' ? 'oz' : 'units'}
              </span>{' '}
              لكل 1.00 لوت.
            </p>
          </div>

          {/* Balance & Market */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">رصيد الحساب (USD)</span>
              <div className="relative">
                <input
                  type="number"
                  min="1"
                  step="any"
                  inputMode="decimal"
                  dir="ltr"
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#1E2D47] bg-[#070B14] px-3.5 pl-9 font-mono text-sm text-white tabular-nums focus:border-[#D4AF37]"
                />
                <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono text-xs text-slate-400">
                  $
                </span>
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">الأداة المالية</span>
              <select
                value={marketId}
                onChange={(e) => setMarketId(e.target.value)}
                dir="ltr"
                className="min-h-[46px] w-full rounded-xl border border-[#1E2D47] bg-[#070B14] px-3 font-mono text-sm text-white focus:border-[#D4AF37]"
              >
                {MARKETS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.symbol}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Risk Percentage & Presets */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">نسبة المخاطرة في الصفقة (%)</span>
              {calculation.riskAmountUsd !== undefined && (
                <span className="font-mono text-xs font-semibold text-[#F4D97B] tabular-nums" dir="ltr">
                  = ${calculation.riskAmountUsd.toFixed(2)}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min="0.1"
                max="100"
                step="0.1"
                inputMode="decimal"
                dir="ltr"
                value={riskPct}
                onChange={(e) => setRiskPct(e.target.value)}
                className="min-h-[44px] w-24 rounded-xl border border-[#1E2D47] bg-[#070B14] px-3 font-mono text-sm text-white tabular-nums focus:border-[#D4AF37]"
              />
              {RISK_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRiskPct(String(preset))}
                  className={`min-h-[40px] rounded-lg border px-3 font-mono text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                    parseFloat(riskPct) === preset
                      ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F4D97B]'
                      : 'border-[#1E2D47] bg-[#070B14] text-slate-300 hover:border-[#293D5E]'
                  }`}
                  dir="ltr"
                >
                  {preset}%
                </button>
              ))}
            </div>
          </div>

          {/* Order Direction */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-300">اتجاه الصفقة</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDirection('BUY')}
                className={`min-h-[44px] rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
                  direction === 'BUY'
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400'
                    : 'border-[#1E2D47] bg-[#070B14] text-slate-400 hover:text-slate-200'
                }`}
              >
                شراء (BUY)
              </button>
              <button
                type="button"
                onClick={() => setDirection('SELL')}
                className={`min-h-[44px] rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
                  direction === 'SELL'
                    ? 'border-red-500 bg-red-500/15 text-red-400'
                    : 'border-[#1E2D47] bg-[#070B14] text-slate-400 hover:text-slate-200'
                }`}
              >
                بيع (SELL)
              </button>
            </div>
          </div>

          {/* Entry & Stop Loss */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">سعر الدخول</span>
              <input
                type="number"
                step="any"
                inputMode="decimal"
                dir="ltr"
                value={entry}
                onChange={(e) => setEntry(e.target.value)}
                placeholder={market.id === 'xauusd' ? 'مثال: 2650.00' : market.quoteCurrency === 'JPY' ? 'مثال: 150.250' : 'مثال: 1.08500'}
                className="min-h-[46px] w-full rounded-xl border border-[#1E2D47] bg-[#070B14] px-3.5 font-mono text-sm text-white tabular-nums placeholder:text-slate-600 focus:border-[#D4AF37]"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">وقف الخسارة (Stop Loss)</span>
              <input
                type="number"
                step="any"
                inputMode="decimal"
                dir="ltr"
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
                placeholder={market.id === 'xauusd' ? 'مثال: 2642.00' : market.quoteCurrency === 'JPY' ? 'مثال: 149.750' : 'مثال: 1.08200'}
                className="min-h-[46px] w-full rounded-xl border border-[#1E2D47] bg-[#070B14] px-3.5 font-mono text-sm text-white tabular-nums placeholder:text-slate-600 focus:border-[#D4AF37]"
              />
            </label>
          </div>

          {/* Optional Targets */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-300">الأهداف السعرية (اختياري لحساب العائد مقابل المخاطرة)</span>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                step="any"
                inputMode="decimal"
                dir="ltr"
                value={tp1}
                onChange={(e) => setTp1(e.target.value)}
                placeholder="TP1"
                className="min-h-[42px] w-full rounded-lg border border-[#1E2D47] bg-[#070B14] px-2.5 font-mono text-xs text-white tabular-nums placeholder:text-slate-600 focus:border-[#D4AF37]"
              />
              <input
                type="number"
                step="any"
                inputMode="decimal"
                dir="ltr"
                value={tp2}
                onChange={(e) => setTp2(e.target.value)}
                placeholder="TP2"
                className="min-h-[42px] w-full rounded-lg border border-[#1E2D47] bg-[#070B14] px-2.5 font-mono text-xs text-white tabular-nums placeholder:text-slate-600 focus:border-[#D4AF37]"
              />
              <input
                type="number"
                step="any"
                inputMode="decimal"
                dir="ltr"
                value={tp3}
                onChange={(e) => setTp3(e.target.value)}
                placeholder="TP3"
                className="min-h-[42px] w-full rounded-lg border border-[#1E2D47] bg-[#070B14] px-2.5 font-mono text-xs text-white tabular-nums placeholder:text-slate-600 focus:border-[#D4AF37]"
              />
            </div>
          </div>

          {/* Leverage for approximate margin */}
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-300">الرافعة المالية لحساب الهامش التقريبي</span>
            <select
              value={leverage}
              onChange={(e) => setLeverage(Number(e.target.value))}
              dir="ltr"
              className="min-h-[44px] w-full rounded-xl border border-[#1E2D47] bg-[#070B14] px-3 font-mono text-sm text-white focus:border-[#D4AF37]"
            >
              {LEVERAGE_OPTIONS.map((lev) => (
                <option key={lev} value={lev}>
                  1:{lev}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Results Column */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-[#D4AF37]/40 bg-[#0E1626] p-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#D4AF37]" />
              <h2 className="text-base font-bold text-[#F1F5F9]">النتيجة الآمنة للصفقة</h2>
            </div>

            {calculation.error && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{calculation.error}</span>
              </div>
            )}

            {!calculation.ready && !calculation.error && (
              <p className="mt-4 rounded-xl border border-[#1E2D47] bg-[#070B14] p-5 text-center text-xs leading-relaxed text-slate-400">
                أدخل سعر الدخول ووقف الخسارة لعرض حجم اللوت المقترح، عدد النقاط، وقيمة المخاطرة بالدولار.
              </p>
            )}

            {calculation.ready && (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl border border-[#D4AF37]/35 bg-[#070B14] p-4 text-center">
                  <span className="block text-xs text-slate-400">حجم اللوت الموصى به (مقرب للأسفل للأمان)</span>
                  <p className="mt-1 font-mono text-4xl font-bold text-[#F4D97B] tabular-nums" dir="ltr">
                    {calculation.safeLots?.toFixed(2)}
                    <span className="mr-1.5 text-base font-normal text-slate-400"> Lot</span>
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-400 tabular-nums" dir="ltr">
                    {calculation.units?.toLocaleString('en-US', {maximumFractionDigits: 2})}{' '}
                    {market.id === 'xauusd' ? 'oz' : 'units'} · XM {accountType === 'micro' ? 'Micro' : 'Standard'}
                  </p>
                </div>

                {calculation.belowMinLot && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-300">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      اللوت الدقيق أقل من الحد الأدنى <span className="font-mono">0.01</span>. يُنصح بالانتقال إلى حساب <strong>XM Micro</strong> أو تضييق مسافة وقف الخسارة.
                    </span>
                  </div>
                )}

                {calculation.highRiskWarning && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-300">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      نسبة المخاطرة تتجاوز 2%. يفضّل معظم المتداولين المحترفين إبقاء المخاطرة بين 0.5% و2% لحماية رأس المال.
                    </span>
                  </div>
                )}

                <dl className="divide-y divide-[#1E2D47] rounded-xl border border-[#1E2D47] bg-[#070B14] text-xs">
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <dt className="text-slate-400">مبلغ المخاطرة الفعلي</dt>
                    <dd className="font-mono font-semibold text-red-400 tabular-nums" dir="ltr">
                      ${calculation.actualRiskUsd?.toFixed(2)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <dt className="text-slate-400">الحد الأقصى للمخاطرة المستهدفة</dt>
                    <dd className="font-mono text-slate-200 tabular-nums" dir="ltr">
                      ${calculation.riskAmountUsd?.toFixed(2)} ({riskPct}%)
                    </dd>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <dt className="text-slate-400">مسافة وقف الخسارة</dt>
                    <dd className="font-mono text-slate-200 tabular-nums" dir="ltr">
                      {calculation.slPips?.toFixed(1)} pips
                    </dd>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <dt className="text-slate-400">قيمة النقطة (لكل 1.00 لوت)</dt>
                    <dd className="font-mono text-slate-200 tabular-nums" dir="ltr">
                      ${calculation.pipValuePerLotUsd?.toFixed(2)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <dt className="text-slate-400">الهامش التقريبي المطلوب</dt>
                    <dd className="font-mono text-slate-200 tabular-nums" dir="ltr">
                      ~${calculation.estimatedMarginUsd?.toFixed(2)}
                    </dd>
                  </div>
                </dl>

                {calculation.isApproximateConversion && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-200">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      لهذا الزوج المتقاطع ({market.symbol})، راجع سعر التحويل المباشر في منصة XM لأن عملة التسعير ليست USD.
                    </span>
                  </div>
                )}

                {calculation.targets && calculation.targets.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <h3 className="text-xs font-bold text-slate-200">تحليل الأهداف والعائد مقابل المخاطرة</h3>
                    <div className="divide-y divide-[#1E2D47] rounded-xl border border-[#1E2D47] bg-[#070B14] text-xs">
                      {calculation.targets.map((t) =>
                        t.invalid ? (
                          <div key={t.label} className="flex items-center justify-between px-3.5 py-2.5 text-amber-400">
                            <span className="font-mono">{t.label}</span>
                            <span>السعر لا يتوافق مع اتجاه الصفقة</span>
                          </div>
                        ) : (
                          <div key={t.label} className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                            <div>
                              <span className="font-mono font-bold text-emerald-400">{t.label}</span>
                              <span className="mx-1.5 text-slate-600">·</span>
                              <span className="font-mono text-slate-300 tabular-nums" dir="ltr">
                                {t.price.toFixed(market.decimals)}
                              </span>
                            </div>
                            <div className="text-left font-mono tabular-nums" dir="ltr">
                              <span className="text-emerald-400">+${t.profitUsd.toFixed(2)}</span>
                              <span className="mx-1.5 text-slate-600">·</span>
                              <span className={t.rr >= 1.5 ? 'text-[#F4D97B]' : 'text-amber-400'}>
                                1:{t.rr.toFixed(2)}
                              </span>
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <p className="rounded-xl border border-[#1E2D47] bg-[#0E1626] p-3.5 text-[11px] leading-relaxed text-slate-400">
            لا يشمل الحساب السبريد أو العمولة أو الانزلاق السعري. راجع دائماً مواصفات العقد وقيمة النقطة داخل منصة XM MT4/MT5 قبل التنفيذ اليدوي.
          </p>
        </div>
      </div>
    </div>
  );
}
