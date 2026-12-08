"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };
type DetectorCtor = { new (o: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> };
export type ScanFeedback = { tone: "ok" | "warn" | "err"; text: string } | null;

/**
 * Pemindai QR memakai kamera belakang HP (variant "full": layar penuh) atau kamera laptop/tablet di panel samping
 * (variant "panel"). Memakai BarcodeDetector bawaan peramban bila ada
 * (Chrome Android), selain itu jsQR (Safari iPhone). Kode yang sama diabaikan selama 3 detik agar tidak dobel.
 */
export default function QrScanner({ onCode, onClose, feedback, variant = "full" }: { onCode: (code: string) => void; onClose: () => void; feedback: ScanFeedback; variant?: "full" | "panel" }) {
  const panel = variant === "panel";
  const videoRef = useRef<HTMLVideoElement>(null);
  const cb = useRef(onCode);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => { cb.current = onCode; }, [onCode]);

  useEffect(() => {
    let stream: MediaStream | null = null, timer: ReturnType<typeof setTimeout> | null = null, stopped = false;
    let last = { code: "", at: 0 };
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const emit = (code: string) => {
      const now = Date.now();
      if (code === last.code && now - last.at < 3000) return;
      last = { code, at: now };
      cb.current(code);
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setError("Peramban ini tidak mendukung kamera. Gunakan Chrome atau Safari terbaru, lewat https."); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      } catch (e) {
        const name = e instanceof DOMException ? e.name : "";
        setError(name === "NotAllowedError" ? "Izin kamera ditolak. Izinkan kamera untuk situs ini di pengaturan peramban, lalu coba lagi." : name === "NotFoundError" ? "Kamera tidak ditemukan di perangkat ini." : "Kamera tidak bisa dibuka.");
        return;
      }
      if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
      const v = videoRef.current!;
      v.srcObject = stream;
      await v.play().catch(() => undefined);
      setReady(true);

      const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
      let detector: Detector | null = null;
      if (Ctor) {
        try { const f = (await Ctor.getSupportedFormats?.()) ?? ["qr_code"]; if (f.includes("qr_code")) detector = new Ctor({ formats: ["qr_code"] }); } catch { detector = null; }
      }
      const jsQR = detector ? null : (await import("jsqr")).default;

      const tick = async () => {
        if (stopped) return;
        try {
          if (v.readyState >= 2 && v.videoWidth) {
            if (detector) {
              const found = await detector.detect(v);
              if (found[0]?.rawValue) emit(found[0].rawValue);
            } else if (jsQR && ctx) {
              const scale = Math.min(1, 640 / v.videoWidth);
              canvas.width = Math.round(v.videoWidth * scale); canvas.height = Math.round(v.videoHeight * scale);
              ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
              const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const res = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
              if (res?.data) emit(res.data);
            }
          }
        } catch { /* bingkai gagal dibaca: coba lagi */ }
        timer = setTimeout(() => void tick(), 220);
      };
      void tick();
    })();

    return () => { stopped = true; if (timer) clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  return (
    <div className={panel ? "flex flex-col overflow-hidden rounded-xl bg-black text-white shadow-lg" : "fixed inset-0 z-[60] flex flex-col bg-black text-white"}
      role={panel ? "region" : "dialog"} aria-modal={panel ? undefined : true} aria-label="Pindai QR kartu FIDI atau tiket">
      <div className={cn("flex items-center justify-between px-4", panel ? "py-2.5" : "py-3")}>
        <span className="text-[14px] font-semibold">Pindai QR FIDI / tiket</span>
        <button type="button" onClick={onClose} className={cn("grid place-items-center rounded-full bg-white/10 hover:bg-white/20", panel ? "h-8 w-8" : "h-10 w-10")} aria-label="Tutup pemindai"><X className={panel ? "h-4 w-4" : "h-5 w-5"} /></button>
      </div>
      <div className={cn("relative overflow-hidden", panel ? "aspect-square" : "flex-1")}>
        <video ref={videoRef} playsInline muted className="absolute inset-0 h-full w-full object-cover" />
        {ready ? (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className={cn("aspect-square rounded-2xl border-[3px] border-white/85 shadow-[0_0_0_9999px_rgba(0,0,0,0.4)]", panel ? "w-[82%]" : "w-[80%] max-w-[420px]")} />
          </div>
        ) : null}
        {error ? <div className="absolute inset-x-4 top-1/3 rounded-xl bg-red-600/90 px-4 py-3 text-center text-[14px] font-medium">{error}</div> : null}
        {!ready && !error ? <div className="absolute inset-0 grid place-items-center text-[13px] text-white/70">Membuka kamera…</div> : null}
      </div>
      <div className={panel ? "px-3 pb-3 pt-3" : "px-4 pb-[max(env(safe-area-inset-bottom),16px)] pt-3"}>
        {feedback ? (
          <div className={cn("flex items-start gap-2 rounded-xl px-4 py-3 text-[15px] font-semibold",
            feedback.tone === "ok" ? "bg-emerald-600" : feedback.tone === "warn" ? "bg-amber-500 text-slate-900" : "bg-red-600")}>
            {feedback.tone === "ok" ? <Check className="mt-0.5 h-5 w-5 shrink-0" /> : <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        ) : (
          <p className="text-center text-[13px] text-white/70">Arahkan kamera ke QR kartu FIDI atau tiket peserta. Peserta langsung tercatat hadir.</p>
        )}
      </div>
    </div>
  );
}
