import { useState } from 'react';

interface AvatarImgProps {
  src: string;
  alt: string;
  fallbackText: string;
  className?: string;
}

export function AvatarImg({ src, alt, fallbackText, className = 'h-10 w-10' }: AvatarImgProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${className} shrink-0 rounded-full bg-[#E9F3F4] text-[#0E6F78] flex items-center justify-center font-medium text-xs select-none border border-[#DDE4E8]`}
      >
        {fallbackText}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} shrink-0 rounded-full object-cover object-top border border-[#DDE4E8]`}
    />
  );
}
