import {useEffect, useRef, useState} from 'react';
import {AlertCircle} from 'lucide-react';
import {useOnlineStatus} from '@/src/hooks/useOnlineStatus';

interface TradingViewTechnicalProps {
  symbol: string;
  interval: string;
}

export function TradingViewTechnical({symbol, interval}: TradingViewTechnicalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isOnline = useOnlineStatus();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!isOnline) {
      setFailed(true);
      container.innerHTML = '';
      return;
    }

    setFailed(false);
    container.innerHTML = '';

    const wrapper = document.createElement('div');
    wrapper.className = 'tradingview-widget-container__widget';
    container.appendChild(wrapper);

    const script = document.createElement('script');
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-technical-analysis.js';
    script.type = 'text/javascript';
    script.async = true;
    script.innerHTML = JSON.stringify({
      interval,
      width: '100%',
      isTransparent: true,
      height: 390,
      symbol,
      showIntervalTabs: false,
      displayMode: 'single',
      locale: 'ar_AE',
      colorTheme: 'dark',
    });

    script.onerror = () => setFailed(true);
    container.appendChild(script);

    return () => {
      container.innerHTML = '';
    };
  }, [symbol, interval, isOnline]);

  if (failed) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-[#1E2D47] bg-[#0E1626] p-6 text-center">
        <AlertCircle className="h-5 w-5 text-amber-400" />
        <p className="text-xs leading-relaxed text-slate-400">
          مؤشر الإجماع الفني المباشر غير متاح حالياً لعدم الاتصال بخدمة TradingView.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[#1E2D47] bg-[#0E1626] p-3">
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <h3 className="text-sm font-bold text-[#F1F5F9]">ملخص المؤشرات الفنية الحي</h3>
        <span className="text-xs text-slate-400">TradingView</span>
      </div>
      <div ref={containerRef} dir="ltr" className="tradingview-widget-container min-h-[360px] w-full" />
    </div>
  );
}
