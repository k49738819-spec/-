import {useCallback, useEffect, useState} from 'react';
import {
  CandlestickChart,
  Camera,
  Calculator,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import {MARKETS, TIMEFRAMES} from '@/src/data/markets';
import type {
  AppTab,
  MarketInstrument,
  RiskPrefill,
  SavedAnalysis,
  TimeframeOption,
} from '@/src/types/trading';
import {useOnlineStatus} from '@/src/hooks/useOnlineStatus';
import {BrandLogo} from '@/src/components/BrandLogo';
import {PWAInstallButton} from '@/src/components/PWAInstallButton';
import {MarketChartView} from '@/src/components/MarketChartView';
import {ChartVisionView} from '@/src/components/ChartVisionView';
import {RiskCalculatorView} from '@/src/components/RiskCalculatorView';
import {HistoryAndAppView} from '@/src/components/HistoryAndAppView';

const HISTORY_STORAGE_KEY = 'trading_key_history_v1';
const MAX_HISTORY_ITEMS = 12;

const NAV_ITEMS: Array<{id: AppTab; label: string; shortLabel: string; icon: typeof CandlestickChart}> = [
  {id: 'chart', label: 'الشارت المباشر', shortLabel: 'الشارت', icon: CandlestickChart},
  {id: 'vision', label: 'تحليل الصورة', shortLabel: 'التحليل', icon: Camera},
  {id: 'risk', label: 'إدارة المخاطر', shortLabel: 'المخاطر', icon: Calculator},
  {id: 'app', label: 'السجل والتطبيق', shortLabel: 'التطبيق', icon: Smartphone},
];

function loadSavedHistory(): SavedAnalysis[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [activeTab, setActiveTab] = useState<AppTab>('chart');
  const [selectedMarket, setSelectedMarket] = useState<MarketInstrument>(MARKETS[0]); // Gold XAU/USD default
  const [selectedTimeframe, setSelectedTimeframe] = useState<TimeframeOption>(TIMEFRAMES[2]); // 1 Hour default
  const [history, setHistory] = useState<SavedAnalysis[]>(() => loadSavedHistory());
  const [riskPrefill, setRiskPrefill] = useState<RiskPrefill | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Handle localStorage quota gracefully by keeping latest items without thumbnails
      try {
        const slim = history.slice(0, 6).map(({thumbnailDataUrl: _t, ...rest}) => rest);
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(slim));
      } catch {
        // Ignore storage error
      }
    }
  }, [history]);

  const handleSaveAnalysis = useCallback((item: SavedAnalysis) => {
    setHistory((prev) => [item, ...prev].slice(0, MAX_HISTORY_ITEMS));
  }, []);

  const handleDeleteAnalysis = useCallback((id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
  }, []);

  const handleSendToRiskCalculator = useCallback((prefill: RiskPrefill) => {
    setRiskPrefill(prefill);
    setActiveTab('risk');
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, []);

  const handleClearPrefill = useCallback(() => {
    setRiskPrefill(null);
  }, []);

  const switchTab = (tab: AppTab) => {
    setActiveTab(tab);
    window.scrollTo({top: 0, behavior: 'instant' as ScrollBehavior});
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#070B14] text-[#F1F5F9]">
      {/* Top Bar: Clean 3-zone desktop header / compact 56px mobile header */}
      <header className="pt-safe sticky top-0 z-40 border-b border-[#1E2D47] bg-[#070B14]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-8 px-4 lg:h-16 lg:px-8">
          {/* Zone 1: Brand Wordmark + Golden Key */}
          <button
            type="button"
            onClick={() => switchTab('chart')}
            className="flex shrink-0 items-center gap-2.5 whitespace-nowrap cursor-pointer"
          >
            <BrandLogo size="sm" />
            <span className="font-display text-base font-bold tracking-tight text-[#F4D97B] lg:text-lg">
              مفتاح تداول
            </span>
          </button>

          {/* Zone 2: Desktop Single-Line Navigation Links */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden items-center gap-7 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-[#F4D97B]' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-[#D4AF37]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex shrink-0 items-center">
            <PWAInstallButton
              compact
              onOpenInstallGuide={() => switchTab('app')}
            />
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-4 pb-24 lg:px-8 lg:pt-6 lg:pb-12">
        {activeTab === 'chart' && (
          <MarketChartView
            selectedMarket={selectedMarket}
            onSelectMarket={setSelectedMarket}
            selectedTimeframe={selectedTimeframe}
            onSelectTimeframe={setSelectedTimeframe}
            onGoToVision={() => switchTab('vision')}
            onGoToRisk={() => switchTab('risk')}
          />
        )}

        {activeTab === 'vision' && (
          <ChartVisionView
            selectedMarket={selectedMarket}
            selectedTimeframe={selectedTimeframe}
            onSaveAnalysis={handleSaveAnalysis}
            onSendToRiskCalculator={handleSendToRiskCalculator}
          />
        )}

        {activeTab === 'risk' && (
          <RiskCalculatorView
            selectedMarket={selectedMarket}
            prefill={riskPrefill}
            onClearPrefill={handleClearPrefill}
          />
        )}

        {activeTab === 'app' && (
          <HistoryAndAppView
            history={history}
            onDeleteAnalysis={handleDeleteAnalysis}
            onClearHistory={handleClearHistory}
            onSendToRiskCalculator={handleSendToRiskCalculator}
          />
        )}
      </main>

      {/* Quiet Footer (Desktop visible, subtle above mobile bottom nav) */}
      <footer className="hidden border-t border-[#1E2D47] bg-[#070B14] lg:block">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-8 py-4 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="font-mono font-semibold text-[#D4AF37]" dir="ltr">TRADING KEY</span>
            <span aria-hidden="true">·</span>
            <span>مفتاح تداول</span>
          </div>
          <p>
            أداة تحليل وإدارة مخاطر تعليمية فقط — التداول ينطوي على مخاطر عالية ولا يضمن التطبيق أي أرباح أو ينفذ صفقات تلقائياً.
          </p>
        </div>
      </footer>

      {/* Offline Connectivity Banner */}
      {!isOnline && (
        <div className="fixed right-4 bottom-20 left-4 z-50 flex items-center justify-center gap-2 rounded-xl border border-amber-500/45 bg-amber-950/95 px-4 py-2.5 text-xs font-medium text-amber-200 backdrop-blur-md lg:right-auto lg:bottom-6 lg:left-6">
          <WifiOff className="h-4 w-4 shrink-0 text-amber-400" />
          <span>وضع عدم الاتصال — تتوفر حاسبة المخاطر وسجل التحليلات، بينما تتوقف البيانات الحية مؤقتاً.</span>
        </div>
      )}

      {/* Mobile Fixed Bottom Navigation Bar (Thumb Zone, 64px height) */}
      <nav
        aria-label="شريط التنقل السفلي"
        className="pb-safe fixed right-0 bottom-0 left-0 z-40 border-t border-[#1E2D47] bg-[#070B14]/95 backdrop-blur-md lg:hidden"
      >
        <div className="grid h-16 grid-cols-4 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active ? 'text-[#F4D97B]' : 'text-slate-400 active:text-slate-200'
                }`}
              >
                <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.25 : 1.75} />
                <span className="text-[11px] font-medium whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
