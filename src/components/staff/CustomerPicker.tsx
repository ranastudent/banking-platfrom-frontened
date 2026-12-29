import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { api } from "../../lib/api/apiClient";

/*
 * Staff forms need a customer's, account's or saved recipient's id. Nobody knows
 * those by heart, so this finds the customer by name, email, phone or account
 * number and fills the id in.
 */
type LookupAccount = { id: string; accountNumber: string; accountType: string; status: string; balances?: { currencyCode: string }[] };
type LookupBeneficiary = { id: string; displayName: string; accountReference: string; beneficiaryType: string; status: string };
export type LookupCustomer = { id: string; name: string; email: string; status: string; accounts: LookupAccount[]; beneficiaries: LookupBeneficiary[] };

export type Picked = { customer: LookupCustomer; account?: LookupAccount; beneficiary?: LookupBeneficiary };

type Props = {
  /** What the form needs: the customer, one of their accounts, or one of their saved recipients. */
  pick?: "customer" | "account" | "beneficiary";
  label: string;
  onPick: (picked: Picked | null) => void;
  /** Shown after something was chosen. */
  chosen?: string;
};

const useDebounced = (value: string, ms = 300) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
};

export function CustomerPicker({ pick = "customer", label, onPick, chosen }: Props) {
  const [text, setText] = useState("");
  const query = useDebounced(text.trim());
  const results = useQuery({
    queryKey: ["staff", "lookup", query],
    enabled: query.length >= 2 && !chosen,
    queryFn: async () => {
      const response = await api.get("/staff/lookup/customers", { params: { query } });
      return (response.data?.data?.customers ?? []) as LookupCustomer[];
    },
  });

  if (chosen) {
    return (
      <div className="cp-field">
        <span className="cp-label">{label}</span>
        <div className="cp-chosen">
          <strong>{chosen}</strong>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { onPick(null); setText(""); }} aria-label={`Clear ${label}`}>
            <X size={14} /> Change
          </button>
        </div>
      </div>
    );
  }

  const options = (results.data ?? []).flatMap((customer): Array<{ key: string; title: string; detail: string; picked: Picked }> => {
    if (pick === "account") {
      return customer.accounts.map((account) => ({
        key: account.id,
        title: `${account.accountNumber} · ${account.accountType}`,
        detail: `${customer.name} · ${customer.email}${account.status !== "ACTIVE" ? ` · ${account.status}` : ""}`,
        picked: { customer, account },
      }));
    }
    if (pick === "beneficiary") {
      return customer.beneficiaries.map((beneficiary) => ({
        key: beneficiary.id,
        title: `${beneficiary.displayName} · ${beneficiary.accountReference}`,
        detail: `Saved by ${customer.name} · ${customer.email}`,
        picked: { customer, beneficiary },
      }));
    }
    return [{
      key: customer.id,
      title: customer.name,
      detail: `${customer.email} · ${customer.accounts.map((a) => a.accountNumber).join(", ") || "no accounts"}`,
      picked: { customer },
    }];
  });

  return (
    <div className="cp-field">
      <label className="cp-label" htmlFor={`cp-${label}`}>{label}</label>
      <div className="cp-search">
        <Search size={15} aria-hidden="true" />
        <input
          id={`cp-${label}`}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Type a name, email, phone or account number"
          autoComplete="off"
        />
      </div>
      {query.length >= 2 && (
        <ul className="cp-results" role="listbox" aria-label={`${label} matches`}>
          {results.isFetching && <li className="cp-note">Searching…</li>}
          {results.isError && <li className="cp-note">Search failed. Try again.</li>}
          {!results.isFetching && !results.isError && options.length === 0 && (
            <li className="cp-note">{pick === "beneficiary" ? "No saved recipients found for that customer." : "No customer found."}</li>
          )}
          {options.map((option) => (
            <li key={option.key}>
              <button type="button" role="option" aria-selected="false" onClick={() => onPick(option.picked)}>
                <strong>{option.title}</strong>
                <small>{option.detail}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
