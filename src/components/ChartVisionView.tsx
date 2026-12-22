import {useEffect, useRef, useState, type ChangeEvent, type DragEvent} from 'react';
import {
  Camera,
  Upload,
  ScanLine,
  X,
  RefreshCw,
  AlertTriangle,
  Sparkles,
  SwitchCamera,
  Loader2,
  ImageIcon,
  Trash2,
} from 'lucide-react';
import {MARKETS, TIMEFRAMES} from '@/src/data/markets';
import type {
  ChartAnalysisResult,
  MarketInstrument,
  RiskPrefill,
  SavedAnalysis,
  TimeframeOption,
} from '@/src/types/trading';
import {SignalCard} from '@/src/components/SignalCard';

interface ChartVisionViewProps {
  selectedMarket: MarketInstrument;
  selectedTimeframe: TimeframeOption;
  onSaveAnalysis: (item: SavedAnalysis) => void;
  onSendToRiskCalculator: (prefill: RiskPrefill) => void;
}

interface CompressedImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
  thumbnailDataUrl: string;
}

async function compressImageSource(fileOrBlob: Blob): Promise<CompressedImage> {
  const objectUrl = URL.createObjectURL(fileOrBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
      el.src = objectUrl;
    });

    const maxEdge = 1600;
    let width = img.naturalWidth;
    let height = img.naturalHeight;
    if (width > maxEdge || height > maxEdge) {
      const ratio = Math.min(maxEdge / width, maxEdge / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('تعذر تجهيز الصورة للتحليل');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const mimeType = 'image/jpeg';
    const dataUrl = canvas.toDataURL(mimeType, 0.86);
    const base64 = dataUrl.split(',')[1] ?? '';

    // Compact thumbnail for localStorage history
    const thumbMax = 360;
    const tRatio = Math.min(1, thumbMax / Math.max(width, height));
    const tCanvas = document.createElement('canvas');
    tCanvas.width = Math.round(width * tRatio);
    tCanvas.height = Math.round(height * tRatio);
    const tCtx = tCanvas.getContext('2d');
    tCtx?.drawImage(canvas, 0, 0, tCanvas.width, tCanvas.height);
    const thumbnailDataUrl = tCanvas.toDataURL('image/jpeg', 0.65);

    return {dataUrl, base64, mimeType, thumbnailDataUrl};
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ChartVisionView({
  selectedMarket,
  selectedTimeframe,
  onSaveAnalysis,
  onSendToRiskCalculator,
}: ChartVisionViewProps) {
  const [marketHint, setMarketHint] = useState(selectedMarket.symbol);
  const [timeframeHint, setTimeframeHint] = useState<string>(selectedTimeframe.value);
  const [note, setNote] = useState('');

  const [aiStatus, setAiStatus] = useState<'checking' | 'ready' | 'unavailable'>('checking');
  const [aiStatusMessage, setAiStatusMessage] = useState('');

  const [image, setImage] = useState<CompressedImage | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [result, setResult] = useState<ChartAnalysisResult | null>(null);
  const [analyzedAt, setAnalyzedAt] = useState<string | undefined>(undefined);

  useEffect(() => {
    setMarketHint(selectedMarket.symbol);
  }, [selectedMarket.symbol]);

  useEffect(() => {
    setTimeframeHint(selectedTimeframe.value);
  }, [selectedTimeframe.value]);

  // Check secure server availability (never touches API key on client)
  useEffect(() => {
    let active = true;
    fetch('/api/status')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('status failed'))))
      .then((data: {aiVisionAvailable?: boolean; message?: string}) => {
        if (!active) return;
        setAiStatus(data.aiVisionAvailable ? 'ready' : 'unavailable');
        setAiStatusMessage(data.message ?? '');
      })
      .catch(() => {
        if (!active) return;
        setAiStatus('unavailable');
        setAiStatusMessage('تعذر التحقق من حالة خادم التحليل الذكي حالياً.');
      });
    return () => {
      active = false;
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const openCamera = async (requestedFacing: 'environment' | 'user' = facingMode) => {
    setCameraError(null);
    setAnalysisError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'متصفحك الحالي لا يدعم البث المباشر للكاميرا داخل هذه النافذة. يمكنك استخدام زر "التقاط بكاميرا الهاتف" أو رفع صورة من المعرض.',
      );
      return;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: {ideal: requestedFacing},
          width: {ideal: 1920},
          height: {ideal: 1080},
        },
        audio: false,
      });
      streamRef.current = stream;
      setFacingMode(requestedFacing);
      setIsCameraOpen(true);

      // Attach stream after render
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError(
          'تم رفض إذن الكاميرا. اسمح للتطبيق باستخدام الكاميرا من إعدادات المتصفح، أو استخدم خيار رفع صورة / كاميرا النظام.',
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError('لم يتم العثور على كاميرا متاحة على هذا الجهاز. يمكنك رفع لقطة شاشة من المعرض.');
      } else {
        setCameraError(
          'تعذر تشغيل الكاميرا المباشرة حالياً. جرب زر "كاميرا النظام" أو رفع صورة من المعرض.',
        );
      }
    }
  };

  const captureFromCamera = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9),
    );
    stopCamera();
    if (!blob) {
      setAnalysisError('تعذر التقاط الصورة من الكاميرا.');
      return;
    }

    try {
      const compressed = await compressImageSource(blob);
      setImage(compressed);
      setResult(null);
      setAnalysisError(null);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'تعذر معالجة الصورة.');
    }
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setCameraError(null);
    setAnalysisError(null);

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setAnalysisError('يرجى اختيار صورة بصيغة JPG أو PNG أو WebP فقط.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setAnalysisError('حجم الصورة كبير جداً. يرجى اختيار صورة أقل من 15 ميجابايت.');
      return;
    }

    try {
      const compressed = await compressImageSource(file);
      setImage(compressed);
      setResult(null);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'تعذر قراءة الصورة المختارة.');
    }
  };

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    void handleFileSelected(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFileSelected(file);
  };

  const handleAnalyze = async () => {
    if (!image) return;
    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const response = await fetch('/api/analyze-chart', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          imageBase64: image.base64,
          mimeType: image.mimeType,
          symbol: marketHint,
          timeframe: timeframeHint,
          note: note.trim(),
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        analysis?: ChartAnalysisResult;
        analyzedAt?: string;
        message?: string;
        error?: string;
      } | null;

      if (!response.ok || !payload?.analysis) {
        setAnalysisError(
          payload?.message || 'تعذر إتمام تحليل الشارت حالياً. يرجى المحاولة مرة أخرى.',
        );
        return;
      }

      const timestamp = payload.analyzedAt || new Date().toISOString();
      setResult(payload.analysis);
      setAnalyzedAt(timestamp);

      onSaveAnalysis({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: timestamp,
        symbol: payload.analysis.detectedSymbol || marketHint,
        timeframe: payload.analysis.detectedTimeframe || timeframeHint,
        note: note.trim() || undefined,
        thumbnailDataUrl: image.thumbnailDataUrl,
        result: payload.analysis,
      });
    } catch {
      setAnalysisError(
        'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مرة أخرى.',
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const clearImage = () => {
    setImage(null);
    setResult(null);
    setAnalysisError(null);
    setAnalyzedAt(undefined);
  };

  return (
    <div className="space-y-5">
      {/* Header Intro */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#F1F5F9] sm:text-2xl">
            تحليل الشارت بالكاميرا والذكاء الاصطناعي
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            صوّر شاشة التداول أو ارفع لقطة شاشة لتحليل الشموع، الاتجاه، الدعوم والمقاومات عبر خادم آمن.
          </p>
        </div>
        {aiStatus === 'unavailable' && (
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {aiStatusMessage || 'خدمة التحليل الذكي غير متاحة حالياً'}
          </p>
        )}
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={onInputChange}
      />
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={onInputChange}
      />

      {/* Capture / Upload Split on Desktop */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Upload / Camera Workspace */}
        <div className="space-y-4 lg:col-span-7">
          {isCameraOpen ? (
            <div className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/50 bg-black">
              <video
                ref={videoRef}
                playsInline
                muted
                className="aspect-[4/3] w-full object-cover sm:aspect-[16/10]"
              />
              {/* Alignment Reticle Overlay */}
              <div className="pointer-events-none absolute inset-4 rounded-xl border border-dashed border-[#D4AF37]/70" />
              <p className="pointer-events-none absolute top-3 right-3 rounded-md bg-black/70 px-2.5 py-1 text-[11px] text-[#F4D97B]">
                أظهر الشموع ومحور الأسعار على اليمين بوضوح
              </p>

              <div className="flex items-center justify-between gap-3 bg-[#070B14]/95 px-4 py-3">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#1E2D47] px-3.5 text-xs font-medium text-slate-300 hover:bg-[#131E33] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                  إلغاء
                </button>

                <button
                  type="button"
                  onClick={() => void captureFromCamera()}
                  className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-[#F4D97B]/40 bg-[#D4AF37] text-[#070B14] transition-transform active:scale-95 cursor-pointer"
                  aria-label="التقاط الصورة"
                >
                  <Camera className="h-6 w-6" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void openCamera(facingMode === 'environment' ? 'user' : 'environment')
                  }
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#1E2D47] px-3.5 text-xs font-medium text-slate-300 hover:bg-[#131E33] cursor-pointer"
                  aria-label="تبديل الكاميرا"
                >
                  <SwitchCamera className="h-4 w-4" />
                  تبديل
                </button>
              </div>
            </div>
          ) : image ? (
            <div className="overflow-hidden rounded-2xl border border-[#1E2D47] bg-[#0E1626]">
              <div className="relative bg-[#070B14]">
                <img
                  src={image.dataUrl}
                  alt="معاينة صورة الشارت المختارة للتحليل"
                  className="max-h-[420px] w-full object-contain"
                />
                {isAnalyzing && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#070B14]/85 backdrop-blur-xs">
                    <Loader2 className="h-9 w-9 animate-spin text-[#D4AF37]" />
                    <p className="text-sm font-bold text-[#F4D97B]">جاري فحص الشموع والمستويات...</p>
                    <p className="text-xs text-slate-300">
                      يتم تحليل الصورة بأمان عبر خادم TRADING KEY
                    </p>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1E2D47] p-3">
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                  <ImageIcon className="h-4 w-4 text-[#D4AF37]" />
                  جاهزة للتحليل
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    disabled={isAnalyzing}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#1E2D47] px-3 text-xs font-medium text-slate-300 hover:bg-[#131E33] disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    تغيير الصورة
                  </button>
                  <button
                    type="button"
                    onClick={clearImage}
                    disabled={isAnalyzing}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-500/30 px-3 text-xs font-medium text-red-400 hover:bg-red-500/10 disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    حذف
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex min-h-[290px] flex-col items-center justify-center gap-5 rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                isDragging
                  ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                  : 'border-[#1E2D47] bg-[#0E1626]'
              }`}
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 text-[#D4AF37]">
                <ScanLine className="h-8 w-8" />
              </div>

              <div className="max-w-md space-y-1.5">
                <h2 className="text-base font-bold text-[#F1F5F9]">
                  التقط صورة للشارت أو ارفع لقطة شاشة
                </h2>
                <p className="text-xs leading-relaxed text-slate-400">
                  لأفضل دقة، اجعل محور الأسعار واضحاً، وتجنب اللمعان أو قص الشاشة. لا يخترع النظام أرقاماً عندما تكون الصورة غير واضحة.
                </p>
              </div>

              <div className="grid w-full max-w-md grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => void openCamera('environment')}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-sm font-bold text-[#070B14] transition-colors hover:bg-[#E5C158] cursor-pointer"
                >
                  <Camera className="h-4 w-4" />
                  فتح الكاميرا
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#293D5E] bg-[#131E33] px-4 py-2.5 text-sm font-semibold text-[#F1F5F9] transition-colors hover:border-[#D4AF37]/50 cursor-pointer"
                >
                  <Upload className="h-4 w-4 text-[#D4AF37]" />
                  رفع من المعرض
                </button>
              </div>

              <button
                type="button"
                onClick={() => nativeCameraInputRef.current?.click()}
                className="text-xs font-medium text-slate-400 underline underline-offset-4 hover:text-[#F4D97B] cursor-pointer"
              >
                أو استخدم كاميرا النظام (مناسب لبعض هواتف Android)
              </button>
            </div>
          )}

          {cameraError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div className="space-y-2">
                <p>{cameraError}</p>
                <button
                  type="button"
                  onClick={() => nativeCameraInputRef.current?.click()}
                  className="font-semibold text-[#F4D97B] underline underline-offset-4 cursor-pointer"
                >
                  التقاط صورة عبر كاميرا الهاتف
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Context & Submit Panel */}
        <div className="space-y-4 rounded-2xl border border-[#1E2D47] bg-[#0E1626] p-4 sm:p-5 lg:col-span-5">
          <h2 className="text-base font-bold text-[#F1F5F9]">إعدادات قراءة الصورة</h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">الزوج / السوق</span>
              <select
                value={marketHint}
                onChange={(e) => setMarketHint(e.target.value)}
                dir="ltr"
                className="min-h-[44px] w-full rounded-xl border border-[#1E2D47] bg-[#070B14] px-3 font-mono text-sm text-white focus:border-[#D4AF37]"
              >
                {MARKETS.map((m) => (
                  <option key={m.id} value={m.symbol}>
                    {m.symbol}
                  </option>
                ))}
                <option value="Auto-detect">Auto-detect</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">الإطار الزمني</span>
              <select
                value={timeframeHint}
                onChange={(e) => setTimeframeHint(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#1E2D47] bg-[#070B14] px-3 text-sm text-white focus:border-[#D4AF37]"
              >
                {TIMEFRAMES.map((tf) => (
                  <option key={tf.value} value={tf.value}>
                    {tf.label}
                  </option>
                ))}
                <option value="unknown">كشف تلقائي من الصورة</option>
              </select>
            </label>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-300">
              ملاحظة اختيارية للتركيز (مثلاً: كسر دعم، تباين RSI)
            </span>
            <textarea
              rows={3}
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="اكتب ما تريد التركيز عليه في الشارت..."
              className="w-full rounded-xl border border-[#1E2D47] bg-[#070B14] p-3 text-sm text-white placeholder:text-slate-600 focus:border-[#D4AF37]"
            />
          </label>

          <button
            type="button"
            onClick={() => void handleAnalyze()}
            disabled={!image || isAnalyzing}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-3 text-sm font-bold text-[#070B14] transition-colors hover:bg-[#E5C158] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                جاري التحليل بالذكاء الاصطناعي...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                تحليل الصورة الآن
              </>
            )}
          </button>

          {analysisError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs leading-relaxed text-red-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{analysisError}</span>
            </div>
          )}

          <p className="border-t border-[#1E2D47] pt-3 text-[11px] leading-relaxed text-slate-400">
            تُرسل الصورة عبر خادم آمن ولا تُحفظ مفاتيح الواجهة في جهازك مطلقاً. لا يُعد التحليل توصية مالية مضمونة.
          </p>
        </div>
      </div>

      {/* Analysis Result */}
      {result && (
        <div className="pt-2">
          <SignalCard
            result={result}
            symbolFallback={marketHint}
            timeframeFallback={timeframeHint}
            analyzedAt={analyzedAt}
            onSendToRiskCalculator={onSendToRiskCalculator}
          />
        </div>
      )}
    </div>
  );
}
