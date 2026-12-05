import { useState } from 'react';

const UISI_LOGO_SRC = '/assets/uisi-logo.jpeg';

interface UisiLogoProps {
  variant?: 'light' | 'framed';
  size?: number;
}

export function UisiLogo({ variant = 'light', size = 36 }: UisiLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex shrink-0 items-center justify-center rounded-lg bg-uisi-800 text-xs font-bold tracking-tight text-white"
        aria-label="Logo UISI"
      >
        UISI
      </div>
    );
  }

  if (variant === 'framed') {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1 shadow-sm ring-1 ring-black/5"
      >
        <img
          src={UISI_LOGO_SRC}
          alt="Logo Universitas Internasional Semen Indonesia (UISI)"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-md"
    >
      <img
        src={UISI_LOGO_SRC}
        alt="Logo Universitas Internasional Semen Indonesia (UISI)"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="h-full w-full object-contain mix-blend-multiply"
      />
    </div>
  );
}
