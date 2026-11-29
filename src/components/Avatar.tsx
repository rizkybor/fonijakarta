import Image from "next/image";

export const DEFAULT_AVATAR = "/image/avatar-default.svg";

/** Foto atlet dengan fallback siluet default. Dipakai situs publik dan admin. */
export default function Avatar({ src, alt, size = 40, className = "" }: { src?: string | null; alt: string; size?: number; className?: string }) {
  return (
    <span className={`relative inline-block shrink-0 overflow-hidden rounded-xl bg-foni-navy ${className}`} style={{ width: size, height: size }}>
      <Image src={src || DEFAULT_AVATAR} alt={alt} fill unoptimized sizes={`${size}px`} className="object-cover" />
    </span>
  );
}
