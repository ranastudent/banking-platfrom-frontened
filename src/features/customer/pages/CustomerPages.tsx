import { beneficiaryRoute, providerName } from "../../../lib/utils/labels";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../../lib/api/apiClient";
import { unwrapApiData } from "../../../lib/api/apiTypes";
import type {
  CustomerAccount,
  CustomerBeneficiary,
  CustomerTransaction,
  CustomerAccountListResponse,
  CustomerTransactionListResponse,
  CustomerBeneficiaryListResponse,
  CreateInternalTransferRequest,
  TransferResponseData,
  CustomerNotificationListResponse,
  CustomerProfile,
  CustomerFxRequest,
} from "../customer.types";
import { useAuth } from "../../../app/providers/AuthProvider";
import { useCodeDestination, useDemoAccounts } from "../../demo/useDemo";
import { useLanguage } from "../../../i18n/language";
import { toast } from "sonner";
import { Activity, ArrowDownLeft, ArrowUpRight, ArrowLeftRight, Bell, Check, CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, Clock, CreditCard, FileText, LockKeyhole, MessageSquare, RefreshCw, Search, ShieldAlert, ShieldCheck, UserRound, Wallet } from "lucide-react";

import type { ReactNode } from "react";
type AnyRecord = Record<string, any>;
type Account = CustomerAccount;
type Tx = CustomerTransaction;
const unwrap = <T = AnyRecord>(response: unknown): T => unwrapApiData<T>(response);
const money = (value:any, currency="BDT") => {
  const n=Number(value); if(!Number.isFinite(n)) return "—";
  try { return new Intl.NumberFormat(undefined,{style:"currency",currency,maximumFractionDigits:2}).format(n); } catch { return `${currency} ${n.toFixed(2)}`; }
};
const date = (v:any) => v ? new Date(v).toLocaleString() : "—";
const errorMessage = (e:any) => e?.response?.data?.error?.message ?? e?.response?.data?.message ?? e?.message ?? "Something went wrong. Please try again.";
function PageHeading({title,subtitle,action,eyebrow="CUSTOMER WORKSPACE"}:{title:string;subtitle:string;action?:ReactNode;eyebrow?:string}) { return <div className="p6-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="muted">{subtitle}</p></div>{action}</div>; }
function State({kind="loading",message, retry}:{kind?:"loading"|"empty"|"error"|"denied";message?:string;retry?:()=>void}) { return <div className={`p6-state p6-${kind}`} role={kind==="loading"?"status":"alert"}><span>{kind==="loading"?<RefreshCw size={20}/>:kind==="denied"?<ShieldCheck size={20}/>:<CircleAlert size={20}/>}</span><strong>{message ?? ({loading:"Loading your information…",empty:"Nothing to show yet.",error:"We could not load this information.",denied:"You do not have permission to access this information."}[kind])}</strong>{retry&&<button className="btn btn-secondary" onClick={retry}>Try again</button>}</div>; }
function useAccounts() {
  return useQuery<Account[]>({
    queryKey: ["customer", "accounts"],
    queryFn: async () =>
      unwrap<CustomerAccountListResponse>(await api.get("/accounts")).accounts,
  });
}
function useTransactions(params: AnyRecord = {}) {
  return useQuery<{ rows: Tx[]; pagination: CustomerTransactionListResponse["pagination"] }>({
    queryKey: ["customer", "transactions", params],
    queryFn: async () => {
      const result = unwrap<CustomerTransactionListResponse>(
        await api.get("/transactions", { params: { page: 1, limit: 20, ...params } }),
      );
      return { rows: result.transactions, pagination: result.pagination };
    },
  });
}
function Status({value}:{value?:string}) { const v=value??"UNKNOWN"; return <span className={`p6-status status-${v.toLowerCase()}`}>{v.replaceAll("_"," ")}</span>; }
function TableShell({children}:{children:ReactNode}) { return <div className="p6-table-wrap"><table className="p6-table">{children}</table></div>; }

export function CustomerDashboardPage() {
 const accounts=useAccounts(); const tx=useTransactions({limit:8}); const {user}=useAuth();
 const all=tx.data?.rows??[];
 const balances=useMemo(()=>{const map=new Map<string,number>();(accounts.data??[]).forEach(a=>(a.balances??[]).forEach(b=>map.set(b.currencyCode,(map.get(b.currencyCode)??0)+Number(b.availableBalance))));return [...map.entries()];},[accounts.data]);
 const inflow=all.filter(t=>["DEPOSIT","EXTERNAL_DEPOSIT"].includes(t.type)&&t.status==="COMPLETED");
 const outflow=all.filter(t=>["WITHDRAWAL","INTERNAL_TRANSFER","EXTERNAL_TRANSFER"].includes(t.type)&&t.status==="COMPLETED");
 const sumByCurrency=(items:Tx[])=>{const totals=new Map<string,number>();items.forEach(t=>totals.set(t.currencyCode,(totals.get(t.currencyCode)??0)+Number(t.amount)));return [...totals.entries()].map(([c,v])=>money(v,c)).join(" · ")||"—";};

 return <section className="portal-content p6-content"><PageHeading title={`Welcome${typeof user?.name==="string"?`, ${user.name.split(" ")[0]}`:""}`} subtitle="A live overview of your accounts and recent activity." action={<Link className="btn btn-primary" to="/customer/transfer"><ArrowLeftRight size={16}/> Transfer money</Link>}/>
 <div className="p6-metrics"><article className="portal-card p6-metric"><Wallet/><span>My accounts</span><strong>{accounts.data?.length??"—"}</strong><small>Accounts linked to your profile</small></article><article className="portal-card p6-metric"><ArrowDownLeft/><span>Recent incoming</span><strong>{tx.isLoading?"—":sumByCurrency(inflow)}</strong><small>Completed deposits, recent</small></article><article className="portal-card p6-metric"><ArrowUpRight/><span>Recent outgoing</span><strong>{tx.isLoading?"—":sumByCurrency(outflow)}</strong><small>Completed withdrawals and transfers, recent</small></article><article className="portal-card p6-metric"><ArrowLeftRight/><span>Recent transactions</span><strong>{tx.data?.rows.length??"—"}</strong><small>Your latest activity</small></article></div>
 <div className="p6-grid"><article className="portal-card p6-panel"><div className="p6-panel-head"><div><h2>Account balances</h2><p>Available balances grouped by currency</p></div><Link to="/customer/accounts">View accounts →</Link></div>{accounts.isLoading?<State/>:accounts.isError?<State kind="error" message={errorMessage(accounts.error)} retry={()=>void accounts.refetch()}/>:balances.length===0?<State kind="empty" message="No accounts yet. Create an account to get started."/>:<div className="p6-balance-list">{balances.map(([c,v])=><div key={c}><span>{c}</span><strong>{money(v,c)}</strong></div>)}</div>}</article>
 <article className="portal-card p6-panel"><div className="p6-panel-head"><div><h2>Quick actions</h2><p>Available customer actions</p></div></div><div className="p6-actions"><Link to="/customer/accounts"><CreditCard/> Manage accounts</Link><Link to="/customer/deposit"><ArrowDownLeft/> Deposit</Link><Link to="/customer/withdrawal"><ArrowUpRight/> Withdraw</Link><Link to="/customer/beneficiaries"><UserRound/> Beneficiaries</Link></div></article></div>
 <article className="portal-card p6-panel"><div className="p6-panel-head"><div><h2>Recent transactions</h2><p>Latest transactions returned by your account history</p></div><Link to="/customer/transactions">View all →</Link></div>{tx.isLoading?<State/>:tx.isError?<State kind="error" message={errorMessage(tx.error)} retry={()=>void tx.refetch()}/>:all.length===0?<State kind="empty" message="No transactions found."/>:<TableShell><thead><tr><th>Reference</th><th>Type</th><th>Date</th><th>Status</th><th className="align-right">Amount</th></tr></thead><tbody>{all.map(t=><tr key={t.id}><td><Link to={`/customer/transactions/${t.id}`}>{t.reference??t.id.slice(0,10)}</Link></td><td>{t.type.replaceAll("_"," ")}</td><td>{date(t.createdAt)}</td><td><Status value={t.status}/></td><td className="align-right">{money(t.amount,t.currencyCode)}</td></tr>)}</tbody></TableShell>}</article>
 <p className="demo-disclaimer">Dashboard figures are calculated only from API records currently returned. Transaction flow totals reflect the latest page, not a complete statement.</p></section>;
}

export function TransactionsPage() {
 const [filters,setFilters]=useState({type:"",status:"",startDate:"",endDate:"",minAmount:"",maxAmount:""});
 const [page,setPage]=useState(1);
 const params=Object.fromEntries(Object.entries(filters).filter(([,v])=>v!==""));
 const tx=useTransactions({page,limit:20,...params}); const rows=tx.data?.rows??[]; const totalPages=tx.data?.pagination?.totalPages??1;
 return <section className="portal-content p6-content"><PageHeading title="Transactions" subtitle="Search and review transactions associated with your accounts."/>
 <div className="portal-card p6-panel"><div className="p6-filter-grid"><label>Type<select value={filters.type} onChange={e=>setFilters({...filters,type:e.target.value})}><option value="">All types</option>{["DEPOSIT","WITHDRAWAL","INTERNAL_TRANSFER","EXTERNAL_DEPOSIT","EXTERNAL_TRANSFER","FX_CONVERSION","REFUND"].map(x=><option key={x}>{x}</option>)}</select></label><label>Status<select value={filters.status} onChange={e=>setFilters({...filters,status:e.target.value})}><option value="">All statuses</option>{["PENDING","PROCESSING","COMPLETED","FAILED","CANCELLED","REFUNDED"].map(x=><option key={x}>{x}</option>)}</select></label><label>From<input type="date" value={filters.startDate} onChange={e=>setFilters({...filters,startDate:e.target.value})}/></label><label>To<input type="date" value={filters.endDate} onChange={e=>setFilters({...filters,endDate:e.target.value})}/></label><label>Min amount<input inputMode="decimal" value={filters.minAmount} onChange={e=>setFilters({...filters,minAmount:e.target.value})}/></label><label>Max amount<input inputMode="decimal" value={filters.maxAmount} onChange={e=>setFilters({...filters,maxAmount:e.target.value})}/></label></div><div className="p6-filter-actions"><button className="btn btn-secondary" onClick={()=>{setFilters({type:"",status:"",startDate:"",endDate:"",minAmount:"",maxAmount:""});setPage(1);}}>Clear filters</button><button className="btn btn-primary" onClick={()=>void tx.refetch()}><Search size={15}/> Apply filters</button></div></div>
 <article className="portal-card p6-panel"><div className="p6-panel-head"><div><h2>Transaction history</h2><p>{tx.data?.pagination?.total??rows.length} records in current result</p></div></div>{tx.isLoading?<State/>:tx.isError?<State kind="error" message={errorMessage(tx.error)} retry={()=>void tx.refetch()}/>:rows.length===0?<State kind="empty" message="No transactions match these filters."/>:<TableShell><thead><tr><th>Reference</th><th>Type</th><th>Created</th><th>Status</th><th>Currency</th><th className="align-right">Amount</th></tr></thead><tbody>{rows.map(t=><tr key={t.id}><td><Link to={`/customer/transactions/${t.id}`}>{t.reference??t.id.slice(0,12)}</Link></td><td>{t.type.replaceAll("_"," ")}</td><td>{date(t.createdAt)}</td><td><Status value={t.status}/></td><td>{t.currencyCode}</td><td className="align-right">{money(t.amount,t.currencyCode)}</td></tr>)}</tbody></TableShell>}<div className="p6-pagination"><span className="muted">Page {page} of {totalPages}</span><div><button className="btn btn-secondary btn-sm" disabled={page<=1||tx.isFetching} onClick={()=>setPage(v=>Math.max(1,v-1))}><ChevronLeft size={14}/> Previous</button><button className="btn btn-secondary btn-sm" disabled={page>=totalPages||tx.isFetching} onClick={()=>setPage(v=>v+1)}>Next <ChevronLeft size={14} style={{transform:"rotate(180deg)"}}/></button></div></div><p className="muted p6-footnote">Offset pagination is used here (page, limit). The API also supports cursor pagination; page and cursor are never combined.</p></article></section>;
}

export function TransactionDetailsPage() {
 const {transactionId=""}=useParams();
 const q=useQuery({queryKey:["transaction",transactionId],queryFn:async()=>unwrap<{transaction: Tx&AnyRecord}>(await api.get(`/transactions/${encodeURIComponent(transactionId)}`)).transaction});
 const accounts=useAccounts();
 if(q.isLoading)return <section className="portal-content"><State/></section>;
 if(q.isError)return <section className="portal-content"><State kind={q.error&&((q.error as any).response?.status===403)?"denied":"error"} message={errorMessage(q.error)} retry={()=>void q.refetch()}/></section>;
 const t=q.data as Tx&AnyRecord;
 const ownedAccounts=accounts.data??[];
 const accountById=new Map(ownedAccounts.map(account=>[account.id,account]));
 const sourceId=String(t.sourceAccountId??t.sourceAccount?.id??"");
 const destinationId=String(t.destinationAccountId??t.destinationAccount?.id??"");
 const isDebit=Boolean(sourceId&&accountById.has(sourceId));
 const isCredit=Boolean(destinationId&&accountById.has(destinationId));
 const direction=isDebit?"DEBIT":isCredit?"CREDIT":"—";
 const signedAmount=isDebit?`−${money(t.amount,t.currencyCode)}`:isCredit?`+${money(t.amount,t.currencyCode)}`:money(t.amount,t.currencyCode);
 const sourceAccountNumber=accountById.get(sourceId)?.accountNumber??t.sourceAccount?.accountNumber;
 const destinationAccountNumber=accountById.get(destinationId)?.accountNumber??t.destinationAccount?.accountNumber;
 return <section className="portal-content p6-content"><PageHeading title="Transaction details" subtitle="Everything we recorded about this transaction." action={<Link className="btn btn-secondary" to="/customer/transactions"><ChevronLeft size={16}/> Back to transactions</Link>}/><article className="portal-card p6-panel"><div className="p6-detail-amount"><span>{isDebit?"TRANSFER SENT":isCredit?"TRANSFER RECEIVED":t.type?.replaceAll("_"," ")}</span><strong>{signedAmount}</strong><Status value={t.status}/></div><div className="p6-detail-grid">{Object.entries({Reference:t.reference,ID:t.id,Direction:direction,"Sender account":sourceAccountNumber,"Receiver account":destinationAccountNumber,Currency:t.currencyCode,Type:t.type,Status:t.status,Created:date(t.createdAt),Updated:date(t.updatedAt),Description:t.description}).filter(([,v])=>v!==undefined&&v!==null&&v!=="").map(([k,v])=><div key={k}><small>{k}</small><strong>{String(v)}</strong></div>)}</div>{accounts.isError&&<p className="muted">Account labels could not be loaded; the direction shown may be incomplete.</p>}</article></section>;
}

function MoneyMovementPage({mode}:{mode:"deposit"|"withdrawal"}) {
 const accounts=useAccounts();
 const codeDestination=useCodeDestination();
 const qc=useQueryClient();
 const [accountId,setAccountId]=useState("");
 const [amount,setAmount]=useState("");
 const [currency,setCurrency]=useState("BDT");
 const [idem,setIdem]=useState("");
 const [otp,setOtp]=useState("");
 const [otpSent,setOtpSent]=useState(false);
 const [cooldown,setCooldown]=useState(0);
 useEffect(()=>{
   if(cooldown<=0)return;
   const timer=window.setTimeout(()=>setCooldown(s=>s-1),1000);
   return()=>window.clearTimeout(timer);
 },[cooldown]);
 // An OTP and an Idempotency-Key belong to one exact account, amount and currency.
 const resetRequest=()=>{setIdem("");setOtp("");setOtpSent(false);};
 const selected=accounts.data?.find(a=>a.id===accountId);
 const selectedBalance=selected?.balances?.find(b=>b.currencyCode===currency);
 const defaultPrecision:Record<string,number>={BDT:2,USD:2,EUR:2,GBP:2,JPY:0};
 const precision=selectedBalance?.currency?.decimalPlaces??defaultPrecision[currency]??8;
 const amountNumber=Number(amount);
 const amountIsPositive=/^\d+(\.\d+)?$/.test(amount)&&Number.isFinite(amountNumber)&&amountNumber>0;
 const fractionDigits=amount.includes(".")?amount.split(".")[1].length:0;
 const amountHasValidPrecision=fractionDigits<=precision;
 const blockedAccount=Boolean(selected&&selected.status!=="ACTIVE");
 const exceedsAvailable=mode==="withdrawal"&&selectedBalance&&Number.isFinite(Number(selectedBalance.availableBalance))&&amountIsPositive&&amountNumber>Number(selectedBalance.availableBalance);
 const withdrawalValidationMessage=mode!=="withdrawal"||!selected
   ? ""
   : blockedAccount
     ? `Withdrawals are only available from ACTIVE accounts. Current status: ${selected.status}.`
     : !selectedBalance
       ? `This account has no ${currency} balance.`
       : !amountIsPositive
         ? amount.trim()?"Enter a valid amount greater than zero.":""
         : !amountHasValidPrecision
           ? `${currency} supports up to ${precision} decimal place${precision===1?"":"s"}.`
           : exceedsAvailable
             ? `Insufficient available balance. You can withdraw up to ${money(selectedBalance.availableBalance,currency)}.`
             : "";
 const mutation=useMutation({
   mutationFn:async()=>{
     const key=idem||crypto.randomUUID();
     setIdem(key);
     const body={amount,currency:currency.toUpperCase(),...(mode==="withdrawal"?{otp}:{})};
     return unwrap(await api.post(`/accounts/${accountId}/${mode==="deposit"?"deposits":"withdrawals"}`,body,{headers:{"Idempotency-Key":key}}));
   },
   onSuccess:async()=>{
     toast.success(`${mode==="deposit"?"Deposit":"Withdrawal"} request submitted.`);
     setAmount("");
     resetRequest();
     await Promise.all([
       qc.invalidateQueries({queryKey:["customer","accounts"]}),
       qc.invalidateQueries({queryKey:["customer","transactions"]}),
     ]);
   },
   onError:e=>toast.error(errorMessage(e)),
 });
 const otpMutation=useMutation({
   mutationFn:async()=>unwrap(await api.post(`/accounts/${accountId}/withdrawals/otp/request`,{amount,currency:currency.toUpperCase()})),
   onSuccess:(result:any)=>{
     setOtp("");
     setOtpSent(true);
     setCooldown(60);
     toast.success(result?.message ?? `OTP sent to ${codeDestination}. It expires in 5 minutes.`);
   },
   onError:e=>toast.error(errorMessage(e)),
 });
 const otpReady=mode!=="withdrawal"||/^\d{6}$/.test(otp);
 const canSubmit=Boolean(accountId&&amountIsPositive&&
   (mode!=="withdrawal"||(!withdrawalValidationMessage&&amountHasValidPrecision)));
 return <section className="portal-content p6-content">
   <PageHeading title={mode==="deposit"?"Deposit funds":"Withdraw funds"} subtitle="Choose an account and amount, then confirm."/>
   <div className="p6-form-layout">
     <article className="portal-card p6-panel">
       <form className="p6-form" onSubmit={e=>{
         e.preventDefault();
         if(!accountId||!amountIsPositive||(mode==="withdrawal"&&(!canSubmit||!otpReady||withdrawalValidationMessage)))return;
         mutation.mutate();
       }}>
         <label>Account
           <select required value={accountId} onChange={e=>{
             const next=accounts.data?.find(a=>a.id===e.target.value);
             setAccountId(e.target.value);
             setCurrency(next?.balances?.[0]?.currencyCode??"BDT");
             resetRequest();
           }}>
             <option value="">Select an account</option>
             {(accounts.data??[]).map(a=><option key={a.id} value={a.id}>{a.accountNumber} · {a.accountType} · {a.status}</option>)}
           </select>
         </label>
         {accounts.isLoading&&<small>Loading accounts…</small>}
         {accounts.isError&&<State kind="error" message={errorMessage(accounts.error)} retry={()=>void accounts.refetch()}/>}
         <label>Amount
           <input required inputMode="decimal" pattern="^\d+(\.\d{1,8})?$" min={precision===0?"1":String(Math.pow(10,-precision))} step={precision===0?"1":String(Math.pow(10,-precision))} placeholder="0.00" value={amount} onChange={e=>{setAmount(e.target.value);resetRequest();}}/>
           <small>{mode==="withdrawal"?`Enter a positive amount with up to ${precision} decimal place${precision===1?"":"s"}.`:"Positive decimal, up to 8 decimal places."}</small>
         </label>
         <label>Currency
           <select required value={currency} onChange={e=>{setCurrency(e.target.value);resetRequest();}}>
             {(selected?.balances??[]).map(b=><option key={b.currencyCode} value={b.currencyCode}>{b.currencyCode}</option>)}
           </select>
           <small>Choose a currency balance available on this account.</small>
         </label>
         {selected&&<div className="p6-info-box">
           Selected account: <strong>{selected.accountNumber}</strong><br/>
           Available balance: {(selected.balances??[]).map(x=>`${money(x.availableBalance,x.currencyCode)}`).join(" · ")||"Not returned"}<br/>
           Locked balance: {(selected.balances??[]).map(x=>`${money(x.lockedBalance??0,x.currencyCode)}`).join(" · ")||"Not returned"}
         </div>}
         {mode==="withdrawal"&&withdrawalValidationMessage&&<p className="p6-error-text" role="alert">{withdrawalValidationMessage}</p>}
         <div className="p6-info-box"><ShieldCheck size={16}/> This portfolio app uses test data only. Verify the selected account and amount before submitting.</div>
         {mode==="withdrawal"&&<>
           <button type="button" className="btn btn-secondary" disabled={!canSubmit||otpMutation.isPending||mutation.isPending||cooldown>0} onClick={()=>otpMutation.mutate()}>
             {otpMutation.isPending?"Sending OTP…":cooldown>0?`Resend OTP in ${cooldown}s`:otpSent?"Resend OTP":"Send OTP"}
           </button>
           {otpSent&&<label>OTP
             <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="6-digit code" value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,""))}/>
             <small>Enter the 6-digit code from your email.</small>
           </label>}
         </>}
         <button className="btn btn-primary" disabled={mutation.isPending||!canSubmit||!otpReady}>
           {mutation.isPending?"Processing…":mode==="deposit"?"Submit deposit":"Submit withdrawal"}
         </button>
         {mutation.isError&&<p className="p6-error-text" role="alert">{errorMessage(mutation.error)}{idem&&" You may retry this exact request with the same idempotency key."}</p>}
         {mutation.isSuccess&&<div className="p6-success-box">
           <Check/> {mutation.data?.message??"Request submitted"}
           {mutation.data?.transaction?.id&&<div>Transaction ID: {mutation.data.transaction.id}</div>}
           {mutation.data?.transaction?.status&&<div>Status: {String(mutation.data.transaction.status).replaceAll("_"," ")}</div>}
         </div>}
       </form>
     </article>
     <aside className="portal-card p6-panel">
       <h2>How it works</h2>
       <ol className="p6-steps">
         <li>Choose one of your accounts.</li>
         <li>Enter a positive amount and the account currency.</li>
         {mode==="withdrawal"&&<li>Request an OTP and enter the code sent to {codeDestination}.</li>}
         <li>Submit once and review the transaction reference.</li>
         {mode==="withdrawal"
           ? <li>The amount moves from available balance to locked balance while admin review is pending.</li>
           : <li>Review the account balance after the deposit is processed.</li>}
       </ol>
       {mode==="withdrawal"&&<p className="muted">A pending withdrawal is not yet paid out. An admin can approve or reject it. If no decision is made within 24 hours, it should expire and the held amount be released.</p>}
       <p className="muted">The client sends an Idempotency-Key. If a network timeout occurs, retry the same request using the same key; do not create a new key for the same intended action.</p>
     </aside>
   </div>
 </section>;
}

export function DepositPage(){return <MoneyMovementPage mode="deposit"/>}
export function WithdrawalPage(){return <MoneyMovementPage mode="withdrawal"/>}

export function TransferPage() {
  const accounts = useAccounts();
  const codeDestination = useCodeDestination();
  const { user } = useAuth();
  // In the demo, the other sample customers are offered as recipients.
  const demoRecipients = (useDemoAccounts().data?.accounts ?? [])
    .filter((account) => account.role === "CUSTOMER" && account.accountNumber && account.email !== String(user?.email ?? "").toLowerCase());
  const [searchParams, setSearchParams] = useSearchParams();
  const beneficiaries = useQuery<CustomerBeneficiary[]>({
    queryKey: ["beneficiaries"],
    queryFn: async () =>
      unwrap<CustomerBeneficiaryListResponse>(
        await api.get("/beneficiaries", { params: { page: 1, limit: 100 } }),
      ).beneficiaries,
  });
  const qc = useQueryClient();

  const [mode, setMode] = useState<"INTERNAL" | "EXTERNAL">("INTERNAL");
  const [sender, setSender] = useState("");
  const [receiver, setReceiver] = useState("");
  const [beneficiaryId, setBeneficiaryId] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("BDT");
  const [idem, setIdem] = useState("");
  const [otp, setOtp] = useState("");
  const [otpStep, setOtpStep] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [verifiedResult, setVerifiedResult] = useState<TransferResponseData | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const selectedSender = accounts.data?.find((account) => account.accountNumber === sender);
  const selectedBalance = selectedSender?.balances?.find((balance) => balance.currencyCode === currency);
  const limitsQuery = useQuery({
    queryKey: ["transfer-limits", currency],
    queryFn: async () => unwrapApiData((await api.get("/transactions/limits", { params: { currency } })).data) as {
      maximum: string; daily: string; dailyBdt: string; maximumBdt: string;
    },
    retry: false,
  });
  const selectedExternalBeneficiary = beneficiaries.data?.find((item) => item.id === beneficiaryId);
  const externalRecipients = (beneficiaries.data ?? []).filter(
    (item) => item.beneficiaryType === "EXTERNAL" && item.status === "ACTIVE",
  );
  const amountValid = /^\d+(\.\d{1,8})?$/.test(amount) && Number(amount) > 0;
  const formLocked = otpStep || verifiedResult !== null;
  const selectedInternalReceiver = beneficiaries.data?.find(
    (item) => item.accountReference === receiver && item.beneficiaryType === "INTERNAL" && item.provider === "INTERNAL",
  );

  const resetTransferSelection = () => {
    setOtpStep(false);
    setOtp("");
    setCooldown(0);
    setVerifiedResult(null);
    setIdem("");
  };

  // A beneficiary card can deep-link here with ?beneficiaryId=<uuid>.
  // Resolve it from the authenticated customer's beneficiary list before filling the form.
  useEffect(() => {
    const requestedBeneficiaryId = searchParams.get("beneficiaryId");
    if (!requestedBeneficiaryId || !beneficiaries.data) return;

    const selected = beneficiaries.data.find((item) => item.id === requestedBeneficiaryId);
    if (!selected || selected.status !== "ACTIVE") {
      toast.error("The selected beneficiary is unavailable or inactive.");
    } else if (selected.beneficiaryType === "INTERNAL" && selected.provider === "INTERNAL") {
      setMode("INTERNAL");
      setBeneficiaryId("");
      setReceiver(selected.accountReference);
      resetTransferSelection();
      toast.success(`${selected.displayName} selected as transfer recipient.`);
    } else if (selected.beneficiaryType === "EXTERNAL") {
      setMode("EXTERNAL");
      setReceiver("");
      setBeneficiaryId(selected.id);
      setCurrency(selected.currencyCode);
      resetTransferSelection();
      toast.success(`${selected.displayName} selected as external recipient.`);
    } else {
      toast.error("This beneficiary type cannot be used for transfers.");
    }

    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("beneficiaryId");
      return next;
    }, { replace: true });
  }, [searchParams, beneficiaries.data, setSearchParams]);

  const transferDetails = (): CreateInternalTransferRequest => ({
    senderAccount: sender,
    receiverAccount: receiver.trim(),
    amount: amount.trim(),
    currency: currency.toUpperCase(),
  });

  const externalTransferDetails = () => ({
    senderAccount: sender,
    beneficiaryId,
    amount: amount.trim(),
    currency: currency.toUpperCase(),
  });

  const resetVerification = () => {
    setOtpStep(false);
    setOtp("");
    setCooldown(0);
    setVerifiedResult(null);
    setIdem("");
  };

  const requestOtp = useMutation<{ message: string; expiresInSeconds?: number }, Error, void>({
    mutationFn: async () => {
      const key = idem || crypto.randomUUID();
      setIdem(key);
      return unwrap<{ message: string; expiresInSeconds?: number }>(
        await api.post("/transfers", transferDetails(), { headers: { "Idempotency-Key": key } }),
      );
    },
    onSuccess: (result) => {
      setOtpStep(true);
      setOtp("");
      setCooldown(60);
      toast.success(result.message || `Transfer verification code sent to ${codeDestination}.`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const verifyOtp = useMutation<TransferResponseData, Error, void>({
    mutationFn: async () => {
      const key = idem || crypto.randomUUID();
      setIdem(key);
      return unwrap<TransferResponseData>(
        await api.post("/transfers/otp/verify", { ...transferDetails(), otp }, {
          headers: { "Idempotency-Key": key },
        }),
      );
    },
    onSuccess: async (result) => {
      setVerifiedResult(result);
      setOtpStep(false);
      toast.success(result.message || "Transfer verification completed.");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["customer", "accounts"] }),
        qc.invalidateQueries({ queryKey: ["customer", "transactions"] }),
      ]);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const requestExternalOtp = useMutation<{ message: string; expiresInSeconds?: number }, Error, void>({
    mutationFn: async () =>
      unwrap<{ message: string; expiresInSeconds?: number }>(
        await api.post("/transfers/external/otp/request", externalTransferDetails()),
      ),
    onSuccess: (result) => {
      setOtpStep(true);
      setOtp("");
      setCooldown(60);
      toast.success(result.message || `External transfer OTP sent to ${codeDestination}.`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const verifyExternalOtp = useMutation<TransferResponseData, Error, void>({
    mutationFn: async () => {
      const key = idem || crypto.randomUUID();
      setIdem(key);
      return unwrap<TransferResponseData>(
        await api.post("/transfers/external/otp/verify", { ...externalTransferDetails(), otp }, {
          headers: { "Idempotency-Key": key },
        }),
      );
    },
    onSuccess: async (result) => {
      setVerifiedResult(result);
      setOtpStep(false);
      toast.success(result.message || "External transfer request submitted.");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["customer", "accounts"] }),
        qc.invalidateQueries({ queryKey: ["customer", "transactions"] }),
        qc.invalidateQueries({ queryKey: ["beneficiaries"] }),
      ]);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const refreshExternalStatus = useMutation<TransferResponseData, Error, string>({
    mutationFn: async (transactionId) => {
      const response = unwrap<{ transaction: CustomerTransaction }>(
        await api.get(`/transfers/external/${encodeURIComponent(transactionId)}/status`),
      );
      return {
        message: "External transfer status retrieved.",
        transaction: response.transaction,
      } as TransferResponseData;
    },
    onSuccess: async (result) => {
      setVerifiedResult(result);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["customer", "accounts"] }),
        qc.invalidateQueries({ queryKey: ["customer", "transactions"] }),
      ]);
      toast.success("External transfer status refreshed.");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const cancelTransfer = useMutation<unknown, Error, string>({
    mutationFn: async (transactionId) =>
      api.post(`/transfers/${encodeURIComponent(transactionId)}/cancel`),
    onSuccess: async () => {
      toast.success("Pending transfer cancelled. The reserved money is back in your balance.");
      setVerifiedResult((current) => current ? {
        ...current,
        message: "Transfer cancelled. Reserved funds have been released.",
        transaction: { ...current.transaction, status: "CANCELLED" },
      } : current);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["customer", "accounts"] }),
        qc.invalidateQueries({ queryKey: ["customer", "transactions"] }),
      ]);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const transferStatus = String(verifiedResult?.transaction?.status ?? "").toUpperCase();
  const isPendingApproval = ["PENDING", "PENDING_APPROVAL", "PENDING_ADMIN_APPROVAL"].includes(transferStatus);
  const canStart = Boolean(sender) && amountValid &&
    (mode === "INTERNAL" ? Boolean(receiver.trim()) && (selectedInternalReceiver?.accountReference !== sender) && (receiver.trim() !== sender)
      : Boolean(selectedExternalBeneficiary &&
        selectedExternalBeneficiary.currencyCode === currency &&
        ["VERIFIED", "SIMULATED"].includes(selectedExternalBeneficiary.verificationStatus ?? "")));

  return (
    <section className="portal-content p6-content">
      <PageHeading title="Fund transfer" subtitle="Transfer securely to internal accounts or verified external beneficiaries using OTP verification." />
      <div className="p6-form-layout">
        <article className="portal-card p6-panel">
          <form className="p6-form" onSubmit={(event) => {
            event.preventDefault();
            if (otpStep) {
              if (mode === "EXTERNAL") verifyExternalOtp.mutate();
              else verifyOtp.mutate();
            } else if (!verifiedResult) {
              if (mode === "EXTERNAL") requestExternalOtp.mutate();
              else requestOtp.mutate();
            }
          }}>
            <label>
              Transfer type
              <select disabled={formLocked} value={mode} onChange={(event) => {
                setMode(event.target.value as "INTERNAL" | "EXTERNAL");
                setReceiver("");
                setBeneficiaryId("");
                resetVerification();
              }}>
                <option value="INTERNAL">Internal bank transfer</option>
                <option value="EXTERNAL">External provider transfer</option>
              </select>
            </label>

            <label>
              From account
              <select required disabled={formLocked} value={sender} onChange={(event) => {
                const next = event.target.value;
                const account = accounts.data?.find((item) => item.accountNumber === next);
                setSender(next);
                setCurrency(account?.balances?.[0]?.currencyCode ?? "BDT");
                resetVerification();
              }}>
                <option value="">Choose source account</option>
                {(accounts.data ?? []).map((account) => (
                  <option key={account.id} value={account.accountNumber}>
                    {account.accountNumber} · {account.accountType}
                  </option>
                ))}
              </select>
              {selectedBalance && <small>Available: {money(selectedBalance.availableBalance, currency)} · Locked: {money(selectedBalance.lockedBalance, currency)}</small>}
            </label>

            {mode === "INTERNAL" ? (
              <>
                <label>
                  Receiver account number
                  <input required disabled={formLocked} inputMode="text" autoComplete="off" value={receiver}
                    onChange={(event) => { setReceiver(event.target.value); resetVerification(); }}
                    placeholder="Recipient account number" />
                  <small>Use the recipient’s customer-facing account number, not a database UUID.</small>
                </label>
                {demoRecipients.length > 0 && (
                  <div className="demo-recipients">
                    <span>Demo customers:</span>
                    {demoRecipients.map((account) => (
                      <button key={account.key} type="button" className="btn btn-secondary btn-sm" disabled={formLocked}
                        onClick={() => { setReceiver(account.accountNumber ?? ""); resetVerification(); }}>
                        {account.name} · {account.accountNumber}
                      </button>
                    ))}
                  </div>
                )}
                {(beneficiaries.data ?? []).some((item) => item.beneficiaryType === "INTERNAL" && item.provider === "INTERNAL" && item.status === "ACTIVE") && (
                  <label>
                    Saved internal beneficiary
                    <select disabled={formLocked} value={selectedInternalReceiver?.id ?? ""} onChange={(event) => {
                      const selected = beneficiaries.data?.find((item) => item.id === event.target.value);
                      if (selected) { setReceiver(selected.accountReference); resetVerification(); }
                      else { setReceiver(""); resetVerification(); }
                    }}>
                      <option value="">Choose saved beneficiary (optional)</option>
                      {beneficiaries.data!.filter((item) => item.beneficiaryType === "INTERNAL" && item.provider === "INTERNAL" && item.status === "ACTIVE")
                        .map((item) => <option key={item.id} value={item.id}>{item.displayName} · {item.accountReference}</option>)}
                    </select>
                  </label>
                )}
              </>
            ) : (
              <label>
                Verified external beneficiary
                <select required disabled={formLocked} value={beneficiaryId} onChange={(event) => {
                  const selected = beneficiaries.data?.find((item) => item.id === event.target.value);
                  setBeneficiaryId(event.target.value);
                  if (selected) setCurrency(selected.currencyCode);
                  resetVerification();
                }}>
                  <option value="">Choose an external beneficiary</option>
                  {externalRecipients.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.displayName} · {providerName(item.provider)} · {item.currencyCode} · {item.verificationStatus ?? "UNVERIFIED"}
                    </option>
                  ))}
                </select>
                {selectedExternalBeneficiary && (
                  <>
                    <small>
                      {providerName(selectedExternalBeneficiary.provider)} · {selectedExternalBeneficiary.currencyCode} · Verification: {selectedExternalBeneficiary.verificationStatus ?? "UNVERIFIED"}
                      {selectedExternalBeneficiary.verificationStatus !== "VERIFIED" && selectedExternalBeneficiary.verificationStatus !== "SIMULATED"
                        ? " — recipient verification is required before transfer."
                        : ""}
                    </small>
                    <label>
                      Recipient account / provider reference
                      <input value={selectedExternalBeneficiary.accountReference} readOnly aria-readonly="true" />
                      <small>Auto-filled from the selected saved beneficiary. This value is not editable on the transfer screen.</small>
                    </label>
                  </>
                )}
                {externalRecipients.length === 0 && <small>No active external beneficiaries. Add and verify one from Beneficiaries first.</small>}
              </label>
            )}

            <label>
              Amount
              <input required disabled={formLocked} inputMode="decimal" pattern="^\d+(\.\d{1,8})?$" min="0.00000001"
                value={amount} onChange={(event) => { setAmount(event.target.value); resetVerification(); }} placeholder="0.00" />
            </label>

            {mode === "INTERNAL" ? (
              <label>
                Currency
                <select required disabled={formLocked} value={currency} onChange={(event) => { setCurrency(event.target.value); resetVerification(); }}>
                  {(selectedSender?.balances ?? []).map((balance) => <option key={balance.currencyCode} value={balance.currencyCode}>{balance.currencyCode}</option>)}
                </select>
              </label>
            ) : (
              <div className="p6-info-box">
                <ShieldCheck size={16} />
                <div><strong>External transfer currency</strong><br />
                  Currency is fixed to the selected beneficiary’s saved currency ({selectedExternalBeneficiary?.currencyCode ?? "—"}). The backend validates provider and currency compatibility.</div>
              </div>
            )}

            {mode === "INTERNAL" && (
              <div className="p6-info-box">
                <ShieldCheck size={16} />
                <div>{limitsQuery.data ? (
                    <><strong>Daily transfer limit: {money(limitsQuery.data.daily, currency)}{currency !== "BDT" && ` (৳${Number(limitsQuery.data.dailyBdt).toLocaleString()})`}</strong><br />
                    One transfer can be at most {money(limitsQuery.data.maximum, currency)}. </>
                  ) : (
                    <><strong>Daily transfer limit (BDT equivalent)</strong><br />
                    {limitsQuery.isError && `${errorMessage(limitsQuery.error)}. `}</>
                  )}
                  This is a customer-level limit across your accounts. Foreign-currency transfers are converted using the backend’s exchange rate. The backend determines whether this transfer completes immediately or requires admin approval.</div>
              </div>
            )}

            {otpStep && (
              <div className="p6-otp-panel">
                <h3>Email verification</h3>
                <p>Enter the 6-digit code sent to {codeDestination}. It expires in 5 minutes and is bound to these transfer details.</p>
                <label>6-digit OTP
                  <input autoFocus required inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                    pattern="^\d{6}$" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="000000" />
                </label>
                <div className="p6-form-actions">
                  <button type="button" className="btn btn-secondary" onClick={() => resetVerification()}>Edit transfer</button>
                  <button type="button" className="btn btn-secondary"
                    disabled={cooldown > 0 || requestOtp.isPending || requestExternalOtp.isPending}
                    onClick={() => mode === "EXTERNAL" ? requestExternalOtp.mutate() : requestOtp.mutate()}>
                    {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
                  </button>
                </div>
              </div>
            )}

            {!verifiedResult && (
              <button className="btn btn-primary"
                disabled={!canStart || requestOtp.isPending || verifyOtp.isPending || requestExternalOtp.isPending || verifyExternalOtp.isPending || (otpStep && !/^\d{6}$/.test(otp))}>
                {requestOtp.isPending || requestExternalOtp.isPending ? "Sending OTP…" :
                  verifyOtp.isPending || verifyExternalOtp.isPending ? "Verifying…" :
                    otpStep ? "Verify & continue transfer" : "Continue · Send OTP"}
              </button>
            )}

            {(requestOtp.isError || verifyOtp.isError || requestExternalOtp.isError || verifyExternalOtp.isError) &&
              <p className="p6-error-text" role="alert">
                {errorMessage(requestOtp.error ?? verifyOtp.error ?? requestExternalOtp.error ?? verifyExternalOtp.error)}
                {otpStep && " Check the code and transfer details, then try again."}
              </p>}

            {verifiedResult && (
              <div className="p6-success-box" role="status">
                <Check /> <strong>{verifiedResult.message}</strong>
                <div className="mt-2">Status: <Status value={transferStatus || "UNKNOWN"}/></div>
                {verifiedResult.transaction?.id && <div>Transaction: {verifiedResult.transaction.id}</div>}
                {mode === "EXTERNAL" && verifiedResult.transaction?.id && transferStatus !== "COMPLETED" && transferStatus !== "FAILED" && (
                  <button type="button" className="btn btn-secondary btn-sm mt-2"
                    disabled={refreshExternalStatus.isPending}
                    onClick={() => refreshExternalStatus.mutate(verifiedResult.transaction.id)}>
                    {refreshExternalStatus.isPending ? "Checking…" : "Refresh provider status"}
                  </button>
                )}
                {isPendingApproval && <p>Your internal transfer is awaiting admin review. Funds are reserved; approval is required before completion.</p>}
                {transferStatus === "PROCESSING" && mode === "EXTERNAL" && <p>The provider has not confirmed the payout yet. The money stays reserved until the provider confirms success or failure.</p>}
                {transferStatus === "COMPLETED" && <p>Transfer completed successfully.</p>}
                {transferStatus === "FAILED" && mode === "EXTERNAL" && <p>The provider reported a failure. The reserved money has been returned to your balance.</p>}
                {mode === "INTERNAL" && isPendingApproval && verifiedResult.transaction?.id && <button type="button" className="btn btn-secondary btn-sm mt-2"
                  disabled={cancelTransfer.isPending} onClick={() => cancelTransfer.mutate(verifiedResult.transaction.id)}>
                  {cancelTransfer.isPending ? "Cancelling…" : "Cancel pending transfer"}
                </button>}
                <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={() => {
                  setSender(""); setReceiver(""); setBeneficiaryId(""); setAmount(""); setCurrency("BDT"); setOtp(""); setOtpStep(false); setVerifiedResult(null); setIdem("");
                }}>Make another transfer</button>
              </div>
            )}
          </form>
        </article>

        <aside className="portal-card p6-panel">
          <h2>Transfer security</h2>
          <ul className="p6-steps">
            <li>Only your active account can be used as the source.</li>
            <li>Internal and external transfers both require OTP verification.</li>
            <li>External payouts can only use active, verified beneficiaries.</li>
            <li>External provider outcomes may remain PROCESSING until reconciliation confirms the result.</li>
            <li>Do not retry an uncertain external transfer with a new request; refresh its status first.</li>
          </ul>
          <p className="muted">Saving a recipient does not send money. Each payment is checked when you make it.</p>
        </aside>
      </div>
    </section>
  );
}

export function BeneficiariesPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<AnyRecord | null>(null);
  const emptyForm = {
    beneficiaryType: "INTERNAL",
    displayName: "",
    accountReference: "",
    provider: "INTERNAL",
    currencyCode: "BDT",
  };
  const [form, setForm] = useState(emptyForm);

  const q = useQuery<CustomerBeneficiary[]>({
    queryKey: ["beneficiaries"],
    queryFn: async () =>
      unwrap<CustomerBeneficiaryListResponse>(
        await api.get("/beneficiaries", { params: { page: 1, limit: 100 } }),
      ).beneficiaries,
  });

  const isExternal = form.beneficiaryType === "EXTERNAL";
  const providerOptions = ["BKASH", "NAGAD", "ROCKET", "PAYPAL", "PAYONEER", "WISE", "STRIPE"];
  const recipientLabel = form.provider === "PAYPAL" || form.provider === "PAYONEER"
    ? "Recipient email"
    : form.provider === "STRIPE"
      ? "Connected Stripe account ID"
      : form.provider === "WISE"
        ? "Recipient email or Wise recipient ID"
        : "Recipient mobile number";

  const referencePattern = form.provider === "BKASH" || form.provider === "NAGAD" || form.provider === "ROCKET"
    ? "^01[3-9][0-9]{8}$"
    : form.provider === "PAYPAL" || form.provider === "PAYONEER"
      ? "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$"
      : form.provider === "STRIPE"
        ? "^acct_[A-Za-z0-9]{8,64}$"
        : undefined;

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        ...form,
        beneficiaryType: isExternal ? "EXTERNAL" : "INTERNAL",
        provider: isExternal ? form.provider : "INTERNAL",
        currencyCode: form.currencyCode.toUpperCase(),
        accountReference: form.accountReference.trim(),
      };
      return editing
        ? unwrap(await api.patch(`/beneficiaries/${editing.id}`, {
            displayName: payload.displayName,
          }))
        : unwrap(await api.post("/beneficiaries", payload));
    },
    onSuccess: async () => {
      toast.success(editing ? "Beneficiary updated. Verify the recipient again if its details changed." : "Beneficiary created.");
      setEditing(null);
      setForm(emptyForm);
      await qc.invalidateQueries({ queryKey: ["beneficiaries"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const verify = useMutation({
    mutationFn: async (beneficiaryId: string) =>
      unwrap(await api.post(`/beneficiaries/${encodeURIComponent(beneficiaryId)}/verify`, {})),
    onSuccess: async (result: AnyRecord) => {
      toast.success(result?.message ?? "Recipient verification request completed.");
      await qc.invalidateQueries({ queryKey: ["beneficiaries"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const del = useMutation({
    mutationFn: (id: string) => api.delete(`/beneficiaries/${encodeURIComponent(id)}`),
    onSuccess: async () => {
      toast.success("Beneficiary deleted");
      await qc.invalidateQueries({ queryKey: ["beneficiaries"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const startEdit = (beneficiary: CustomerBeneficiary) => {
    setEditing(beneficiary);
    setForm({
      beneficiaryType: beneficiary.beneficiaryType,
      displayName: beneficiary.displayName,
      accountReference: beneficiary.accountReference,
      provider: beneficiary.provider ?? "INTERNAL",
      currencyCode: beneficiary.currencyCode,
    });
  };

  const resetForm = () => {
    setEditing(null);
    setForm(emptyForm);
  };

  return (
    <section className="portal-content p6-content">
      <PageHeading title="Beneficiaries" subtitle="Save internal recipients or external provider recipients. External recipients must be verified before payout." />
      <div className="p6-form-layout">
        <article className="portal-card p6-panel">
          <h2>{editing ? "Edit beneficiary" : "Add beneficiary"}</h2>
          <form className="p6-form" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
            <label>
              Beneficiary type
              <select value={form.beneficiaryType} disabled={Boolean(editing)} onChange={(event) => {
                const nextType = event.target.value;
                setForm({
                  ...form,
                  beneficiaryType: nextType,
                  provider: nextType === "INTERNAL" ? "INTERNAL" : "BKASH",
                  currencyCode: nextType === "INTERNAL" ? "BDT" : "BDT",
                });
              }}>
                <option value="INTERNAL">Internal bank account</option>
                <option value="EXTERNAL">External provider</option>
              </select>
              {editing && <small>Beneficiary type cannot be changed after creation. Create a new beneficiary to change the type.</small>}
            </label>

            <label>
              Display name
              <input required maxLength={100} value={form.displayName}
                onChange={(event) => setForm({ ...form, displayName: event.target.value })} />
            </label>

            {isExternal && (
              <label>
                Provider
                <select value={form.provider} disabled={Boolean(editing)} onChange={(event) => setForm({ ...form, provider: event.target.value })}>
                  {providerOptions.map((provider) => <option key={provider} value={provider}>{providerName(provider)}</option>)}
                </select>
                {editing && <small>Provider cannot be changed while editing an existing beneficiary.</small>}
              </label>
            )}

            <label>
              {isExternal ? recipientLabel : "Recipient account number"}
              <input required maxLength={128} readOnly={Boolean(editing)}
                inputMode={isExternal && ["BKASH", "NAGAD", "ROCKET"].includes(form.provider) ? "numeric" : "text"}
                autoComplete="off"
                pattern={isExternal ? referencePattern : undefined}
                value={form.accountReference}
                onChange={(event) => setForm({ ...form, accountReference: event.target.value })}
                placeholder={isExternal ? "Enter provider recipient reference" : "Customer-facing account number"} />
              {isExternal && (
                <small>
                  {["BKASH", "NAGAD", "ROCKET"].includes(form.provider)
                    ? "Use a Bangladesh mobile number: 01XXXXXXXXX."
                    : form.provider === "STRIPE"
                      ? "Use the recipient's connected account ID beginning with acct_."
                      : form.provider === "WISE"
                        ? "Use an email address or the recipient identifier supplied by Wise."
                        : "Use the recipient email address registered with the provider."}
                </small>
              )}
            </label>

            <label>
              Currency code
              <input required minLength={3} maxLength={3} pattern="[A-Za-z]{3}"
                readOnly={Boolean(editing) || (isExternal && ["BKASH", "NAGAD", "ROCKET"].includes(form.provider))}
                value={form.currencyCode}
                onChange={(event) => setForm({ ...form, currencyCode: event.target.value.toUpperCase() })} />
              {isExternal && ["BKASH", "NAGAD", "ROCKET"].includes(form.provider) && <small>Local mobile wallet providers require BDT.</small>}
            </label>

            {isExternal && (
              <div className="p6-info-box">
                <ShieldCheck size={16} />
                <div>
                  <strong>Recipient verification is required</strong><br />
                  Saving an external beneficiary does not verify ownership or enable payouts. Use the Verify recipient action after saving. Real provider verification depends on a configured backend adapter.
                </div>
              </div>
            )}

            <div className="p6-form-actions">
              <button className="btn btn-primary" disabled={save.isPending || !form.displayName.trim() || !form.accountReference.trim()}>
                {save.isPending ? "Saving…" : editing ? "Save changes" : "Create beneficiary"}
              </button>
              {editing && <button type="button" className="btn btn-secondary" onClick={resetForm}>Cancel</button>}
            </div>
          </form>
        </article>

        <article className="portal-card p6-panel">
          <div className="p6-panel-head"><div><h2>Saved beneficiaries</h2><p>Your saved recipients and verification state</p></div></div>
          {q.isLoading ? <State /> :
            q.isError ? <State kind="error" message={errorMessage(q.error)} retry={() => void q.refetch()} /> :
              !q.data?.length ? <State kind="empty" message="You have not added any beneficiaries yet." /> :
                <div className="p6-beneficiary-list">
                  {(q.data ?? []).map((beneficiary) => (
                    <div className="p6-beneficiary" key={beneficiary.id}>
                      <div>
                        <strong>{beneficiary.displayName}</strong>
                        <span>{beneficiary.accountReference}</span>
                        <small>{beneficiaryRoute(beneficiary.beneficiaryType, beneficiary.provider)} · {beneficiary.currencyCode}</small>
                        <Status value={beneficiary.status} />
                        {beneficiary.beneficiaryType === "EXTERNAL" && (
                          <div className="mt-2">
                            <small>Recipient verification: </small>
                            <Status value={beneficiary.verificationStatus ?? "UNVERIFIED"} />
                            {beneficiary.verifiedAt && <small> · Verified {date(beneficiary.verifiedAt)}</small>}
                            {beneficiary.verificationAttempts !== undefined && <small> · Attempts {beneficiary.verificationAttempts}/5</small>}
                          </div>
                        )}
                      </div>
                      <div className="p6-inline-actions">
                        {beneficiary.status === "ACTIVE" && (
                          <button
                            className="btn btn-primary btn-sm"
                            type="button"
                            onClick={() => navigate(`/customer/transfer?beneficiaryId=${encodeURIComponent(beneficiary.id)}`)}
                          >
                            Transfer
                          </button>
                        )}
                        {beneficiary.beneficiaryType === "EXTERNAL" && beneficiary.status === "ACTIVE" && beneficiary.verificationStatus !== "VERIFIED" && beneficiary.verificationStatus !== "SIMULATED" && (
                          <button className="btn btn-primary btn-sm" disabled={verify.isPending}
                            onClick={() => verify.mutate(beneficiary.id)}>
                            {verify.isPending && verify.variables === beneficiary.id ? "Verifying…" : "Verify recipient"}
                          </button>
                        )}
                        <button className="btn btn-secondary btn-sm" onClick={() => startEdit(beneficiary)}>Edit</button>
                        <button className="btn btn-danger btn-sm" disabled={del.isPending}
                          onClick={() => { if (confirm(`Delete beneficiary ${beneficiary.displayName}?`)) del.mutate(beneficiary.id); }}>
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>}
        </article>
      </div>
    </section>
  );
}

export function NotificationsPage() {
 const qc=useQueryClient(); const [unread,setUnread]=useState(false);
 const q=useQuery<CustomerNotificationListResponse>({queryKey:["notifications",unread],queryFn:async()=>unwrap<CustomerNotificationListResponse>(await api.get("/notifications",{params:{page:1,limit:50,unreadOnly:String(unread)}}))});
 const mark=useMutation({mutationFn:(id:string)=>api.patch(`/notifications/${id}/read`),onSuccess:()=>{toast.success("Notification marked as read");void qc.invalidateQueries({queryKey:["notifications"]});},onError:e=>toast.error(errorMessage(e))});
 const rows=q.data?.notifications??[];
 return <section className="portal-content p6-content"><PageHeading title="Notifications" subtitle="Review account and security updates." action={<label className="p6-check-filter"><input type="checkbox" checked={unread} onChange={e=>setUnread(e.target.checked)}/> Unread only</label>}/><article className="portal-card p6-panel"><div className="p6-panel-head"><div><h2>Inbox</h2><p>{q.data?.unreadCount??0} unread notifications</p></div></div>{q.isLoading?<State/>:q.isError?<State kind="error" message={errorMessage(q.error)} retry={()=>void q.refetch()}/>:rows.length===0?<State kind="empty" message="You are all caught up."/>:<div className="p6-notification-list">{rows.map((n:AnyRecord)=><div className={`p6-notification ${n.status==="SENT"?"unread":""}`} key={n.id}><span className="p6-notification-icon"><Bell size={18}/></span><div><strong>{n.title}</strong><p>{n.message}</p><small>{date(n.createdAt)} · {n.channel} · {n.status}</small></div>{n.status==="SENT"&&<button className="btn btn-secondary btn-sm" disabled={mark.isPending} onClick={()=>mark.mutate(n.id)}>Mark read</button>}</div>)}</div>}</article></section>;
}

export function ProfilePage() {
 const qc=useQueryClient(); const navigate=useNavigate(); const {refreshUser,logout}=useAuth();
 const demo=useDemoAccounts().data; const codeDestination=useCodeDestination();
 const q=useQuery<CustomerProfile>({queryKey:["profile"],queryFn:async()=>unwrap<CustomerProfile>(await api.get("/users/me"))});
 const [name,setName]=useState<string|undefined>(undefined); const [phone,setPhone]=useState<string|undefined>(undefined);
 const [pw,setPw]=useState({current:"",next:"",confirm:""}); const [codePassword,setCodePassword]=useState("");
 const profile=q.data as AnyRecord|undefined;
 const email=String(profile?.email??"").toLowerCase();
 // Shared demo accounts keep their published details; the rest of the demo can be tried.
 const isDemo=Boolean(demo?.accounts.some(a=>a.email===email));
 const isStaff=Boolean(profile?.role&&profile.role!=="CUSTOMER");
 const codesOn=isStaff||Boolean(profile?.twoFactorEnabled);
 const update=useMutation({mutationFn:async()=>unwrap(await api.patch("/users/me",{...(name!==undefined?{name}:{}),...(phone!==undefined?{phone:phone===""?null:phone}:{})})),onSuccess:async()=>{toast.success("Profile updated");await qc.invalidateQueries({queryKey:["profile"]});setName(undefined);setPhone(undefined);await refreshUser();},onError:e=>toast.error(errorMessage(e))});
 const changePassword=useMutation({mutationFn:async()=>unwrap(await api.post("/users/me/password",{currentPassword:pw.current,newPassword:pw.next})),onSuccess:async()=>{toast.success("Password changed. Please sign in again with the new password.");setPw({current:"",next:"",confirm:""});await logout();navigate("/login");},onError:e=>toast.error(errorMessage(e))});
 const toggleCodes=useMutation({mutationFn:async(enabled:boolean)=>unwrap(await api.patch("/users/me/two-factor",{enabled,currentPassword:codePassword})),onSuccess:async(_r,enabled)=>{toast.success(enabled?"Sign-in codes are on.":"Sign-in codes are off.");setCodePassword("");await qc.invalidateQueries({queryKey:["profile"]});},onError:e=>toast.error(errorMessage(e))});
 const mismatch=pw.confirm!==""&&pw.next!==pw.confirm;
 return <section className="portal-content p6-content"><PageHeading eyebrow="MY ACCOUNT" title="Profile & settings" subtitle="Your details, password and sign-in security."/>
 {q.isLoading?<State/>:q.isError?<State kind="error" message={errorMessage(q.error)} retry={()=>void q.refetch()}/>:<>
 <article className="portal-card p6-panel p6-profile"><div className="p6-profile-avatar"><UserRound size={28}/></div><div className="p6-profile-meta"><h2>{profile?.name??"Customer"}</h2><p>{profile?.email??"—"}</p><Status value={profile?.status}/><small>Role: {String(profile?.role??"CUSTOMER").replaceAll("_"," ")}</small></div>
 <form className="p6-form p6-profile-form" onSubmit={e=>{e.preventDefault();update.mutate();}}>
  {isDemo&&<div className="p6-info-box" role="note"><LockKeyhole size={16}/> This is a shared demo account, so its name, phone and password stay as published. You can still try sign-in codes below and everything else in the demo.</div>}
  <fieldset disabled={isDemo} className="p6-fieldset">
   <label>Name<input required minLength={2} maxLength={100} value={name??profile?.name??""} onChange={e=>setName(e.target.value)}/></label>
   <label>Phone<input minLength={7} maxLength={20} value={phone??profile?.phone??""} onChange={e=>setPhone(e.target.value)}/></label>
   <label>Email<input disabled value={profile?.email??""}/><small>To use another email address, contact support.</small></label>
   <button className="btn btn-primary" disabled={update.isPending||(name===undefined&&phone===undefined)}>{update.isPending?"Saving…":"Save profile"}</button>
  </fieldset>
 </form></article>

 <article className="portal-card p6-panel"><h2>Change password</h2><p className="muted">After the change you are signed out on every device and sign in again with the new password.</p>
 <form className="p6-form" onSubmit={e=>{e.preventDefault();if(!mismatch)changePassword.mutate();}}>
  <fieldset disabled={isDemo} className="p6-fieldset">
   <label>Current password<input type="password" autoComplete="current-password" required value={pw.current} onChange={e=>setPw({...pw,current:e.target.value})}/></label>
   <label>New password<input type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={pw.next} onChange={e=>setPw({...pw,next:e.target.value})}/><small>At least 8 characters.</small></label>
   <label>Repeat new password<input type="password" autoComplete="new-password" required value={pw.confirm} onChange={e=>setPw({...pw,confirm:e.target.value})} aria-invalid={mismatch}/>{mismatch&&<small className="p6-error-text" role="alert">The two new passwords are not the same.</small>}</label>
   <button className="btn btn-primary" disabled={changePassword.isPending||mismatch}>{changePassword.isPending?"Changing…":"Change password"}</button>
  </fieldset>
  {isDemo&&<small className="muted">Turned off for demo accounts.</small>}
 </form></article>

 <article className="portal-card p6-panel"><h2>Sign-in codes (two-step sign-in)</h2>
 <p className="muted">When this is on, every sign-in also needs a 6-digit code, so someone who learns your password still cannot get in.</p>
 <p className="muted">Codes go to: <strong>{codeDestination}</strong></p>
 <div className="p6-info-box" role="status"><ShieldCheck size={16}/> {isStaff?"Always on for staff accounts.":codesOn?"On: each sign-in asks for a code.":"Off: your password alone signs you in."}</div>
 {!isStaff&&<form className="p6-form" onSubmit={e=>{e.preventDefault();toggleCodes.mutate(!codesOn);}}>
  <label>Current password<input type="password" autoComplete="current-password" required value={codePassword} onChange={e=>setCodePassword(e.target.value)}/><small>Needed to change this setting.</small></label>
  <button className={codesOn?"btn btn-secondary":"btn btn-primary"} disabled={toggleCodes.isPending}>{toggleCodes.isPending?"Saving…":codesOn?"Turn off sign-in codes":"Turn on sign-in codes"}</button>
 </form>}
 </article>
 </>}
 </section>;
}

type DecisionRecord = {
  publicReference: string;
  phase?: string;
  decision?: string;
  status?: string;
  securityStatus?: string;
  customerTitle?: string;
  customerMessage?: string;
  customerReasons?: string[];
  requiredActions?: string[];
  transaction?: {
    reference?: string | null;
    type?: string | null;
    status?: string | null;
    amount?: string | null;
    currency?: string | null;
    recipient?: string | null;
    createdAt?: string | null;
  };
  transactionImpact?: AnyRecord;
  decisionAt?: string | null;
  createdAt?: string;
  decisionVersion?: number;
};
type DecisionSummary = {
  totalDecisions?: number;
  approved?: number;
  underReview?: number;
  stepUpRequired?: number;
  blocked?: number;
  informational?: number;
};
type DecisionTimelineEvent = {
  eventType?: string;
  publicTitle?: string;
  publicMessage?: string;
  occurredAt?: string;
};

const decisionLabel = (value?: string | null) =>
  (value ?? "UNKNOWN").replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
const isAppealEligible = (status?: string) =>
  ["UNDER_REVIEW", "BLOCKED", "REJECTED", "STEP_UP_REQUIRED"].includes(String(status ?? "").toUpperCase());
const isSecurityActionEligible = isAppealEligible;

export function DecisionExplanationsPage() {
  const [filters, setFilters] = useState({ search: "", decision: "", status: "", transactionType: "" });
  const [activeReference, setActiveReference] = useState("");
  const [confirmationNote, setConfirmationNote] = useState("");
  const [appealReason, setAppealReason] = useState("");
  const [appealDescription, setAppealDescription] = useState("");
  // The server writes these explanations itself, in English or Bengali.
  const locale = useLanguage();
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [showAppeal, setShowAppeal] = useState(false);
  const [confirmationChoice, setConfirmationChoice] = useState<"INITIATED" | "NOT_INITIATED">("INITIATED");
  const queryClient = useQueryClient();

  const summary = useQuery<DecisionSummary>({
    queryKey: ["customer", "decision-center", "summary"],
    queryFn: async () => unwrap<DecisionSummary>(await api.get("/customer/decision-explanations/summary")),
  });
  const decisions = useQuery<DecisionRecord[]>({
    queryKey: ["customer", "decision-center", "list", filters, locale],
    queryFn: async () => unwrap<DecisionRecord[]>(await api.get("/customer/decision-explanations/me", {
      params: {
        page: 1, limit: 50, locale, sort: "desc",
        ...(filters.search.trim() ? { search: filters.search.trim() } : {}),
        ...(filters.decision ? { decision: filters.decision } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.transactionType ? { transactionType: filters.transactionType } : {}),
      },
    })),
  });
  const rows = decisions.data ?? [];
  const active = rows.find((item) => item.publicReference === activeReference) ?? null;

  const detail = useQuery<DecisionRecord>({
    queryKey: ["customer", "decision-center", "detail", activeReference, locale],
    enabled: Boolean(activeReference),
    queryFn: async () => unwrap<DecisionRecord>(await api.get(`/customer/decision-explanations/${encodeURIComponent(activeReference)}`, { params: { locale } })),
  });
  const timeline = useQuery<DecisionTimelineEvent[]>({
    queryKey: ["customer", "decision-center", "timeline", activeReference, locale],
    enabled: Boolean(activeReference),
    queryFn: async () => unwrap<DecisionTimelineEvent[]>(await api.get(`/customer/decision-explanations/${encodeURIComponent(activeReference)}/timeline`, { params: { locale } })),
  });
  const impact = useQuery<AnyRecord>({
    queryKey: ["customer", "decision-center", "impact", activeReference],
    enabled: Boolean(activeReference),
    queryFn: async () => unwrap<AnyRecord>(await api.get(`/customer/decision-explanations/${encodeURIComponent(activeReference)}/impact`)),
  });
  const appeals = useQuery<AnyRecord[]>({
    queryKey: ["customer", "decision-center", "appeals", activeReference],
    enabled: Boolean(activeReference),
    queryFn: async () => unwrap<AnyRecord[]>(await api.get(`/customer/decision-explanations/${encodeURIComponent(activeReference)}/appeals`)),
  });

  const selected = detail.data ?? active;
  const securityStatus = String(selected?.securityStatus ?? selected?.status ?? "").toUpperCase();
  const hasAppeal = (appeals.data ?? []).length > 0;

  const confirmMutation = useMutation({
    mutationFn: async () => unwrap<AnyRecord>(await api.post(
      `/customer/decision-explanations/${encodeURIComponent(activeReference)}/confirm`,
      { confirmation: confirmationChoice, ...(confirmationNote.trim() ? { assertionNote: confirmationNote.trim() } : {}) },
    )),
    onSuccess: async (result) => {
      toast.success(confirmationChoice === "NOT_INITIATED"
        ? `Security report received${result?.incidentReference ? ` · ${result.incidentReference}` : ""}.`
        : "Your confirmation has been recorded.");
      setShowConfirmation(false);
      setConfirmationNote("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["customer", "decision-center"] }),
        queryClient.invalidateQueries({ queryKey: ["customer", "notifications"] }),
      ]);
      void detail.refetch(); void timeline.refetch();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const appealMutation = useMutation({
    mutationFn: async () => unwrap<AnyRecord>(await api.post(
      `/customer/decision-explanations/${encodeURIComponent(activeReference)}/appeals`,
      { reason: appealReason.trim(), ...(appealDescription.trim() ? { description: appealDescription.trim() } : {}) },
    )),
    onSuccess: async (result) => {
      toast.success(`Appeal submitted${result?.caseReference ? ` · ${result.caseReference}` : ""}.`);
      setShowAppeal(false); setAppealReason(""); setAppealDescription("");
      await queryClient.invalidateQueries({ queryKey: ["customer", "decision-center", "appeals", activeReference] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const total = summary.data?.totalDecisions ?? rows.length;
  const securityAlerts = (summary.data?.underReview ?? 0) + (summary.data?.blocked ?? 0) + (summary.data?.stepUpRequired ?? 0);
  const openDetails = (reference: string) => {
    setActiveReference(reference);
    setShowAppeal(false);
    setShowConfirmation(false);
  };

  return <section className="portal-content p6-content decision-center">
    <PageHeading
      title="Risk & Security Center"
      subtitle="Understand transaction security decisions, review their impact, and take action when needed."
      action={<span className="decision-secure-label"><ShieldCheck size={15}/> Private customer view</span>}
    />

    <div className="decision-intro">
      <div className="decision-intro-icon"><ShieldCheck size={22}/></div>
      <div><strong>Your account security, explained clearly</strong><p>Review the status of your transactions and the actions available to you. Sensitive internal risk information is kept private.</p></div>
    </div>

    {summary.isError && <div className="decision-inline-error"><CircleAlert size={16}/><span>Decision summary is temporarily unavailable.</span><button className="p6-inline-btn" onClick={() => void summary.refetch()}>Retry</button></div>}

    <div className="decision-metrics">
      <article className="portal-card decision-metric"><span className="decision-metric-icon"><Activity size={18}/></span><div><small>Total decisions</small><strong>{summary.isLoading ? "—" : total}</strong><span>Security decisions on your transactions</span></div></article>
      <article className="portal-card decision-metric"><span className="decision-metric-icon success"><Check size={18}/></span><div><small>Approved</small><strong>{summary.isLoading ? "—" : summary.data?.approved ?? "—"}</strong><span>No additional review required</span></div></article>
      <article className="portal-card decision-metric"><span className="decision-metric-icon warning"><Clock size={18}/></span><div><small>Under review</small><strong>{summary.isLoading ? "—" : summary.data?.underReview ?? "—"}</strong><span>Awaiting a security review</span></div></article>
      <article className="portal-card decision-metric"><span className="decision-metric-icon danger"><ShieldAlert size={18}/></span><div><small>Security alerts</small><strong>{summary.isLoading ? "—" : securityAlerts}</strong><span>Blocked or under-review decisions</span></div></article>
      <article className="portal-card decision-metric"><span className="decision-metric-icon info"><LockKeyhole size={18}/></span><div><small>Step-up required</small><strong>{summary.isLoading ? "—" : summary.data?.stepUpRequired ?? "—"}</strong><span>Additional verification may be needed</span></div></article>
    </div>

    {securityAlerts > 0 && <div className="decision-alert-banner"><ShieldAlert size={19}/><div><strong>Some transactions need your attention</strong><p>Open a decision to review its customer guidance. If you do not recognize a transaction, use the security confirmation action.</p></div></div>}

    <div className="decision-workspace">
      <article className="portal-card p6-panel decision-history">
        <div className="p6-panel-head"><div><h2>Transaction decision history</h2><p>Search and filter your recent security decisions.</p></div><span className="decision-count">{rows.length} shown</span></div>
        <div className="decision-filters">
          <label className="decision-search"><Search size={16}/><input aria-label="Search decision reference" placeholder="Search decision reference…" value={filters.search} onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}/></label>
          <label><span>Decision</span><select value={filters.decision} onChange={(e) => setFilters((f) => ({ ...f, decision: e.target.value }))}><option value="">All decisions</option>{["APPROVED","ON_HOLD","REJECTED","CANCELLED","NEEDS_VERIFICATION","PROCESSING"].map((v) => <option key={v} value={v}>{decisionLabel(v)}</option>)}</select></label>
          <label><span>Security status</span><select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}><option value="">All statuses</option>{["APPROVED","UNDER_REVIEW","STEP_UP_REQUIRED","BLOCKED","REJECTED","INFORMATIONAL"].map((v) => <option key={v} value={v}>{decisionLabel(v)}</option>)}</select></label>
          <label><span>Transaction</span><select value={filters.transactionType} onChange={(e) => setFilters((f) => ({ ...f, transactionType: e.target.value }))}><option value="">All types</option><option value="INTERNAL_TRANSFER">Internal transfer</option><option value="EXTERNAL_TRANSFER">External transfer</option></select></label>
        </div>

        {decisions.isLoading ? <State/> : decisions.isError ? <State kind="error" message={errorMessage(decisions.error)} retry={() => void decisions.refetch()}/> : rows.length === 0 ? <State kind="empty" message="No decision records match your filters."/> :
          <div className="decision-record-list">{rows.map((item) => {
            const selectedRow = activeReference === item.publicReference;
            const tx = item.transaction;
            return <button type="button" className={`decision-record ${selectedRow ? "selected" : ""}`} key={item.publicReference} onClick={() => openDetails(item.publicReference)}>
              <span className={`decision-record-icon ${String(item.securityStatus ?? item.status).toLowerCase()}`}><ShieldCheck size={17}/></span>
              <span className="decision-record-main"><strong>{item.customerTitle ?? "Transaction security update"}</strong><small>{item.publicReference} · {decisionLabel(tx?.type)} · {date(item.decisionAt ?? item.createdAt)}</small><span>{item.customerMessage ?? "Open this record to review the decision details."}</span></span>
              <span className="decision-record-side"><Status value={item.securityStatus ?? item.status ?? item.decision}/><ChevronRight size={17}/></span>
            </button>;
          })}</div>}
        <p className="decision-privacy-note"><LockKeyhole size={13}/> Only customer-safe explanations are displayed here. Internal risk scores and investigation evidence are not exposed.</p>
      </article>

      <aside className="portal-card p6-panel decision-detail">
        {!activeReference ? <div className="decision-detail-empty"><span><FileText size={25}/></span><strong>Select a decision</strong><p>Choose a transaction from the history to view its explanation, timeline, fund impact, and available actions.</p></div> :
          detail.isLoading ? <State/> : detail.isError ? <State kind="error" message={errorMessage(detail.error)} retry={() => void detail.refetch()}/> : !selected ? <State kind="empty" message="Decision details are unavailable."/> :
          <>
            <div className="decision-detail-head"><div><p className="eyebrow">DECISION DETAILS</p><h2>{selected.customerTitle ?? "Transaction security update"}</h2><small>{selected.publicReference}</small></div><button type="button" className="decision-close" aria-label="Clear selected decision" onClick={() => setActiveReference("")}>×</button></div>
            <Status value={selected.securityStatus ?? selected.status ?? selected.decision}/>
            <p className="decision-customer-message">{selected.customerMessage}</p>
            {selected.customerReasons?.length ? <div className="decision-detail-section"><h3>What this means</h3><ul className="decision-reason-list">{selected.customerReasons.map((reason, index) => <li key={`${reason}-${index}`}><CheckCircle2 size={15}/>{decisionLabel(reason)}</li>)}</ul></div> : null}
            {selected.requiredActions?.length ? <div className="decision-detail-section"><h3>What you can do</h3><ul className="decision-action-list">{selected.requiredActions.map((action, index) => <li key={`${action}-${index}`}>{action}</li>)}</ul></div> : null}

            <div className="decision-transaction-card">
              <div><small>Transaction reference</small><strong>{selected.transaction?.reference ?? "Not available"}</strong></div>
              <div><small>Amount</small><strong>{selected.transaction?.amount ? money(selected.transaction.amount, selected.transaction.currency ?? "BDT") : "Not available"}</strong></div>
              <div><small>Transaction status</small><strong>{decisionLabel(selected.transaction?.status)}</strong></div>
              <div><small>Transaction date</small><strong>{date(selected.transaction?.createdAt ?? selected.createdAt)}</strong></div>
            </div>

            <div className="decision-detail-section">
              <div className="decision-section-heading"><h3>Funds impact</h3><button type="button" className="p6-inline-btn" onClick={() => void impact.refetch()}>Refresh</button></div>
              {impact.isLoading ? <small className="muted">Checking ledger impact…</small> : impact.isError ? <small className="decision-muted">Funds impact is temporarily unavailable.</small> :
                <div className="decision-impact-grid">
                  {[
                    ["Funds debited", impact.data?.fundsDebited],
                    ["Funds credited", impact.data?.fundsCredited],
                    ["Funds reserved", impact.data?.fundsReserved],
                    ["Funds released", impact.data?.fundsReleased],
                    ["Funds reversed", impact.data?.fundsReversed],
                  ].map(([label, value]) => <div key={String(label)}><span>{String(label)}</span><strong className={value ? "yes" : "no"}>{value ? "Confirmed" : "No"}</strong></div>)}
                  <p>{impact.data?.transactionStatus ? `Current transaction state: ${decisionLabel(impact.data.transactionStatus)}.` : "Impact information is based on the current transaction ledger state."}</p>
                </div>}
            </div>

            <div className="decision-detail-section">
              <div className="decision-section-heading"><h3>Decision timeline</h3><button type="button" className="p6-inline-btn" onClick={() => void timeline.refetch()}>Refresh</button></div>
              {timeline.isLoading ? <small className="muted">Loading timeline…</small> : timeline.isError ? <small className="decision-muted">Timeline is temporarily unavailable.</small> : (timeline.data ?? []).length === 0 ? <small className="decision-muted">No timeline events are available yet.</small> :
                <div className="decision-timeline">{timeline.data?.map((event, index) => <div className="decision-timeline-event" key={`${event.eventType}-${index}`}><span className="decision-timeline-dot"><Check size={11}/></span><div><strong>{event.publicTitle ?? decisionLabel(event.eventType)}</strong><p>{event.publicMessage}</p><small>{date(event.occurredAt)}</small></div></div>)}</div>}
            </div>

            {isSecurityActionEligible(securityStatus) && <div className="decision-action-panel">
              <h3><ShieldCheck size={16}/> Security confirmation</h3>
              <p>Tell us whether you recognize this transaction. If you report that you did not initiate it, we will create a security incident and revoke your refresh sessions. Your current access token may remain active briefly until it expires.</p>
              <div className="decision-action-buttons">
                <button className="btn btn-secondary" type="button" onClick={() => { setConfirmationChoice("INITIATED"); setShowConfirmation(true); }}>I recognize this</button>
                <button className="btn btn-danger" type="button" onClick={() => { setConfirmationChoice("NOT_INITIATED"); setShowConfirmation(true); }}>I did not initiate this</button>
              </div>
            </div>}

            {showConfirmation && <div className="decision-form-panel">
              <h3>{confirmationChoice === "NOT_INITIATED" ? "Report an unrecognized transaction" : "Confirm this transaction"}</h3>
              <p>{confirmationChoice === "NOT_INITIATED" ? "This creates a security incident for investigation. Do not include passwords, PINs, or OTPs." : "Confirm only if you recognize this transaction."}</p>
              <label>Additional details (optional)<textarea maxLength={500} value={confirmationNote} onChange={(e) => setConfirmationNote(e.target.value)} placeholder="Add a short note for the security team…"/></label>
              <div className="decision-action-buttons"><button type="button" className="btn btn-secondary" onClick={() => setShowConfirmation(false)}>Cancel</button><button type="button" className={confirmationChoice === "NOT_INITIATED" ? "btn btn-danger" : "btn btn-primary"} disabled={confirmMutation.isPending} onClick={() => confirmMutation.mutate()}>{confirmMutation.isPending ? "Submitting…" : "Confirm securely"}</button></div>
            </div>}

            {isAppealEligible(securityStatus) && <div className="decision-detail-section decision-appeal-section">
              <div className="decision-section-heading"><h3><MessageSquare size={16}/> Appeal management</h3>{hasAppeal && <Status value={(appeals.data?.[0]?.status as string) ?? "SUBMITTED"}/>}</div>
              {appeals.isLoading ? <small className="muted">Checking appeal history…</small> : appeals.isError ? <small className="decision-muted">Appeal history is temporarily unavailable.</small> : hasAppeal ?
                <div className="decision-appeal-card"><strong>{String(appeals.data?.[0]?.caseReference ?? "Appeal submitted")}</strong><p>{String(appeals.data?.[0]?.reason ?? "")}</p><small>Submitted {date(appeals.data?.[0]?.createdAt)}</small>{appeals.data?.[0]?.reviewerComment && <p>{String(appeals.data[0].reviewerComment)}</p>}</div> :
                !showAppeal ? <><p>If you believe this decision needs another review, you can submit one appeal for this decision.</p><button type="button" className="btn btn-secondary" onClick={() => setShowAppeal(true)}>Submit an appeal</button></> :
                <div className="decision-form-panel"><label>Reason<input maxLength={120} minLength={3} value={appealReason} onChange={(e) => setAppealReason(e.target.value)} placeholder="Briefly explain why you are appealing"/></label><label>Details (optional)<textarea maxLength={2000} value={appealDescription} onChange={(e) => setAppealDescription(e.target.value)} placeholder="Provide relevant information for the review team…"/></label><div className="decision-action-buttons"><button className="btn btn-secondary" type="button" onClick={() => setShowAppeal(false)}>Cancel</button><button className="btn btn-primary" type="button" disabled={appealMutation.isPending || appealReason.trim().length < 3} onClick={() => appealMutation.mutate()}>{appealMutation.isPending ? "Submitting…" : "Submit appeal"}</button></div></div>}
            </div>}
            {appeals.data?.length && !isAppealEligible(securityStatus) ? <div className="decision-detail-section"><h3>Appeal history</h3>{appeals.data.map((appeal, index) => <div className="decision-appeal-card" key={`${appeal.caseReference}-${index}`}><strong>{String(appeal.caseReference ?? "Appeal")}</strong><Status value={String(appeal.status ?? "SUBMITTED")}/><p>{String(appeal.reason ?? "")}</p><small>{date(appeal.createdAt)}</small></div>)}</div> : null}
          </>}
      </aside>
    </div>
  </section>;
}

export function FxRequestDetailsPage() {
 const {requestId=""}=useParams();
 const q=useQuery<CustomerFxRequest>({queryKey:["fx-request",requestId],queryFn:async()=>unwrap<{fxRequest:CustomerFxRequest}>(await api.get(`/fx-requests/${encodeURIComponent(requestId)}`)).fxRequest});
 if(q.isLoading)return <section className="portal-content"><State/></section>;
 if(q.isError)return <section className="portal-content"><State kind={(q.error as any)?.response?.status===403?"denied":"error"} message={errorMessage(q.error)} retry={()=>void q.refetch()}/></section>;
 const d=q.data as AnyRecord;
 return <section className="portal-content p6-content"><PageHeading title="FX request details" subtitle="Read-only foreign exchange request details."/><article className="portal-card p6-panel"><div className="p6-detail-grid">{Object.entries(d??{}).filter(([,v])=>v===null||["string","number","boolean"].includes(typeof v)).map(([k,v])=><div key={k}><small>{k.replace(/[A-Z]/g,m=>` ${m}`).replace(/^./,m=>m.toUpperCase())}</small><strong>{v===null?"—":String(v)}</strong></div>)}</div>{d?.id&&<p className="muted">Request ID: {d.id}</p>}</article></section>;
}
