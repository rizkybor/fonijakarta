"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { inputClass, Button, Notice } from "@/components/admin/ui";
import { ATHLETE_CLASSES } from "@/lib/validations/klub";
import { addCategory } from "@/app/(admin)/admin/(dashboard)/delegasi/actions";

export default function CategoryAdder({ delegationId }: { delegationId: string }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      ref={form}
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setError(null);
        start(async () => { const r = await addCategory(delegationId, fd); if (r.error) setError(r.error); else { form.current?.reset(); setTimeout(() => router.refresh(), 0); } });
      }}
    >
      <label className="min-w-0 flex-1 basis-44 text-[12.5px] font-medium text-slate-700">Kategori / disiplin
        <input name="name" list="cat-names" className={`${inputClass} mt-1`} placeholder="Sprint, Middle, Long, Relay…" required />
        <datalist id="cat-names">{["Sprint", "Middle Distance", "Long Distance", "Relay", "Sprint Relay", "Night-O", "Trail-O"].map((c) => <option key={c} value={c} />)}</datalist>
      </label>
      <label className="basis-32 text-[12.5px] font-medium text-slate-700">Kelas
        <input name="class" list="cat-classes" className={`${inputClass} mt-1`} placeholder="M21" required />
        <datalist id="cat-classes">{[...ATHLETE_CLASSES, "MIXED", "OPEN"].map((c) => <option key={c} value={c} />)}</datalist>
      </label>
      <Button type="submit" size="md" disabled={pending}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Tambah kategori</Button>
      {error ? <div className="basis-full"><Notice tone="danger">{error}</Notice></div> : null}
    </form>
  );
}
