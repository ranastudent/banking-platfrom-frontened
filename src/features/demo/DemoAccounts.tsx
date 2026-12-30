import type { DemoAccount } from "./demoApi";
import { useDemoAccounts } from "./useDemo";

const GROUPS: Array<{ title: string; about: string; match: (account: DemoAccount) => boolean }> = [
  { title: "Customer", about: "Accounts, transfers, withdrawals, currency exchange", match: (a) => a.role === "CUSTOMER" },
  { title: "Admin", about: "Approvals, users, currencies, rates", match: (a) => a.role === "ADMIN" && !a.isSuperAdmin },
  { title: "Super Admin", about: "Highest approval level, staff overview", match: (a) => Boolean(a.isSuperAdmin) },
  { title: "Risk Analyst", about: "Fraud alerts, cases, held transfers", match: (a) => a.role === "RISK_ANALYST" },
  { title: "Support", about: "Customer assistance", match: (a) => a.role === "SUPPORT" },
  { title: "Auditor", about: "Read-only records and audit log", match: (a) => a.role === "AUDITOR" },
];

/** One-click sign-in for visitors. Renders nothing unless the server is in demo mode. */
export function DemoAccounts({ busy, onSelect }: { busy: boolean; onSelect: (email: string, password: string) => void }) {
  const query = useDemoAccounts();
  if (query.isLoading) return <p className="demo-wait" role="status">Waking the demo server. This can take about a minute.</p>;
  if (query.isError) {
    return (
      <p className="demo-wait" role="status">
        The demo server is still starting, so the demo accounts could not load yet.{" "}
        <button type="button" className="auth-link-button" onClick={() => void query.refetch()} disabled={query.isFetching}>
          {query.isFetching ? "Trying…" : "Try again"}
        </button>
      </p>
    );
  }
  const demo = query.data;
  if (!demo) return null;

  return (
    <section className="demo-accounts" aria-label="Demo accounts">
      <h3>Explore the demo</h3>
      <p>Pick a role to sign in. Staff (and customers who turn on sign-in codes) are asked for a code, which appears in the demo inbox.</p>
      {GROUPS.map((group) => (
        <div key={group.title} className="demo-group">
          <div><strong>{group.title}</strong><small>{group.about}</small></div>
          <div className="demo-group-buttons">
            {demo.accounts.filter(group.match).map((account) => (
              <button key={account.key} type="button" disabled={busy} title={account.email}
                onClick={() => onSelect(account.email, demo.password)}>
                {account.name.replace(/^Demo /, "")}
              </button>
            ))}
          </div>
        </div>
      ))}
      <details>
        <summary>Show emails, password and account numbers</summary>
        <ul>{demo.accounts.map((account) => <li key={account.key}>{account.email}{account.accountNumber && <> · account <code>{account.accountNumber}</code></>}</li>)}</ul>
        <p>Password for all demo accounts: <code>{demo.password}</code></p>
      </details>
    </section>
  );
}

