import type {MarketInstrument, TimeframeOption} from '@/src/types/trading';

export const MARKETS: MarketInstrument[] = [
  {
    id: 'xauusd',
    symbol: 'XAU/USD',
    tradingViewSymbol: 'OANDA:XAUUSD',
    arabicName: 'الذهب',
    category: 'metals',
    pipSize: 0.1,
    decimals: 2,
    standardContractSize: 100, // 100 troy oz
    microContractSize: 1, // 1 troy oz (XM Micro)
    quoteCurrency: 'USD',
  },
  {
    id: 'eurusd',
    symbol: 'EUR/USD',
    tradingViewSymbol: 'FX:EURUSD',
    arabicName: 'اليورو / دولار',
    category: 'majors',
    pipSize: 0.0001,
    decimals: 5,
    standardContractSize: 100000,
    microContractSize: 1000,
    quoteCurrency: 'USD',
  },
  {
    id: 'gbpusd',
    symbol: 'GBP/USD',
    tradingViewSymbol: 'FX:GBPUSD',
    arabicName: 'الباوند / دولار',
    category: 'majors',
    pipSize: 0.0001,
    decimals: 5,
    standardContractSize: 100000,
    microContractSize: 1000,
    quoteCurrency: 'USD',
  },
  {
    id: 'usdjpy',
    symbol: 'USD/JPY',
    tradingViewSymbol: 'FX:USDJPY',
    arabicName: 'الدولار / ين',
    category: 'majors',
    pipSize: 0.01,
    decimals: 3,
    standardContractSize: 100000,
    microContractSize: 1000,
    quoteCurrency: 'JPY',
  },
  {
    id: 'audusd',
    symbol: 'AUD/USD',
    tradingViewSymbol: 'FX:AUDUSD',
    arabicName: 'الأسترالي / دولار',
    category: 'majors',
    pipSize: 0.0001,
    decimals: 5,
    standardContractSize: 100000,
    microContractSize: 1000,
    quoteCurrency: 'USD',
  },
  {
    id: 'usdchf',
    symbol: 'USD/CHF',
    tradingViewSymbol: 'FX:USDCHF',
    arabicName: 'الدولار / فرنك',
    category: 'majors',
    pipSize: 0.0001,
    decimals: 5,
    standardContractSize: 100000,
    microContractSize: 1000,
    quoteCurrency: 'CHF',
  },
  {
    id: 'usdcad',
    symbol: 'USD/CAD',
    tradingViewSymbol: 'FX:USDCAD',
    arabicName: 'الدولار / كندي',
    category: 'majors',
    pipSize: 0.0001,
    decimals: 5,
    standardContractSize: 100000,
    microContractSize: 1000,
    quoteCurrency: 'CAD',
  },
  {
    id: 'nzdusd',
    symbol: 'NZD/USD',
    tradingViewSymbol: 'FX:NZDUSD',
    arabicName: 'النيوزيلندي / دولار',
    category: 'majors',
    pipSize: 0.0001,
    decimals: 5,
    standardContractSize: 100000,
    microContractSize: 1000,
    quoteCurrency: 'USD',
  },
  {
    id: 'eurjpy',
    symbol: 'EUR/JPY',
    tradingViewSymbol: 'FX:EURJPY',
    arabicName: 'اليورو / ين',
    category: 'crosses',
    pipSize: 0.01,
    decimals: 3,
    standardContractSize: 100000,
    microContractSize: 1000,
    quoteCurrency: 'JPY',
  },
  {
    id: 'gbpjpy',
    symbol: 'GBP/JPY',
    tradingViewSymbol: 'FX:GBPJPY',
    arabicName: 'الباوند / ين',
    category: 'crosses',
    pipSize: 0.01,
    decimals: 3,
    standardContractSize: 100000,
    microContractSize: 1000,
    quoteCurrency: 'JPY',
  },
];

export const TIMEFRAMES: TimeframeOption[] = [
  {value: '5', label: '5 دقائق', shortLabel: '5د', tvTechnicalInterval: '5m'},
  {value: '15', label: '15 دقيقة', shortLabel: '15د', tvTechnicalInterval: '15m'},
  {value: '60', label: 'ساعة 1', shortLabel: '1س', tvTechnicalInterval: '1h'},
  {value: '240', label: '4 ساعات', shortLabel: '4س', tvTechnicalInterval: '4h'},
  {value: 'D', label: 'يومي', shortLabel: 'يومي', tvTechnicalInterval: '1D'},
];

export const INDICATOR_STUDIES = [
  {id: 'ema20', label: 'EMA 20', studyId: 'MASimple@tv-basicstudies', ema: true, length: 20},
  {id: 'ema50', label: 'EMA 50', studyId: 'MAExp@tv-basicstudies', ema: true, length: 50},
  {id: 'ema200', label: 'EMA 200', studyId: 'MAExp@tv-basicstudies', ema: true, length: 200},
  {id: 'rsi', label: 'RSI (14)', studyId: 'RSI@tv-basicstudies', ema: false, length: 14},
  {id: 'macd', label: 'MACD', studyId: 'MACD@tv-basicstudies', ema: false, length: 0},
] as const;

export function findMarketBySymbol(symbol: string): MarketInstrument | undefined {
  const normalized = symbol.replace(/[^A-Za-z]/g, '').toUpperCase();
  return MARKETS.find((m) => m.symbol.replace('/', '') === normalized);
}

export function extractNumericPrice(raw: string | null | undefined): string {
  if (!raw) return '';
  const match = raw.replace(/,/g, '').match(/\d+(\.\d+)?/);
  return match ? match[0] : '';
}
