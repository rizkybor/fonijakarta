"use server";

import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { fetchActivePointSystems } from "@/lib/points";
import type { Page } from "@/components/admin/InfiniteTable";
import { fetchRecap, renderRecapRows, type AtletFilters } from "./data";

export async function loadMoreRecap(filters: AtletFilters, page: number): Promise<Page> {
  const session = await requirePermission("atlet.view");
  const supabase = await createServerSupabase();
  const [res, systems] = await Promise.all([fetchRecap(filters, page, session), fetchActivePointSystems(supabase)]);
  return { rows: renderRecapRows(res.rows, page, systems, session.role !== "cabang", session.role !== "klub"), hasMore: res.hasMore };
}
