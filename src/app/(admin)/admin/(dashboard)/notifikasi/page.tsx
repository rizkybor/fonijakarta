import type { Metadata } from "next";
import { BellOff, CheckCheck, Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import ActionButton from "@/components/admin/ActionButton";
import NotificationItem, { type NotificationRow } from "@/components/admin/NotificationItem";
import { EmptyState, Panel } from "@/components/admin/ui";
import { clearRead, markAllRead } from "./actions";

export const metadata: Metadata = { title: "Notifikasi" };

export default async function NotifikasiPage() {
  const session = await requireAdmin();
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("notifications").select("id, title, body, href, kind, read_at, created_at").eq("user_id", session.userId).order("created_at", { ascending: false }).limit(100);
  const rows = (data ?? []) as NotificationRow[];
  const unread = rows.filter((r) => !r.read_at).length;

  return (
    <>
      <PageHeader
        title="Notifikasi"
        description={unread ? `${unread} belum dibaca.` : "Semua sudah dibaca."}
        actions={
          <>
            {unread ? <ActionButton action={markAllRead} variant="secondary"><CheckCheck className="h-3.5 w-3.5" /> Tandai semua dibaca</ActionButton> : null}
            {rows.length > unread ? <ActionButton action={clearRead} title="Bersihkan notifikasi?" confirm="Semua notifikasi yang sudah dibaca dihapus." confirmLabel="Bersihkan"><Trash2 className="h-3.5 w-3.5" /> Bersihkan yang dibaca</ActionButton> : null}
          </>
        }
      />
      <Panel>
        {rows.length === 0 ? (
          <EmptyState icon={<BellOff />} title="Belum ada notifikasi" description="Pemberitahuan pengajuan dan persetujuan akan tampil di sini." />
        ) : (
          <ul className="divide-y divide-slate-100">{rows.map((n) => <li key={n.id}><NotificationItem n={n} /></li>)}</ul>
        )}
      </Panel>
    </>
  );
}
