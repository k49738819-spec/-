import {useState} from 'react';
import {Download, X, Share2, PlusSquare} from 'lucide-react';
import {usePWAInstall} from '@/src/hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  onOpenInstallGuide?: () => void;
}

export function PWAInstallButton({compact = false, onOpenInstallGuide}: PWAInstallButtonProps) {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }
    onOpenInstallGuide?.();
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] ${
          compact
            ? 'min-h-[40px] px-3 py-1.5 text-xs border border-[#D4AF37]/45 bg-[#D4AF37]/10 text-[#F4D97B] hover:bg-[#D4AF37]/20'
            : 'min-h-[44px] px-4 py-2 text-sm bg-[#D4AF37] text-[#070B14] hover:bg-[#E5C158]'
        }`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{compact ? 'تثبيت' : 'تثبيت التطبيق'}</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#1E2D47] bg-[#0E1626] p-6">
            <div className="flex items-start justify-between gap-4">
              <h3 id="ios-install-title" className="text-lg font-bold text-[#F1F5F9]">
                تثبيت مفتاح تداول على iPhone / iPad
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="إغلاق"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-[#131E33] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ol className="mt-4 space-y-3 text-sm leading-relaxed text-slate-300">
              <li className="flex items-center gap-3">
                <Share2 className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                <span>اضغط على زر المشاركة في شريط Safari بالأسفل.</span>
              </li>
              <li className="flex items-center gap-3">
                <PlusSquare className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                <span>اختر «إضافة إلى الشاشة الرئيسية» ثم اضغط «إضافة».</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-6 min-h-[44px] w-full rounded-xl bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-[#070B14] hover:bg-[#E5C158] transition-colors cursor-pointer"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
}
