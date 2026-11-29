"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Bell, CheckCircle2, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { markRead } from "@/app/(admin)/admin/(dashboard)/notifikasi/actions";

export type NotificationRow = { id: string; title: string; body: string | null; href: string | null; kind: string; read_at: string | null; created_at: string };

export default function NotificationItem({ n }: { n: NotificationRow }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const unread = !n.read_at;
  const Icon = n.kind === "success" ? CheckCircle2 : n.kind === "warning" ? AlertTriangle : Bell;
  const when = new Date(n.created_at).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

  const open = () => start(async () => {
    if (unread) await markRead(n.id);
    if (n.href) router.push(n.href); else router.refresh();
  });

  return (
    <button type="button" onClick={open} disabled={pending} className={cn("flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-foni-navy/[0.04]", unread ? "bg-foni-orange/[0.07]" : "")}>
      <span className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full", n.kind === "success" ? "bg-emerald-50 text-emerald-600" : n.kind === "warning" ? "bg-foni-orange/20 text-amber-700" : "bg-foni-navy/[0.08] text-foni-navy")}>
        <Icon className="h-3.5 w-3.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-[13.5px]", unread ? "font-semibold text-slate-900" : "font-medium text-slate-700")}>{n.title}</span>
        {n.body ? <span className="block truncate text-[12.5px] text-slate-500">{n.body}</span> : null}
        <span className="block text-[11.5px] text-slate-400">{when}</span>
      </span>
      {unread ? <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-foni-orange" aria-label="Belum dibaca" /> : null}
    </button>
  );
}
