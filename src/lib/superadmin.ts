import "server-only";
import { notFound } from "next/navigation";
import { userClient } from "@/lib/supabase/server";
import { admin } from "@/lib/supabase/admin";

/** Desk Frog staff only. Set ADMIN_EMAILS (comma separated) in Vercel to add more people. */
const adminEmails = () =>
  (process.env.ADMIN_EMAILS || "adam@mrdgroup.com.au")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

export const isSuperAdmin = (email?: string | null) => Boolean(email && adminEmails().includes(email.toLowerCase()));

export async function requireSuperAdmin() {
  const {
    data: { user },
  } = await (await userClient()).auth.getUser();
  // 404 rather than "forbidden" so the page's existence isn't advertised.
  if (!user?.email || !adminEmails().includes(user.email.toLowerCase())) notFound();
  return user;
}

export type Account = {
  id: string; name: string; plan_id: string; plan_name: string; price_cents: number; status: string; trusted: boolean;
  owner_email: string | null; owner_last_sign_in: string | null; created_at: string;
  contacts: number; sends_month: number; sends_total: number; campaigns_sent: number; last_campaign_at: string | null;
  subscription_status: string | null; billing_cycle: string | null; paid_through: string | null; cancel_at: string | null; paused_at: string | null;
  referred_by: string | null; paid_total_cents: number;
};

export async function accounts(): Promise<Account[]> {
  const { data, error } = await admin().rpc("admin_accounts");
  if (error) throw error;
  return (data ?? []) as Account[];
}

/** Paying = an active card subscription. Plans given by hand (comped) count separately. */
export const isPaying = (a: Account) => a.subscription_status === "ACTIVE";
export const monthlyValue = (a: Account) => (isPaying(a) ? (a.billing_cycle === "annual" ? (a.price_cents * 10) / 12 : a.price_cents) : 0);
