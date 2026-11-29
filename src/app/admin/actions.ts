"use server";
import { revalidatePath } from "next/cache";
import { admin } from "@/lib/supabase/admin";
import { requireSuperAdmin } from "@/lib/superadmin";

type State = { ok?: string; error?: string } | null | undefined;

export async function adminUpdateAccount(_prev: State, fd: FormData): Promise<State> {
  await requireSuperAdmin();
  const id = String(fd.get("id"));
  const db = admin();
  const update: Record<string, unknown> = {
    plan_id: String(fd.get("plan_id")),
    trusted: fd.get("trusted") === "on",
  };
  const status = String(fd.get("status"));
  if (!["active", "paused", "suspended"].includes(status)) return { error: "Unknown status." };
  update.status = status;
  update.status_reason = status === "active" ? null : String(fd.get("status_reason") || "").trim() || "Paused by Desk Frog";
  const { data: plan } = await db.from("plans").select("id").eq("id", update.plan_id as string).maybeSingle();
  if (!plan) return { error: "Unknown plan." };
  const { error } = await db.from("workspaces").update(update).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin", "layout");
  return { ok: "Saved ✓" };
}
