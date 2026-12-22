import {useState} from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'h-9 w-9 rounded-lg',
  md: 'h-11 w-11 rounded-xl',
  lg: 'h-16 w-16 rounded-2xl',
};

export function BrandLogo({size = 'sm', className = ''}: BrandLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={`relative shrink-0 overflow-hidden border border-[#D4AF37]/35 bg-[#070B14] ${SIZE_CLASSES[size]} ${className}`}
    >
      {!imgFailed ? (
        <img
          src="/src/assets/images/trading_key_logo_1797973388153.jpg"
          alt="شعار مفتاح تداول الذهبي"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <img
          src="/icon.svg"
          alt="شعار مفتاح تداول الذهبي"
          className="h-full w-full object-contain p-1"
        />
      )}
    </div>
  );
}
