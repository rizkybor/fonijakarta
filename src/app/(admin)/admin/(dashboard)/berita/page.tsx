import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Plus, Pencil, Search, ExternalLink, Star } from "lucide-react";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import DeleteButton from "@/components/admin/DeleteButton";
import { inputClass } from "@/components/admin/FormField";
import type { Berita } from "@/lib/validations/berita";
import { deleteBerita } from "./actions";

export const metadata: Metadata = { title: "Berita" };

export default async function AdminBeritaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; saved?: string }>;
}) {
  await requireAdmin();
  const { q = "", saved } = await searchParams;

  const supabase = await createServerSupabase();
  let query = supabase
    .from("berita")
    .select("id, slug, title, category, image, featured, is_published, published_at, updated_at")
    .order("published_at", { ascending: false })
    .limit(200);
  if (q.trim()) query = query.ilike("title", `%${q.trim()}%`);
  const { data, error } = await query;
  const rows = (data ?? []) as Pick<Berita, "id" | "slug" | "title" | "category" | "image" | "featured" | "is_published" | "published_at" | "updated_at">[];

  const fmt = (iso: string) =>
    new Date(iso).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });

  return (
    <>
      <PageHeader
        title="Berita"
        description="Kelola artikel yang tampil di halaman Berita."
        actions={
          <Link href="/admin/berita/new" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-foni-navy text-white text-sm font-bold hover:bg-foni-stardust">
            <Plus className="w-4 h-4" /> Tulis berita
          </Link>
        }
      />

      {saved ? (
        <p className="mb-4 text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-3">
          Berita tersimpan.
        </p>
      ) : null}
      {error ? (
        <p className="mb-4 text-sm font-medium text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">
          Gagal memuat: {error.message}
        </p>
      ) : null}

      <form className="mb-4 max-w-md relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
        <input name="q" defaultValue={q} placeholder="Cari judul..." className={`${inputClass} pl-11`} />
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-widest text-slate-500">
            <tr>
              <th className="text-left font-bold px-4 py-3">Judul</th>
              <th className="text-left font-bold px-4 py-3 hidden md:table-cell">Kategori</th>
              <th className="text-left font-bold px-4 py-3 hidden md:table-cell">Terbit</th>
              <th className="text-left font-bold px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Belum ada berita.</td></tr>
            ) : rows.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50/60">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-14 h-10 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                      {row.image ? <Image src={row.image} alt="" fill unoptimized className="object-cover" /> : null}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate max-w-[32ch] flex items-center gap-1.5">
                        {row.featured ? <Star className="w-3.5 h-3.5 text-foni-orange fill-foni-orange shrink-0" /> : null}
                        <span className="truncate">{row.title}</span>
                      </div>
                      <div className="text-xs text-slate-400 truncate">/berita/{row.slug}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 hidden md:table-cell text-slate-600">{row.category}</td>
                <td className="px-4 py-3 hidden md:table-cell text-slate-600">{fmt(row.published_at)}</td>
                <td className="px-4 py-3">
                  {row.is_published ? (
                    <span className="inline-flex px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">Terbit</span>
                  ) : (
                    <span className="inline-flex px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 text-xs font-bold">Draf</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    {row.is_published ? (
                      <Link href={`/berita/${row.slug}`} target="_blank" title="Lihat" className="p-2 rounded-lg text-slate-500 hover:bg-slate-100">
                        <ExternalLink className="w-4 h-4" />
                      </Link>
                    ) : null}
                    <Link href={`/admin/berita/${row.id}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-foni-navy hover:bg-slate-100">
                      <Pencil className="w-3.5 h-3.5" /> Ubah
                    </Link>
                    <DeleteButton label={row.title} action={deleteBerita.bind(null, row.id)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
