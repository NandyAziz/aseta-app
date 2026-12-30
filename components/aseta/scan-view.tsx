'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Square } from 'lucide-react';
import type { Merchant } from '@/lib/aseta';
import type { Transaction } from '@/types';
import { isNativePlatform, registerAppStateListener } from '@/lib/native';
import { QrisRoundUp } from './qris-roundup';

type CameraStatus = 'idle' | 'starting' | 'live' | 'denied' | 'unsupported';

/** Camera viewfinder with a safe fallback when permission or API is unavailable. */
function CameraFrame() {
  const [status, setStatus] = useState<CameraStatus>('idle');
  const [error, setError] = useState('');
  const statusRef = useRef<CameraStatus>('idle');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cancelledRef = useRef(false);
  const mountedRef = useRef(true);

  const updateStatus = useCallback((next: CameraStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const stopCamera = useCallback(() => {
    cancelledRef.current = true;
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const pauseForBackground = useCallback(() => {
    const current = statusRef.current;
    if (current !== 'live' && current !== 'starting') return;
    stopCamera();
    updateStatus('idle');
    setError('Kamera dijeda karena aplikasi tidak aktif. Ketuk Mulai Scan untuk melanjutkan.');
  }, [stopCamera, updateStatus]);

  useEffect(() => {
    mountedRef.current = true;
    let disposed = false;
    let removeAppState: (() => void) | null = null;
    const handleVisibility = () => {
      if (document.hidden) pauseForBackground();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    void registerAppStateListener(isActive => {
      if (!isActive) pauseForBackground();
    })
      .then(cleanup => {
        if (disposed) cleanup();
        else removeAppState = cleanup;
      })
      .catch(() => {});
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      removeAppState?.();
      mountedRef.current = false;
      stopCamera();
    };
  }, [pauseForBackground, stopCamera]);

  async function startCamera() {
    setError('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      updateStatus('unsupported');
      setError(
        typeof window !== 'undefined' && !window.isSecureContext
          ? 'Kamera hanya bisa diakses lewat HTTPS atau localhost.'
          : 'Browser ini tidak mendukung akses kamera.',
      );
      return;
    }
    cancelledRef.current = false;
    updateStatus('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      if (cancelledRef.current || !mountedRef.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      if (cancelledRef.current || !mountedRef.current) {
        stopCamera();
        return;
      }
      updateStatus('live');
    } catch (err) {
      const wasCancelled = cancelledRef.current || !mountedRef.current;
      stopCamera();
      if (wasCancelled) return;
      const name = err instanceof DOMException ? err.name : '';
      updateStatus('denied');
      setError(
        name === 'NotAllowedError' || name === 'SecurityError'
          ? isNativePlatform()
            ? 'Izin kamera ditolak. Buka Pengaturan Android → Aplikasi → ASETA → Izin → Kamera, lalu coba lagi.'
            : 'Izin kamera ditolak. Izinkan akses kamera di pengaturan browser lalu coba lagi.'
          : name === 'NotFoundError' || name === 'OverconstrainedError'
            ? 'Tidak ada kamera yang bisa diakses di perangkat ini.'
            : name === 'NotReadableError' || name === 'AbortError'
              ? 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.'
              : 'Kamera gagal dimuat. Gunakan preset di panel Pembulatan QRIS untuk tetap menabung.',
      );
    }
  }

  function stopCameraAndReset() {
    stopCamera();
    updateStatus('idle');
    setError('');
  }

  const isLive = status === 'live';

  return (
    <section
      aria-labelledby="camera-title"
      className="overflow-hidden rounded-2xl border border-hairline bg-surface"
    >
      <h2 id="camera-title" className="sr-only">
        Scan QRIS
      </h2>

      <div className="relative flex h-64 w-full items-center justify-center overflow-hidden bg-[var(--bg-viewfinder)]">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          aria-label="Pratinjau kamera QRIS"
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
            isLive ? 'opacity-100' : 'opacity-0'
          }`}
        />

        <span className="absolute left-3 top-3 z-20 rounded-full bg-black/35 px-3 py-1 text-[11px] font-medium text-white/90 backdrop-blur-sm">
          Mode Simulasi QRIS
        </span>
        {isLive && (
          <span className="absolute right-3 top-3 z-20 rounded-full bg-black/35 px-2.5 py-1 text-[11px] font-medium text-white/90">
            Kamera aktif
          </span>
        )}

        {!isLive && (
          <div className="relative z-10 flex max-w-[260px] flex-col items-center px-4 text-center">
            <CameraOff className="size-7 text-white/40" strokeWidth={1.5} aria-hidden />
            <p
              role="status"
              aria-live="polite"
              className="mt-2.5 text-xs leading-relaxed text-white/70"
            >
              {status === 'starting'
                ? 'Meminta izin kamera...'
                : error || 'Arahkan kamera ke kode QRIS merchant untuk mulai.'}
            </p>
          </div>
        )}

        {/* Thin viewfinder corners stay above both the feed and the fallback. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-5 bottom-5 top-14 z-10">
          <span className="absolute left-0 top-0 h-6 w-6 border-l border-t border-white/80" />
          <span className="absolute right-0 top-0 h-6 w-6 border-r border-t border-white/80" />
          <span className="absolute bottom-0 left-0 h-6 w-6 border-b border-l border-white/80" />
          <span className="absolute bottom-0 right-0 h-6 w-6 border-b border-r border-white/80" />
        </div>
      </div>

      <div className="p-4">
        <button
          type="button"
          onClick={isLive || status === 'starting' ? stopCameraAndReset : startCamera}
          disabled={status === 'starting'}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-dark active:bg-brand-dark disabled:cursor-not-allowed disabled:bg-subtle disabled:text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          {isLive ? (
            <>
              <Square className="size-4" strokeWidth={1.75} aria-hidden /> Hentikan Scan
            </>
          ) : (
            <>
              <Camera className="size-4" strokeWidth={1.75} aria-hidden /> Mulai Scan
            </>
          )}
        </button>
        <p className="mt-2.5 text-[11px] leading-relaxed text-ink-muted">
          Kamera hanya untuk pratinjau simulasi — tidak ada transaksi nyata. Pembulatan receh
          dilakukan lewat preset atau nominal manual di panel bawah.
        </p>
      </div>
    </section>
  );
}

type Props = {
  dailyCap: number;
  remainingCap: number;
  walletBalance: number;
  onPay: (merchant: Merchant) => void;
  onManualPay: (amount: number) => boolean;
  onSaveDailyCap: (value: number) => void;
  lastTransaction?: Transaction | null;
  canUndo?: boolean;
  onUndo?: () => void;
  onShowReceipt?: (tx: Transaction) => void;
};

export function ScanView(props: Props) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      <CameraFrame />
      <QrisRoundUp {...props} />
    </div>
  );
}
