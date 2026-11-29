import { Loader2 } from "lucide-react";
import { Button, ButtonLink, Notice } from "@/components/admin/ui";

export default function SubmitRow({
  pending,
  cancelHref,
  error,
  label = "Simpan",
}: {
  pending: boolean;
  cancelHref: string;
  error?: string;
  label?: string;
}) {
  return (
    <div className="space-y-3">
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <div className="flex items-center gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {label}
        </Button>
        <ButtonLink href={cancelHref} variant="ghost">Batal</ButtonLink>
      </div>
    </div>
  );
}
