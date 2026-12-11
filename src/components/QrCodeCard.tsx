import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, QrCode } from 'lucide-react';
import { cn } from './ui/Primitives';

export function QrCodeCard({
  url,
  title,
  subtitle,
  downloadFileName,
  darkCard = false,
  onDownload,
  className,
}: {
  url: string;
  title: string;
  subtitle?: string;
  downloadFileName: string;
  darkCard?: boolean;
  onDownload?: () => void;
  className?: string;
}) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    setError(false);
    void QRCode.toDataURL(url, {
      width: 480,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#3b2c4c',
        light: '#ffffff',
      },
    })
      .then((res) => {
        if (active) setDataUrl(res);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [url]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = downloadFileName.endsWith('.png')
      ? downloadFileName
      : `${downloadFileName}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    onDownload?.();
  };

  return (
    <div
      className={cn(
        'flex flex-col items-center rounded-2xl p-3.5 text-center',
        darkCard
          ? 'bg-cream text-plum shadow-[var(--shadow-lift)]'
          : 'border border-sand bg-white/85 text-plum',
        className,
      )}
    >
      <div className="grid size-32 place-items-center overflow-hidden rounded-xl border border-sand/80 bg-white p-1.5">
        {dataUrl ? (
          <img src={dataUrl} alt={title} className="size-full object-contain" />
        ) : error ? (
          <QrCode className="size-10 text-mist" />
        ) : (
          <span className="text-[0.68rem] text-mist">دا نولّد الرمز...</span>
        )}
      </div>

      <p className="mt-2 flex items-center justify-center gap-1 text-[0.72rem] font-semibold text-plum">
        <QrCode className="size-3.5 text-orchid" />
        {title}
      </p>
      {subtitle && <p className="mt-0.5 text-[0.65rem] text-mist">{subtitle}</p>}

      <button
        type="button"
        disabled={!dataUrl}
        onClick={handleDownload}
        className="chip mt-2.5 cursor-pointer border border-lilac bg-lilac-soft/60 px-3 py-1.5 text-[0.7rem] font-semibold text-orchid-deep transition hover:bg-lilac-soft disabled:opacity-50"
      >
        <Download className="size-3.5" />
        تحميل QR (PNG)
      </button>
    </div>
  );
}
