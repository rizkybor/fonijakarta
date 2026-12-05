"use client";

import { useActionState, useState } from "react";
import { Check, Eye, EyeOff, Home, Lock } from "lucide-react";
import { Notice } from "@/components/admin/ui";
import SubmitRow from "@/components/admin/SubmitRow";
import { cn } from "@/lib/utils";
import { SITE_MENU, type MenuKey, type MenuSettings } from "@/lib/siteMenu";
import { saveMenuSettings, type MenuFormState } from "@/app/(admin)/admin/(dashboard)/menu/actions";

export default function MenuSettingsForm({ initial }: { initial: MenuSettings }) {
  const [state, action, pending] = useActionState<MenuFormState, FormData>(saveMenuSettings, undefined);
  const [menu, setMenu] = useState<MenuSettings>(initial);
  const toggle = (k: MenuKey) => setMenu((m) => ({ ...m, [k]: !m[k] }));
  const off = SITE_MENU.filter((m) => !menu[m.key]);

  return (
    <form action={action} className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(8,8,89,0.04)]">
        <ul className="divide-y divide-slate-100">
          <li className="flex items-center gap-3 bg-slate-50/60 px-5 py-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-foni-navy text-white"><Home className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-semibold text-slate-800">Beranda <code className="ml-1 text-[11.5px] font-normal text-slate-400">/</code></div>
              <div className="text-[12.5px] text-slate-500">Halaman utama selalu aktif.</div>
            </div>
            <span className="inline-flex items-center gap-1 text-[12px] text-slate-400"><Lock className="h-3.5 w-3.5" /> Selalu aktif</span>
          </li>
          {SITE_MENU.map((m) => {
            const on = menu[m.key];
            return (
              <li key={m.key}>
                <label className={cn("flex cursor-pointer items-center gap-3 px-5 py-3 transition-colors", on ? "hover:bg-foni-navy/[0.03]" : "bg-slate-50/70 hover:bg-slate-100/70")}>
                  <input type="checkbox" name="menu" value={m.key} checked={on} onChange={() => toggle(m.key)} className="sr-only peer" />
                  <span aria-hidden className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-foni-navy/40", on ? "bg-emerald-500" : "bg-slate-300")}>
                    <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", on ? "left-[18px]" : "left-0.5")} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className={cn("text-[13.5px] font-semibold", on ? "text-slate-800" : "text-slate-400")}>{m.label} <code className="ml-1 text-[11.5px] font-normal text-slate-400">{m.href}</code></div>
                    <div className="text-[12.5px] text-slate-500">{m.desc}</div>
                  </div>
                  {on ? <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-600"><Eye className="h-4 w-4" /> Aktif</span> : <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-slate-400"><EyeOff className="h-4 w-4" /> Nonaktif</span>}
                </label>
              </li>
            );
          })}
        </ul>
      </section>
      {off.length ? (
        <Notice tone="warning">
          Akan dinonaktifkan: <b>{off.map((m) => m.label).join(", ")}</b>. Menu ini hilang dari navigasi, footer, dan sitemap, dan halamannya (termasuk subhalaman) menampilkan &ldquo;tidak ditemukan&rdquo;. Datanya tetap tersimpan dan bisa diaktifkan lagi kapan saja.
        </Notice>
      ) : null}
      {state?.ok ? <Notice tone="success"><span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4" /> Tersimpan. Situs publik sudah diperbarui.</span></Notice> : null}
      <SubmitRow pending={pending} cancelHref="/admin" error={state?.error} label="Simpan menu situs" />
    </form>
  );
}
