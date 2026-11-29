import Link from "next/link";
import { accounts, isPaying, monthlyValue, type Account } from "@/lib/superadmin";
import { PlanIcon } from "@/components/plan-icon";

const day = (s: string | null) => (s ? new Date(s).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "2-digit", timeZone: "Australia/Brisbane" }) : "—");
const n = (x: number) => Number(x).toLocaleString("en-AU");
const money = (cents: number) => `$${(cents / 100).toLocaleString("en-AU", { maximumFractionDigits: 0 })}`;

function billing(a: Account) {
  if (isPaying(a)) return { label: `Paying · ${a.billing_cycle === "annual" ? "yearly" : "monthly"}`, tone: "bg-frog-100 text-forest" };
  if (a.subscription_status && a.subscription_status !== "ACTIVE") return { label: a.subscription_status.toLowerCase(), tone: "bg-amber-50 text-warn" };
  if (a.price_cents > 0) return { label: "Given (no card)", tone: "bg-teal/10 text-teal-700" };
  return { label: "Free", tone: "bg-gray-100 text-muted" };
}

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ q?: string; plan?: string; show?: string }> }) {
  const { q = "", plan = "", show = "" } = await searchParams;
  const all = await accounts();
  const since = (days: number) => all.filter((a) => Date.now() - new Date(a.created_at).getTime() < days * 86_400_000).length;
  const paying = all.filter(isPaying);
  const mrr = all.reduce((s, a) => s + monthlyValue(a), 0);
  const plans = [...new Map(all.map((a) => [a.plan_id, { id: a.plan_id, name: a.plan_name, price: a.price_cents }])).values()].sort((a, b) => a.price - b.price);

  const term = q.trim().toLowerCase();
  const rows = all.filter((a) => {
    if (plan && a.plan_id !== plan) return false;
    if (show === "paying" && !isPaying(a)) return false;
    if (show === "free" && a.price_cents > 0) return false;
    if (show === "idle" && a.campaigns_sent > 0) return false;
    if (term && !`${a.name} ${a.owner_email ?? ""}`.toLowerCase().includes(term)) return false;
    return true;
  });
  const link = (p: Record<string, string>) => `/admin?${new URLSearchParams({ q, plan, show, ...p }).toString()}`;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Accounts</h1>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[
          ["Accounts", n(all.length), `${since(7)} this week · ${since(30)} in 30 days`],
          ["Paying", n(paying.length), `${all.length ? Math.round((paying.length / all.length) * 100) : 0}% of accounts`],
          ["Monthly revenue", money(mrr), "from card subscriptions, incl. GST"],
          ["Contacts", n(all.reduce((s, a) => s + Number(a.contacts), 0)), "subscribed, all accounts"],
          ["Emails this month", n(all.reduce((s, a) => s + Number(a.sends_month), 0)), `${n(all.reduce((s, a) => s + Number(a.sends_total), 0))} all time`],
        ].map(([label, value, sub]) => (
          <div key={label} className="card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
            <p className="mt-1 text-xs text-muted">{sub}</p>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {plans.map((p) => {
          const count = all.filter((a) => a.plan_id === p.id).length;
          return (
            <Link key={p.id} href={link({ plan: plan === p.id ? "" : p.id })} className={`card flex items-center gap-3 p-4 hover:ring-1 hover:ring-frog-700 ${plan === p.id ? "ring-2 ring-frog-700" : ""}`}>
              <PlanIcon plan={p.name} className="h-10 w-10" />
              <div><p className="font-semibold">{p.name}</p><p className="text-sm text-muted">{n(count)} account{count === 1 ? "" : "s"}</p></div>
            </Link>
          );
        })}
      </section>

      <section className="card overflow-hidden">
        <form className="flex flex-wrap items-center gap-2 border-b border-line p-3" action="/admin">
          <input name="q" defaultValue={q} placeholder="Search name or email" className="input max-w-xs" />
          <input type="hidden" name="plan" value={plan} />
          <select name="show" defaultValue={show} className="input max-w-[200px]">
            <option value="">Everyone</option>
            <option value="paying">Paying by card</option>
            <option value="free">Free plan</option>
            <option value="idle">Never sent a campaign</option>
          </select>
          <button className="btn-secondary">Filter</button>
          {(q || plan || show) && <Link href="/admin" className="text-sm text-muted underline">Clear</Link>}
          <span className="ml-auto text-sm text-muted">{n(rows.length)} shown</span>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-soft text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2">Account</th><th className="px-4 py-2">Plan</th><th className="px-4 py-2">Billing</th>
                <th className="px-4 py-2 text-right">Contacts</th><th className="px-4 py-2 text-right">Sends this month</th>
                <th className="px-4 py-2 text-right">Campaigns</th><th className="px-4 py-2">Signed up</th><th className="px-4 py-2">Last login</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((a) => {
                const b = billing(a);
                const over = Number(a.contacts) > 0 && a.plan_id === "free" && Number(a.contacts) >= 450;
                return (
                  <tr key={a.id} className="hover:bg-frog-50/50">
                    <td className="px-4 py-3">
                      <Link href={`/admin/${a.id}`} className="font-semibold hover:underline">{a.name}</Link>
                      <p className="text-xs text-muted">{a.owner_email ?? "—"}</p>
                      <div className="mt-1 flex gap-1">
                        {a.status !== "active" && <span className="pill bg-red-50 text-danger">{a.status}</span>}
                        {a.trusted && <span className="pill bg-gray-100 text-muted">trusted</span>}
                        {over && <span className="pill bg-amber-50 text-warn">near free limit</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3"><span className="flex items-center gap-2"><PlanIcon plan={a.plan_name} className="h-6 w-6" />{a.plan_name}</span></td>
                    <td className="px-4 py-3"><span className={`pill ${b.tone}`}>{b.label}</span>{a.cancel_at && <p className="mt-1 text-xs text-warn">ends {day(a.cancel_at)}</p>}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{n(a.contacts)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{n(a.sends_month)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{n(a.campaigns_sent)}</td>
                    <td className="px-4 py-3 text-muted">{day(a.created_at)}</td>
                    <td className="px-4 py-3 text-muted">{day(a.owner_last_sign_in)}</td>
                  </tr>
                );
              })}
              {!rows.length && <tr><td colSpan={8} className="px-4 py-10 text-center text-muted">No accounts match.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
