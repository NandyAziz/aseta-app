'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Square } from 'lucide-react';
import type { Merchant } from '@/lib/aseta';
import { QrisRoundUp } from './qris-roundup';

type CameraStatus = 'idle' | 'starting' | 'live' | 'denied' | 'unsupported';

/** Camera preview with a safe fallback when permission or API is unavailable. */
function CameraFrame() {
  const [status, setStatus] = useState<CameraStatus>('idle');
  const [error, setError] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  async function startCamera() {
    setError('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setStatus('unsupported');
      setError(
        typeof window !== 'undefined' && !window.isSecureContext
          ? 'Kamera hanya bisa diakses lewat HTTPS atau localhost.'
          : 'Browser ini tidak mendukung akses kamera.',
      );
      return;
    }
    setStatus('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setStatus('live');
    } catch (err) {
      stopCamera();
      const name = err instanceof DOMException ? err.name : '';
      setStatus('denied');
      setError(
        name === 'NotAllowedError' || name === 'SecurityError'
          ? 'Izin kamera ditolak. Izinkan akses kamera di pengaturan browser lalu coba lagi.'
          : name === 'NotFoundError' || name === 'OverconstrainedError'
            ? 'Tidak ada kamera yang bisa diakses di perangkat ini.'
            : 'Kamera gagal dimuat. Gunakan preset di panel Pembulatan QRIS untuk tetap menabung.',
      );
    }
  }

  function stopCameraAndReset() {
    stopCamera();
    setStatus('idle');
    setError('');
  }

  const isLive = status === 'live';

  return (
    <section aria-labelledby="camera-title" className="rounded-3xl border border-line bg-white p-5 md:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 id="camera-title" className="text-sm font-semibold text-muted">Scan QRIS</h2>
        <span className="rounded-full bg-ivory px-2.5 py-1 text-[11px] font-semibold text-muted">
          {isLive ? 'Kamera aktif' : 'Mode simulasi'}
        </span>
      </div>

      <div className="relative mt-4 flex h-56 w-full max-w-full items-center justify-center overflow-hidden rounded-2xl bg-slate-900 sm:h-64 lg:h-56">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          aria-label="Pratinjau kamera QRIS"
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${isLive ? 'opacity-100' : 'opacity-0'}`}
        />
        {!isLive && (
          <div className="relative z-10 flex max-w-xs flex-col items-center px-6 text-center">
            <CameraOff className="h-8 w-8 text-emerald-300/70" aria-hidden />
            <p role="status" aria-live="polite" className="mt-2 text-xs leading-snug text-emerald-100">
              {status === 'starting'
                ? 'Meminta izin kamera...'
                : error || 'Arahkan kamera ke kode QRIS merchant untuk mulai.'}
            </p>
          </div>
        )}
        {/* Thin viewfinder brackets, always visible above the feed. */}
        <div aria-hidden className="pointer-events-none absolute inset-5 z-10">
          <span className="absolute left-0 top-0 h-6 w-6 rounded-tl-lg border-l-2 border-t-2 border-emerald-300/80" />
          <span className="absolute right-0 top-0 h-6 w-6 rounded-tr-lg border-r-2 border-t-2 border-emerald-300/80" />
          <span className="absolute bottom-0 left-0 h-6 w-6 rounded-bl-lg border-b-2 border-l-2 border-emerald-300/80" />
          <span className="absolute bottom-0 right-0 h-6 w-6 rounded-br-lg border-b-2 border-r-2 border-emerald-300/80" />
        </div>
      </div>

      <button
        type="button"
        onClick={isLive || status === 'starting' ? stopCameraAndReset : startCamera}
        disabled={status === 'starting'}
        className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-slate-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        {isLive ? (
          <>
            <Square className="size-4" aria-hidden /> Hentikan Scan
          </>
        ) : (
          <>
            <Camera className="size-4" aria-hidden /> Mulai Scan
          </>
        )}
      </button>
      <p className="mt-2 text-[11px] leading-snug text-muted">
        Kamera hanya untuk pratinjau simulasi — tidak ada transaksi nyata. Pembulatan receh
        dilakukan lewat preset atau nominal manual di panel Pembulatan QRIS.
      </p>
    </section>
  );
}

type Props = {
  dailyCap: number;
  remainingCap: number;
  walletBalance: number;
  onPay: (merchant: Merchant) => void;
  onManualPay: (amount: number) => void;
  onSaveDailyCap: (value: number) => void;
};

export function ScanView(props: Props) {
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
      <div className="min-w-0 lg:col-span-5">
        <CameraFrame />
      </div>
      <div className="min-w-0 lg:col-span-7">
        <QrisRoundUp {...props} />
      </div>
    </div>
  );
}
