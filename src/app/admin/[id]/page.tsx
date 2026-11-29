import Link from "next/link";
import { notFound } from "next/navigation";
import { admin } from "@/lib/supabase/admin";
import { accounts, isPaying } from "@/lib/superadmin";
import { PlanIcon } from "@/components/plan-icon";
import { ActionForm, Submit } from "@/components/action-form";
import { adminUpdateAccount } from "../actions";

const when = (s: string | null | undefined) =>
  s ? new Date(s).toLocaleString("en-AU", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Australia/Brisbane" }) : "—";
const n = (x: number) => Number(x).toLocaleString("en-AU");

export default async function AdminAccount({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = (await accounts()).find((x) => x.id === id);
  if (!a) notFound();
  const db = admin();
  const [{ data: plans }, { data: ws }, { data: campaigns }, { data: invoices }, { data: senders }, { data: domains }, { data: members }] = await Promise.all([
    db.from("plans").select("id, name, price_cents, contact_limit, monthly_send_limit").order("sort"),
    db.from("workspaces").select("contact_name, company, contact_email, phone, abn, status_reason, card_brand, card_last4").eq("id", id).single(),
    db.from("campaigns").select("id, name, status, recipient_count, started_at").eq("workspace_id", id).order("created_at", { ascending: false }).limit(10),
    db.from("invoices").select("description, amount_cents, status, paid_at, receipt_url").eq("workspace_id", id).order("created_at", { ascending: false }).limit(10),
    db.from("sender_addresses").select("email, ses_verified_at").eq("workspace_id", id),
    db.from("sending_domains").select("domain, status").eq("workspace_id", id),
    db.from("workspace_members").select("role, user_id").eq("workspace_id", id),
  ]);
  const plan = plans?.find((p) => p.id === a.plan_id);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/admin" className="text-sm text-muted hover:underline">← Accounts</Link>
          <h1 className="mt-1 flex items-center gap-3 text-2xl font-bold tracking-tight"><PlanIcon plan={a.plan_name} className="h-10 w-10" />{a.name}</h1>
          <p className="text-muted">{a.owner_email} · signed up {when(a.created_at)} · last login {when(a.owner_last_sign_in)}</p>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          ["Subscribed contacts", `${n(a.contacts)} / ${n(plan?.contact_limit ?? 0)}`],
          ["Sends this month", `${n(a.sends_month)} / ${n(plan?.monthly_send_limit ?? 0)}`],
          ["Campaigns sent", n(a.campaigns_sent)],
          ["Paid to date", `$${(a.paid_total_cents / 100).toLocaleString("en-AU")}`],
        ].map(([l, v]) => (
          <div key={l} className="card p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">{l}</p><p className="mt-1 text-xl font-bold tabular-nums">{v}</p></div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="card overflow-hidden">
            <h2 className="border-b border-line px-5 py-3 font-semibold">Recent campaigns</h2>
            <ul className="divide-y divide-line text-sm">
              {campaigns?.map((c) => (
                <li key={c.id} className="flex justify-between gap-3 px-5 py-2.5"><span className="truncate">{c.name}</span><span className="shrink-0 text-muted">{c.status} · {n(c.recipient_count ?? 0)} · {when(c.started_at)}</span></li>
              ))}
              {!campaigns?.length && <li className="px-5 py-6 text-center text-muted">No campaigns yet.</li>}
            </ul>
          </section>
          <section className="card overflow-hidden">
            <h2 className="border-b border-line px-5 py-3 font-semibold">Payments</h2>
            <ul className="divide-y divide-line text-sm">
              {invoices?.map((i, k) => (
                <li key={k} className="flex justify-between gap-3 px-5 py-2.5">
                  <span>{i.description}</span>
                  <span className="text-muted">${(i.amount_cents / 100).toFixed(2)} · {i.status} · {when(i.paid_at)} {i.receipt_url && <a href={i.receipt_url} target="_blank" rel="noopener noreferrer" className="text-frog-700 underline">receipt</a>}</span>
                </li>
              ))}
              {!invoices?.length && <li className="px-5 py-6 text-center text-muted">No payments.</li>}
            </ul>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="card p-5 text-sm">
            <h2 className="font-semibold">Change account</h2>
            <ActionForm action={adminUpdateAccount} className="mt-3 space-y-3">
              <input type="hidden" name="id" value={a.id} />
              <div>
                <label className="label" htmlFor="plan_id">Plan</label>
                <select id="plan_id" name="plan_id" className="input" defaultValue={a.plan_id}>
                  {plans?.map((p) => <option key={p.id} value={p.id}>{p.name}{p.price_cents ? ` ($${p.price_cents / 100})` : ""}</option>)}
                </select>
                {isPaying(a) && <p className="mt-1 text-xs text-warn">They pay by card. Changing it here doesn&apos;t change what Square charges.</p>}
                {!isPaying(a) && <p className="mt-1 text-xs text-muted">Setting a paid plan here gives it to them free.</p>}
              </div>
              <div>
                <label className="label" htmlFor="status">Sending</label>
                <select id="status" name="status" className="input" defaultValue={a.status}>
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                  <option value="suspended">Suspended</option>
                </select>
                <input name="status_reason" className="input mt-2" placeholder="Reason they'll see (if not active)" defaultValue={ws?.status_reason ?? ""} />
              </div>
              <label className="flex items-center gap-2"><input type="checkbox" name="trusted" defaultChecked={a.trusted} className="accent-frog-700" /> Trusted (skips the new-account 100 a day limit)</label>
              <Submit pending="Saving…">Save</Submit>
            </ActionForm>
          </section>
          <section className="card space-y-1.5 p-5 text-sm">
            <h2 className="mb-1 font-semibold">Details</h2>
            <p><span className="text-muted">Contact:</span> {ws?.contact_name || "—"} {ws?.phone ? `· ${ws.phone}` : ""}</p>
            <p><span className="text-muted">Company:</span> {ws?.company || "—"} {ws?.abn ? `· ABN ${ws.abn}` : ""}</p>
            <p><span className="text-muted">Billing email:</span> {ws?.contact_email || a.owner_email}</p>
            <p><span className="text-muted">Card:</span> {ws?.card_last4 ? `${ws.card_brand} ····${ws.card_last4}` : "—"}</p>
            <p><span className="text-muted">Subscription:</span> {a.subscription_status ?? "none"}{a.paid_through ? ` · paid to ${a.paid_through}` : ""}{a.cancel_at ? ` · ends ${a.cancel_at}` : ""}</p>
            <p><span className="text-muted">Users:</span> {members?.length ?? 0}</p>
            <p><span className="text-muted">Senders:</span> {senders?.map((s) => `${s.email}${s.ses_verified_at ? "" : " (unconfirmed)"}`).join(", ") || "—"}</p>
            <p><span className="text-muted">Domains:</span> {domains?.map((d) => `${d.domain} (${d.status})`).join(", ") || "—"}</p>
            {a.referred_by && <p><span className="text-muted">Referred by code:</span> {a.referred_by}</p>}
          </section>
        </aside>
      </div>
    </div>
  );
}
