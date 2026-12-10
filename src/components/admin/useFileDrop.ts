"use client";

import { useRef, useState, type DragEvent } from "react";

/**
 * Drag & drop berkas ke area unggah. Pasang `...dropProps` di elemen area unggah,
 * dan pakai `dragging` untuk menyorot area saat berkas diseret di atasnya.
 * Penghitung enter/leave mencegah sorotan berkedip saat kursor melewati elemen anak.
 */
export function useFileDrop(onFiles: (files: File[]) => void, disabled = false) {
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);
  const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");

  const dropProps = {
    onDragEnter: (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current += 1;
      if (!disabled) setDragging(true);
    },
    onDragOver: (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = disabled ? "none" : "copy";
    },
    onDragLeave: (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setDragging(false);
    },
    onDrop: (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current = 0;
      setDragging(false);
      if (disabled) return;
      const files = Array.from(e.dataTransfer.files);
      if (files.length) onFiles(files);
    },
  };
  return { dragging, dropProps };
}

/** Kelas sorotan area unggah: biru navy saat berkas diseret, abu-abu biasa selain itu. */
export const dropZoneTone = (dragging: boolean) =>
  dragging ? "border-foni-navy bg-foni-navy/5 text-foni-navy ring-2 ring-foni-navy/15" : "border-slate-300 bg-slate-50 hover:border-slate-400 hover:bg-slate-100";
