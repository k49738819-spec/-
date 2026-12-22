export type AppTab = 'chart' | 'vision' | 'risk' | 'app';

export type SignalAction = 'BUY' | 'SELL' | 'WAIT';

export type TrendDirection = 'bullish' | 'bearish' | 'sideways' | 'unclear';

export type IndicatorStance = 'bullish' | 'bearish' | 'neutral' | 'not_visible';

export type PriceVisibility = 'clear' | 'partial' | 'unreadable';

export type TimeframeValue = '5' | '15' | '60' | '240' | 'D';

export interface MarketInstrument {
  id: string;
  symbol: string; // e.g. XAU/USD
  tradingViewSymbol: string; // e.g. OANDA:XAUUSD
  arabicName: string;
  category: 'metals' | 'majors' | 'crosses';
  pipSize: number; // e.g. 0.0001 for EUR/USD, 0.01 for JPY pairs, 0.1 for Gold
  decimals: number;
  standardContractSize: number; // XM Standard: 100,000 FX / 100 oz Gold
  microContractSize: number; // XM Micro: 1,000 FX / 1 oz Gold
  quoteCurrency: 'USD' | 'JPY' | 'CHF' | 'CAD';
}

export interface TimeframeOption {
  value: TimeframeValue;
  label: string;
  shortLabel: string;
  tvTechnicalInterval: string;
}

export interface IndicatorCheck {
  name: string;
  stance: IndicatorStance;
  detail: string;
}

export interface ChartAnalysisResult {
  isClearChart: boolean;
  chartQualityNote: string;
  detectedSymbol: string;
  detectedTimeframe: string;
  priceVisibility: PriceVisibility;
  signal: SignalAction;
  trendDirection: TrendDirection;
  trendSummary: string;
  candlestickPatterns: string[];
  supportLevels: string[];
  resistanceLevels: string[];
  entryPrice: string | null;
  stopLoss: string | null;
  tp1: string | null;
  tp2: string | null;
  tp3: string | null;
  indicatorChecks: IndicatorCheck[];
  reasons: string[];
  riskWarnings: string[];
  summaryArabic: string;
}

export interface SavedAnalysis {
  id: string;
  createdAt: string;
  symbol: string;
  timeframe: string;
  note?: string;
  thumbnailDataUrl?: string;
  result: ChartAnalysisResult;
}

export interface RiskPrefill {
  symbol: string;
  direction: 'BUY' | 'SELL';
  entryPrice: string;
  stopLoss: string;
  tp1?: string;
  tp2?: string;
  tp3?: string;
}

export type XmAccountType = 'standard' | 'micro';
