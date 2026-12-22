import {useEffect, useRef, useState} from 'react';
import {AlertTriangle, RefreshCw, WifiOff} from 'lucide-react';
import {useOnlineStatus} from '@/src/hooks/useOnlineStatus';

interface TradingViewChartProps {
  symbol: string;
  interval: string;
  enabledIndicators: {
    ema20: boolean;
    ema50: boolean;
    ema200: boolean;
    rsi: boolean;
    macd: boolean;
  };
}

export function TradingViewChart({symbol, interval, enabledIndicators}: TradingViewChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isOnline = useOnlineStatus();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reloadNonce, setReloadNonce] = useState(0);

  const studyKey = `${enabledIndicators.ema20}-${enabledIndicators.ema50}-${enabledIndicators.ema200}-${enabledIndicators.rsi}-${enabledIndicators.macd}`;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!isOnline) {
      setStatus('error');
      container.innerHTML = '';
      return;
    }

    setStatus('loading');
    container.innerHTML = '';

    const studies: Array<string | {id: string; inputs: Record<string, number>}> = [];
    if (enabledIndicators.ema20) {
      studies.push({id: 'MAExp@tv-basicstudies', inputs: {length: 20}});
    }
    if (enabledIndicators.ema50) {
      studies.push({id: 'MAExp@tv-basicstudies', inputs: {length: 50}});
    }
    if (enabledIndicators.ema200) {
      studies.push({id: 'MAExp@tv-basicstudies', inputs: {length: 200}});
    }
    if (enabledIndicators.rsi) {
      studies.push('RSI@tv-basicstudies');
    }
    if (enabledIndicators.macd) {
      studies.push('MACD@tv-basicstudies');
    }

    const widgetWrapper = document.createElement('div');
    widgetWrapper.className = 'tradingview-widget-container__widget';
    widgetWrapper.style.height = '100%';
    widgetWrapper.style.width = '100%';
    container.appendChild(widgetWrapper);

    const script = document.createElement('script');
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    script.type = 'text/javascript';
    script.async = true;

    const config = {
      autosize: true,
      symbol,
      interval,
      timezone: 'Etc/UTC',
      theme: 'dark',
      style: '1',
      locale: 'ar_AE',
      backgroundColor: '#0A101D',
      gridColor: 'rgba(30, 45, 71, 0.45)',
      allow_symbol_change: false,
      calendar: false,
      hide_side_toolbar: false,
      save_image: true,
      support_host: 'https://www.tradingview.com',
      studies,
    };

    script.innerHTML = JSON.stringify(config);

    let loaded = false;
    script.onload = () => {
      loaded = true;
      setStatus('ready');
    };
    script.onerror = () => {
      setStatus('error');
    };

    const timeout = window.setTimeout(() => {
      const iframeExists = Boolean(container.querySelector('iframe'));
      if (!loaded && !iframeExists) {
        setStatus('error');
      } else {
        setStatus('ready');
      }
    }, 9000);

    container.appendChild(script);

    return () => {
      window.clearTimeout(timeout);
      container.innerHTML = '';
    };
  }, [symbol, interval, studyKey, isOnline, reloadNonce, enabledIndicators.ema20, enabledIndicators.ema50, enabledIndicators.ema200, enabledIndicators.rsi, enabledIndicators.macd]);

  return (
    <div className="relative h-[420px] w-full overflow-hidden rounded-2xl border border-[#1E2D47] bg-[#0A101D] sm:h-[500px] lg:h-[580px]">
      <div
        ref={containerRef}
        dir="ltr"
        className="tradingview-widget-container h-full w-full"
      />

      {status === 'loading' && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0A101D]/90 px-4 text-center">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#D4AF37]/25 border-t-[#D4AF37]" />
          <p className="text-sm font-medium text-slate-200">جاري تحميل الشارت المباشر من TradingView...</p>
          <p className="text-xs text-slate-400">يتم تجهيز المؤشرات الفنية المحددة</p>
        </div>
      )}

      {status === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#0A101D] px-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
            {isOnline ? <AlertTriangle className="h-6 w-6" /> : <WifiOff className="h-6 w-6" />}
          </div>
          <div className="max-w-sm space-y-1.5">
            <h3 className="text-base font-bold text-slate-100">
              {isOnline ? 'البيانات الحية غير متاحة حالياً' : 'أنت غير متصل بالإنترنت'}
            </h3>
            <p className="text-xs leading-relaxed text-slate-400">
              تعذر تحميل شارت TradingView المباشر. لا يقوم التطبيق باختلاق أسعار بديلة حرصاً على الدقة.
              يمكنك إعادة المحاولة أو رفع لقطة شاشة لتحليلها بالذكاء الاصطناعي.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/15 px-4 py-2 text-sm font-medium text-[#F4D97B] hover:bg-[#D4AF37]/25 transition-colors cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            إعادة تحميل الشارت
          </button>
        </div>
      )}
    </div>
  );
}
