import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight, BookOpen, HelpCircle } from "lucide-react";
import { requireAdmin } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import { Panel, PanelBody, PanelHeader } from "@/components/admin/ui";
import { FAQ, GUIDE, ROLE_INTRO } from "@/lib/guide";

export const metadata: Metadata = { title: "Panduan" };

export default async function PanduanPage() {
  const session = await requireAdmin();
  const intro = ROLE_INTRO[session.role];
  const sections = GUIDE.filter((s) => (s.perms ? s.perms.some((p) => session.permissions.includes(p)) : s.roles.includes(session.role)));
  const faqs = FAQ.filter((f) => f.roles.includes(session.role));

  return (
    <>
      <PageHeader title="Panduan" description="Cara memakai setiap fitur sesuai peran akun Anda." />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-4">
        <nav className="lg:col-span-1">
          <div className="rounded-lg border border-slate-200 bg-white p-3 lg:sticky lg:top-16">
            <div className="px-2 pb-2 text-[11px] font-bold uppercase tracking-widest text-slate-400">Daftar isi</div>
            <ul className="space-y-0.5 text-[13px]">
              <li><a href="#peran" className="block rounded-md px-2 py-1.5 text-slate-700 hover:bg-foni-navy/[0.05] hover:text-foni-navy">Peran Anda</a></li>
              {sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="block rounded-md px-2 py-1.5 text-slate-700 hover:bg-foni-navy/[0.05] hover:text-foni-navy">{s.title}</a></li>)}
              <li><a href="#faq" className="block rounded-md px-2 py-1.5 text-slate-700 hover:bg-foni-navy/[0.05] hover:text-foni-navy">Tanya jawab</a></li>
            </ul>
          </div>
        </nav>

        <div className="space-y-5 lg:col-span-3">
          <Panel>
            <div id="peran" className="scroll-mt-20" />
            <PanelBody className="flex gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-foni-navy text-foni-orange"><BookOpen className="h-4 w-4" /></span>
              <div>
                <h2 className="text-[14px] font-bold text-foni-navy">{intro.title}</h2>
                <p className="mt-1 text-[13.5px] leading-relaxed text-slate-700">{intro.body}</p>
                {session.region ? <p className="mt-1 text-[12.5px] text-slate-500">Wilayah Anda: {session.region}.</p> : null}
                {session.klubName ? <p className="mt-1 text-[12.5px] text-slate-500">Klub Anda: {session.klubName}.</p> : null}
              </div>
            </PanelBody>
          </Panel>

          {sections.map((s) => (
            <Panel key={s.id}>
              <div id={s.id} className="scroll-mt-20" />
              <PanelHeader
                title={s.title}
                actions={s.href ? <Link href={s.href} className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-foni-navy hover:underline">Buka menu <ArrowUpRight className="h-3.5 w-3.5" /></Link> : undefined}
              />
              <PanelBody className="space-y-3">
                <p className="text-[13.5px] leading-relaxed text-slate-700">{s.summary}</p>
                {s.steps ? (
                  <ol className="space-y-1.5 pl-1">
                    {s.steps.map((st, i) => (
                      <li key={i} className="flex gap-2.5 text-[13.5px] leading-relaxed text-slate-700">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-foni-navy/[0.08] text-[11px] font-bold text-foni-navy">{i + 1}</span>
                        <span>{st}</span>
                      </li>
                    ))}
                  </ol>
                ) : null}
                {s.tips ? (
                  <ul className="space-y-1 rounded-md border border-foni-orange/40 bg-foni-orange/[0.07] px-3.5 py-2.5 text-[13px] text-slate-700">
                    {s.tips.map((t, i) => <li key={i} className="flex gap-2"><span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-foni-orange" />{t}</li>)}
                  </ul>
                ) : null}
              </PanelBody>
            </Panel>
          ))}

          <Panel>
            <div id="faq" className="scroll-mt-20" />
            <PanelHeader title="Tanya jawab" />
            <ul className="divide-y divide-slate-100">
              {faqs.map((f) => (
                <li key={f.q} className="flex gap-3 px-4 py-3">
                  <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div>
                    <p className="text-[13.5px] font-medium text-slate-900">{f.q}</p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-slate-600">{f.a}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>

          <p className="text-[12px] text-slate-400">Butuh bantuan lain? Hubungi Pengurus Provinsi atau pengembang di <a href="https://jcdigital.co.id" target="_blank" rel="noopener noreferrer" className="underline">JCD</a>.</p>
        </div>
      </div>
    </>
  );
}
