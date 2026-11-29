import "server-only";

import Link from "next/link";
import Image from "next/image";
import { Pencil, ExternalLink, Star } from "lucide-react";
import { createServerSupabase } from "@/lib/supabase/server";
import { PAGE_SIZE, pageRangePlusOne, splitPage, likePattern } from "@/lib/paging";
import { Badge, IndexTd, Td, buttonClass, trClass } from "@/components/admin/ui";
import DeleteButton from "@/components/admin/DeleteButton";
import RowLink from "@/components/admin/RowLink";
import type { Berita } from "@/lib/validations/berita";
import { deleteBerita } from "./actions";

export type BeritaFilters = { q?: string; category?: string; status?: string; featured?: string };
type Row = Pick<Berita, "id" | "slug" | "title" | "category" | "image" | "featured" | "is_published" | "published_at">;

export async function fetchBerita(filters: BeritaFilters, page: number) {
  const supabase = await createServerSupabase();
  const [from, to] = pageRangePlusOne(page);
  let q = supabase
    .from("berita")
    .select("id, slug, title, category, image, featured, is_published, published_at")
    .order("published_at", { ascending: false })
    .range(from, to);
  if (filters.q) q = q.ilike("title", likePattern(filters.q));
  if (filters.category) q = q.eq("category", filters.category);
  if (filters.status === "published") q = q.eq("is_published", true);
  if (filters.status === "draft") q = q.eq("is_published", false);
  if (filters.featured === "1") q = q.eq("featured", true);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return splitPage((data ?? []) as Row[]);
}

const fmt = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });

export function renderBeritaRows(rows: Row[], page: number) {
  const offset = (page - 1) * PAGE_SIZE;
  return rows.map((row, i) => (
    <RowLink key={row.id} href={`/admin/berita/${row.id}`} className={trClass}>
      <IndexTd n={offset + i + 1} />
      <Td>
        <div className="flex items-center gap-3">
          <div className="relative h-8 w-12 shrink-0 overflow-hidden rounded bg-slate-100">
            {row.image ? <Image src={row.image} alt="" fill unoptimized sizes="56px" className="object-cover" /> : null}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-medium text-slate-900">
              {row.featured ? <Star className="h-3.5 w-3.5 shrink-0 fill-foni-orange text-foni-orange" aria-label="Sorotan" /> : null}
              <span className="truncate">{row.title}</span>
            </div>
            <div className="truncate text-[11.5px] leading-4 text-slate-400">/berita/{row.slug}</div>
          </div>
        </div>
      </Td>
      <Td className="hidden md:table-cell">{row.category}</Td>
      <Td className="hidden md:table-cell whitespace-nowrap">{fmt(row.published_at)}</Td>
      <Td>{row.is_published ? <Badge tone="success">Terbit</Badge> : <Badge>Draf</Badge>}</Td>
      <Td align="right">
        <div className="flex items-center justify-end gap-0.5">
          {row.is_published ? <Link href={`/berita/${row.slug}`} target="_blank" title="Lihat di situs" className={buttonClass("ghost", "sm", "px-2")}><ExternalLink className="h-3.5 w-3.5" /></Link> : null}
          <Link href={`/admin/berita/${row.id}`} className={buttonClass("ghost", "sm")}><Pencil className="h-3.5 w-3.5" /> Ubah</Link>
          <DeleteButton label={row.title} action={deleteBerita.bind(null, row.id)} />
        </div>
      </Td>
    </RowLink>
  ));
}
