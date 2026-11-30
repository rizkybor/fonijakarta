import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { Megaphone, ArrowUpRight } from "lucide-react";
import { createServerSupabase } from "@/lib/supabase/server";
import type { AnnouncementRow } from "@/lib/validations/pengumuman";

const STYLE: Record<string, { box: string; icon: string }> = {
  info: { box: "border-foni-navy/20 bg-foni-navy/[0.04]", icon: "bg-foni-navy text-foni-orange" },
  success: { box: "border-emerald-200 bg-emerald-50", icon: "bg-emerald-600 text-white" },
  warning: { box: "border-foni-orange/50 bg-foni-orange/[0.08]", icon: "bg-foni-orange text-foni-navy" },
  danger: { box: "border-red-200 bg-red-50", icon: "bg-red-600 text-white" },
};

/** Banner pengumuman aktif untuk peran yang sedang login (RLS menyaring audience & jadwal). */
async function AnnouncementBannerInner() {
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("announcements").select("id, title, body, kind, link_href, link_label, image").order("sort_order").order("created_at", { ascending: false }).limit(3);
  const items = (data ?? []) as Pick<AnnouncementRow, "id" | "title" | "body" | "kind" | "link_href" | "link_label" | "image">[];
  if (items.length === 0) return null;
  return (
    <div className="mb-5 space-y-3">
      {items.map((a) => {
        const st = STYLE[a.kind] ?? STYLE.info;
        return (
          <div key={a.id} className={`overflow-hidden rounded-xl border ${st.box}`}>
            {a.image ? <div className="relative h-36 w-full bg-slate-100 sm:h-44"><Image src={a.image} alt="" fill unoptimized sizes="100vw" className="object-cover" /></div> : null}
            <div className="flex gap-3 p-4">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${st.icon}`}><Megaphone className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold text-slate-900">{a.title}</p>
                {a.body ? <p className="mt-0.5 text-[13px] leading-relaxed text-slate-700">{a.body}</p> : null}
                {a.link_href ? <Link href={a.link_href} target={a.link_href.startsWith("/") ? undefined : "_blank"} className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-foni-navy hover:underline">{a.link_label || "Buka tautan"} <ArrowUpRight className="h-3.5 w-3.5" /></Link> : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Dialirkan terpisah agar kueri pengumuman tidak menahan isi dashboard. */
export default function AnnouncementBanner() {
  return <Suspense fallback={null}><AnnouncementBannerInner /></Suspense>;
}
