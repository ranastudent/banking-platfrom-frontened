import { useMemo, useState } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import {
  Activity, ArrowDownLeft, ArrowUpRight, ArrowLeftRight, Bell, Building2, ChevronDown, CircleHelp, ClipboardList,
   FileClock, FileText, Gauge, Globe2, Landmark, LogOut,
  Menu, Moon, Search, Settings, Shield, ShieldAlert, Sun, Users, Wallet, X, UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../../app/providers/AuthProvider";
import { useTheme } from "../../app/providers/ThemeProvider";
import { LanguageToggle } from "../shared/LanguageToggle";
import { FraudModelStatus } from "../../features/monitoring/FraudModelStatus";


type PortalRole = "CUSTOMER" | "ADMIN" | "SUPPORT" | "AUDITOR" | "RISK_ANALYST";
const roleLabels: Record<PortalRole,string> = { CUSTOMER:"Customer", ADMIN:"Admin", SUPPORT:"Support", AUDITOR:"Auditor", RISK_ANALYST:"Risk Analyst" };
const basePath = (role: PortalRole) => role === "RISK_ANALYST" ? "/analyst" : `/${role.toLowerCase()}`;
const navByRole = {
  CUSTOMER: [
    ["Dashboard","/customer/dashboard",Gauge],["My Accounts","/customer/accounts",Wallet],
    ["Transactions","/customer/transactions",ArrowLeftRight],["Deposit","/customer/deposit",ArrowDownLeft],["Withdrawal","/customer/withdrawal",ArrowUpRight],["Transfer Money","/customer/transfer",ArrowLeftRight],["Currency Exchange","/customer/exchange",Globe2],
    ["Beneficiaries","/customer/beneficiaries",Users],["Notifications","/customer/notifications",Bell],
    ["Decision Explanations","/customer/decision-explanations",FileText],["Profile & Settings","/customer/profile",Settings],
  ],
  ADMIN: [
    ["Admin Dashboard","/admin/dashboard",Gauge],["Users & Status","/admin/users",Users],["Staff Management","/admin/staff",UserRound],["Change Approvals","/admin/change-requests",ClipboardList],
    ["Accounts","/admin/accounts",Wallet],["Transactions","/admin/transactions",ArrowLeftRight],["Deposits","/admin/deposits",ArrowDownLeft],["Withdrawals","/admin/withdrawals",ArrowUpRight],["Transfer Approvals","/admin/transfer-approvals",ClipboardList],
    ["Currencies","/admin/currencies",Globe2],["Exchange Rates","/admin/exchange-rates",Activity],
    ["Currency Reserves","/admin/reserves",Building2],["FX Approvals","/admin/fx-approvals",ClipboardList],
    ["Risk Reviews","/admin/risk-reviews",ShieldAlert],["Fraud Dashboard","/admin/fraud",Shield],["Fraud Alerts","/admin/fraud/alerts",ShieldAlert],
    ["Fraud Cases","/admin/fraud/cases",ClipboardList],["Account Freezes","/admin/account-freezes",Shield],["Fraud Models","/admin/fraud/models",Shield],
    ["Monitoring Events","/admin/monitoring",Activity],["Appeals","/admin/appeals",CircleHelp],["Security Incidents","/admin/incidents",ShieldAlert],["Audit Logs","/admin/audit-logs",FileClock],
  ],
  SUPPORT: [
    ["Support Dashboard","/support/dashboard",Gauge],["Customer Search","/support/customers",Users],
    ["Customer Accounts","/support/accounts",Wallet],["Customer Transactions","/support/transactions",ArrowLeftRight],
    ["Beneficiary Assistance","/support/beneficiaries",Users],
    ["Support Operations","/support/operations",Settings],["Support Audit Logs","/support/audit-logs",FileClock],
  ],
  AUDITOR: [
    ["Auditor Dashboard","/auditor/dashboard",Gauge],["Audit Logs","/auditor/audit-logs",FileClock],
    ["Users","/auditor/users",Users],["Deposits","/auditor/deposits",ArrowDownLeft],["Withdrawals","/auditor/withdrawals",ArrowUpRight],
    ["Risk Reviews","/auditor/risk-reviews",ShieldAlert],["Fraud Overview","/auditor/fraud",Shield],["Fraud Alerts","/auditor/fraud/alerts",ShieldAlert],
    ["Fraud Cases","/auditor/fraud/cases",ClipboardList],["Appeals","/auditor/appeals",CircleHelp],["Security Incidents","/auditor/incidents",ShieldAlert],
    ["Change Approvals","/auditor/change-requests",ClipboardList],
    ["Transaction Review","/auditor/transactions",ArrowLeftRight],["Account Activity","/auditor/account-activity",Activity],
    ["Approval Records","/auditor/approvals",ClipboardList],["FX Request Review","/auditor/fx-requests",Globe2],
    ["Currency & Reserve Review","/auditor/currencies",Building2],["Monitoring Events","/auditor/monitoring",Activity],["Account Freezes","/auditor/account-freezes",Shield],
  ],
  RISK_ANALYST: [
    ["Analyst Dashboard","/analyst/dashboard",Gauge],["Risk Reviews","/analyst/risk-reviews",ShieldAlert],
    ["Fraud Overview","/analyst/fraud",Shield],["Fraud Alerts","/analyst/fraud/alerts",ShieldAlert],
    ["Fraud Cases","/analyst/fraud/cases",ClipboardList],["Monitoring Events","/analyst/monitoring",Activity],
    ["Account Freezes","/analyst/account-freezes",Shield],["Appeals","/analyst/appeals",CircleHelp],["Security Incidents","/analyst/incidents",ShieldAlert],["Profile & Settings","/analyst/profile",Settings],
  ],
} satisfies Record<PortalRole, [string,string,typeof Gauge][]>;

export function PortalLayout({ role }: { role: PortalRole }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen,setMobileOpen] = useState(false);
  const [profileOpen,setProfileOpen] = useState(false);
  const [loggingOut,setLoggingOut] = useState(false);
  // Only a super admin manages staff; the page would just say so to anyone else.
  const items = useMemo(() => navByRole[role].filter(([, path]) => path !== "/admin/staff" || user?.isSuperAdmin === true), [role, user?.isSuperAdmin]);
  const displayName = String(user?.name ?? user?.fullName ?? user?.email ?? "Account User");
  async function handleLogout() {
    setLoggingOut(true);
    try { await logout(); toast.success("You have been signed out."); }
    catch { toast.error("Signed out locally. The server could not confirm token revocation."); }
    finally { setLoggingOut(false); navigate("/login",{replace:true}); }
  }
  return <div className={`portal-shell portal-${role.toLowerCase()}`}>
    {mobileOpen && <button className="sidebar-scrim" aria-label="Close navigation menu" onClick={()=>setMobileOpen(false)} />}
    <aside className={`portal-sidebar ${mobileOpen?"is-open":""}`} aria-label={`${roleLabels[role]} navigation`}>
      <div className="portal-brand"><span className="portal-brand-mark"><Landmark size={21}/></span><span><strong>Banking Demo Project</strong><small>Portfolio project • Not a real bank</small></span><button className="icon-button mobile-close" onClick={()=>setMobileOpen(false)} aria-label="Close menu"><X size={19}/></button></div>
      <div className="sidebar-role-label">{roleLabels[role]} Portal</div>
      <nav className="portal-nav">
        {items.map(([label,path,Icon])=> <NavLink key={path} to={path} end={path.endsWith("dashboard") || path.endsWith("/fraud")} onClick={()=>setMobileOpen(false)} className={({isActive})=>`portal-nav-link${isActive?" active":""}`}><Icon size={17}/><span>{label}</span></NavLink>)}
      </nav>
      <div className="portal-sidebar-bottom">
        <button className="portal-logout" onClick={()=>void handleLogout()} disabled={loggingOut}><LogOut size={17}/>{loggingOut?"Signing out…":"Log Out"}</button>
      </div>
    </aside>
    <main className="portal-main">
      <header className="portal-header">
        <div className="portal-header-title"><button className="icon-button mobile-menu" onClick={()=>setMobileOpen(true)} aria-label="Open navigation menu"><Menu/></button><div><span className="header-kicker">{roleLabels[role]} workspace</span><strong>{location.pathname.split("/").filter(part=>part && !/^[0-9a-f-]{20,}$/i.test(part)).at(-1)?.replaceAll("-"," ")?.replace(/^./, c=>c.toUpperCase()) ?? roleLabels[role]}</strong></div></div>
        <div className="portal-header-actions">
          <label className="portal-search"><Search size={16}/><input aria-label="Search this workspace" placeholder="Search accounts, transactions, or help…"/><kbd>Ctrl + K</kbd></label>
          <button className="icon-button" aria-label="Notifications" onClick={()=>navigate(role==="CUSTOMER"?"/customer/notifications":`${basePath(role)}/dashboard`)}><Bell size={18}/><i className="notification-dot"/></button>
          <LanguageToggle className="icon-button language-switch-portal"/><button className="icon-button" onClick={toggleTheme} aria-label={`Switch to ${theme==="light"?"dark":"light"} theme`}>{theme==="light"?<Moon size={18}/>:<Sun size={18}/>}</button>
          <div className="profile-wrap">
            <button className="profile-trigger" aria-expanded={profileOpen} onClick={()=>setProfileOpen(v=>!v)}><span className="avatar">{displayName.split(/\s+/).map(x=>x[0]).slice(0,2).join("").toUpperCase()}</span><span className="profile-copy"><strong>{displayName}</strong><small>{roleLabels[role]}</small></span><ChevronDown size={16}/></button>
            {profileOpen && <div className="profile-menu"><button onClick={()=>{setProfileOpen(false);navigate(`${basePath(role)}/profile`);}}><UserRound size={15}/> Profile</button><button onClick={()=>void handleLogout()}><LogOut size={15}/> Log out</button></div>}
          </div>
        </div>
      </header>
      <FraudModelStatus/>
      <Outlet/>
    </main>
  </div>;
}

export function PortalDashboard({ role }: { role: PortalRole }) {
 const copy = {
 CUSTOMER:{title:"Dashboard",subtitle:"Your money, accounts and everyday banking at a glance.",metrics:[["Total Balance","৳ 125,430.75"],["Active Accounts","3"],["This Month In","৳ 86,500.00"],["This Month Out","৳ 42,320.00"]],links:[["Transfer Money","/customer/transfer"],["My Accounts","/customer/accounts"],["Transactions","/customer/transactions"]]},
 ADMIN:{title:"Admin Dashboard",subtitle:"Overview of users, accounts, transactions, FX requests, risks and system health.",metrics:[["Total Users","—"],["Total Accounts","—"],["Total Transactions","—"],["Fraud Alerts","—"]],links:[["Users & Status","/admin/users"],["Transactions","/admin/transactions"],["Audit Logs","/admin/audit-logs"]]},
 SUPPORT:{title:"Support Dashboard",subtitle:"Customer assistance, case operations and support activities overview.",metrics:[["Total Tickets","—"],["Resolved","—"],["In Progress","—"],["Escalated","—"]],links:[["Customer Lookup","/support/customers"],["Support Tickets","/support/tickets"],["Support Operations","/support/operations"]]},
 RISK_ANALYST:{title:"Analyst Dashboard",subtitle:"Work waiting for investigation.",metrics:[],links:[]},
 AUDITOR:{title:"Auditor Dashboard",subtitle:"Read-only overview of critical system, user and approval activities.",metrics:[["Total Logs","—"],["Success","—"],["Warning","—"],["Failed / Blocked","—"]],links:[["Audit Logs","/auditor/audit-logs"],["Transaction Review","/auditor/transactions"],["Approval Records","/auditor/approvals"]]},
 }[role];
 return <section className="portal-content"><div className="portal-page-heading"><div><p className="eyebrow">{roleLabels[role]} OVERVIEW</p><h1>{copy.title}</h1><p className="muted">{copy.subtitle}</p></div><span className="demo-tag">Demo dashboard · API data integration pending</span></div>
 <div className="portal-metrics">{copy.metrics.map(([label,value],i)=><article className="portal-card metric-card" key={label}><div className="metric-icon">{[<Wallet/>,<Users/>,<ArrowLeftRight/>,<ShieldAlert/>][i]}</div><span>{label}</span><strong>{value}</strong></article>)}</div>
 <div className="portal-dashboard-grid"><article className="portal-card overview-card"><div className="portal-card-heading"><div><h2>{role==="CUSTOMER"?"Balance Overview":role==="SUPPORT"?"Ticket Activity":role==="AUDITOR"?"Audit Activity":"Platform Activity"}</h2><p>Workspace overview</p></div><Activity size={19}/></div><div className="empty-chart"><div className="chart-placeholder"><Activity size={28}/><span>Live analytics will appear here when dashboard APIs are connected.</span></div></div></article>
 <article className="portal-card quick-card"><div className="portal-card-heading"><div><h2>Quick Access</h2><p>Frequently used workspace pages</p></div><CircleHelp size={19}/></div><div className="quick-link-list">{copy.links.map(([label,path])=><a key={path} href={path} className="quick-link"><span>{label}</span><span aria-hidden="true">→</span></a>)}</div></article></div>
 <p className="demo-disclaimer">Portfolio demonstration interface. Figures shown as placeholders are not live banking balances.</p></section>;
}

export function PlaceholderPage({ title, description }: { title:string; description?:string }) {
 return <section className="portal-content"><div className="portal-page-heading"><div><p className="eyebrow">WORKSPACE</p><h1>{title}</h1><p className="muted">{description ?? "This page is scaffolded for the next implementation phase."}</p></div></div><article className="portal-card placeholder-panel"><Activity size={28}/><h2>{title}</h2><p>Navigation and role protection are active. Detailed page functionality will be implemented in its designated phase.</p></article></section>;
}
