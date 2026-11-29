"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/admin/ui";

export default function BackButton() {
  const router = useRouter();
  return (
    <Button type="button" variant="secondary" size="sm" onClick={() => router.back()}>
      <ArrowLeft className="h-3.5 w-3.5" /> Kembali
    </Button>
  );
}
