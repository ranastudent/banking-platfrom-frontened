import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "./app/providers/ThemeProvider";
import { AuthProvider, useAuth } from "./app/providers/AuthProvider";
import { Toaster } from "sonner";
import { ServerGate } from "./features/server/ServerGate";
import { DemoBar } from "./features/demo/DemoBar";
import { InstallPrompt } from "./features/pwa/InstallPrompt";
import { PublicLayout } from "./features/public/components/PublicLayout";
import { AboutPage } from "./features/public/pages/AboutPage";
import { LoginPage } from "./features/public/pages/LoginPage";
import { RegisterPage } from "./features/public/pages/RegisterPage";
import { VerifyEmailPage } from "./features/public/pages/VerifyEmailPage";
import { ForgotPasswordPage } from "./features/public/pages/ForgotPasswordPage";
import { ResetPasswordPage } from "./features/public/pages/ResetPasswordPage";
import { RequireAuth, RequireRole, roleHome } from "./app/router/RoleRoutes";
import { PlaceholderPage, PortalLayout } from "./components/layout/PortalLayout";
import { CustomerDashboardPage, TransactionsPage, TransactionDetailsPage, WithdrawalPage, TransferPage, BeneficiariesPage, NotificationsPage, ProfilePage, DecisionExplanationsPage, FxRequestDetailsPage } from "./features/customer/pages/CustomerPages";
import { AccountListPage } from "./features/customer/accounts/pages/AccountListPage";
import { AccountDetailsPage } from "./features/customer/accounts/pages/AccountDetailsPage";
import { CustomerDepositPage } from "./features/customer/deposits/CustomerDepositPage";
import { AdminDepositsPage } from "./features/admin/pages/AdminDepositsPage";
import { AdminWithdrawalsPage } from "./features/admin/pages/AdminWithdrawalsPage";
import { AdminReservesPage } from "./features/admin/pages/AdminReservesPage";
import { AdminFxApprovalsPage } from "./features/admin/pages/AdminFxApprovalsPage";
import { RiskReviewsPage } from "./features/risk/RiskReviewsPage";
import { FraudAlertsPage } from "./features/risk/FraudAlertsPage";
import { FraudCasesPage } from "./features/risk/FraudCasesPage";
import { AccountFreezesPage } from "./features/risk/AccountFreezesPage";
import { MonitoringEventsPage } from "./features/monitoring/MonitoringEventsPage";
import { AnalystDashboardPage } from "./features/analyst/AnalystDashboardPage";
import { CurrencyExchangePage } from "./features/customer/fx/CurrencyExchangePage";
import { AdminExchangeRatesPage } from "./features/admin/pages/AdminExchangeRatesPage";
import { AdminTransferApprovalsPage } from "./features/admin/pages/AdminTransferApprovalsPage";
import {
  SupportDashboardPage, SupportCustomerSearchPage, SupportCustomerAccountsPage,
  SupportCustomerTransactionsPage, SupportBeneficiaryAssistancePage, SupportOperationsPage,
  SupportAuditLogsPage,
} from "./features/support/pages/SupportPages";
import {
  AdminDashboardPage, AdminUsersPage, AdminUserDetailsPage, AdminAccountsPage, AdminAccountDetailsPage,
  AdminTransactionsPage, AdminTransactionDetailsPage, AdminCurrenciesPage,
  FraudModelsPage,
} from "./features/admin/pages/AdminPages";
import { FraudDashboardPage } from "./features/risk/FraudDashboardPage";
import { StaffPage } from "./features/oversight/StaffPage";
import { ChangeRequestsPage } from "./features/oversight/ChangeRequestsPage";
import { AppealsPage } from "./features/oversight/AppealsPage";
import { IncidentsPage } from "./features/oversight/IncidentsPage";
import { AuditLogPage } from "./features/oversight/AuditLogPage";
import {
  AuditorDashboardPage,
  AuditorTransactionsPage,
  AuditorAccountActivityPage,
  AuditorApprovalsPage,
  AuditorFxRequestsPage,
  AuditorCurrencyReservePage,
} from "./features/auditor/pages/AuditorPages";

function EntryRedirect() {
  const { user, isAuthenticated, isInitializing } = useAuth();
  if (isInitializing) return <div className="route-state" role="status">Restoring your secure session…</div>;
  return <Navigate to={isAuthenticated && user ? roleHome(user.role) : "/login"} replace />;
}
function ForbiddenPage() {
  return <main className="system-page"><div className="system-card"><span className="system-code">403</span><h1>Access restricted</h1><p>Your account does not have permission to view this page.</p><a className="btn btn-primary" href="/">Return to home</a></div></main>;
}
function MissingPage() {
  return <main className="system-page"><div className="system-card"><span className="system-code">404</span><h1>Page not found</h1><p>The page you requested does not exist.</p><a className="btn btn-primary" href="/">Return to home</a></div></main>;
}
const page = (title:string) => <PlaceholderPage title={title}/>;

function App() {
  return (
    <ThemeProvider>
      <ServerGate>
      <AuthProvider>
        <DemoBar />
        <InstallPrompt />
        <BrowserRouter>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<AboutPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/verify-email" element={<VerifyEmailPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
            </Route>
            <Route element={<RequireAuth/>}>
              <Route path="/customer" element={<RequireRole allowed={["CUSTOMER"]}/>}>
                <Route element={<PortalLayout role="CUSTOMER"/>}>
                  <Route index element={<Navigate to="dashboard" replace/>}/>
                  <Route path="dashboard" element={<CustomerDashboardPage/>}/>
                  <Route path="accounts" element={<AccountListPage/>}/><Route path="accounts/:accountId" element={<AccountDetailsPage/>}/>
                  <Route path="transactions" element={<TransactionsPage/>}/><Route path="transactions/:transactionId" element={<TransactionDetailsPage/>}/>
                  <Route path="transfer" element={<TransferPage/>}/><Route path="deposit" element={<CustomerDepositPage/>}/><Route path="deposits/:depositId" element={<CustomerDepositPage/>}/><Route path="withdrawal" element={<WithdrawalPage/>}/><Route path="exchange" element={<CurrencyExchangePage/>}/>
                  <Route path="beneficiaries" element={<BeneficiariesPage/>}/>
                  <Route path="notifications" element={<NotificationsPage/>}/>
                  <Route path="profile" element={<ProfilePage/>}/><Route path="decision-explanations" element={<DecisionExplanationsPage/>}/><Route path="fx-requests/:requestId" element={<FxRequestDetailsPage/>}/>
                </Route>
              </Route>
              <Route path="/admin" element={<RequireRole allowed={["ADMIN"]}/>}>
                <Route element={<PortalLayout role="ADMIN"/>}>
                  <Route path="profile" element={<ProfilePage/>}/>
                  <Route index element={<Navigate to="dashboard" replace/>}/>
                  <Route path="dashboard" element={<AdminDashboardPage/>}/>
                  <Route path="users" element={<AdminUsersPage/>}/><Route path="users/:userId" element={<AdminUserDetailsPage/>}/>
                  <Route path="accounts" element={<AdminAccountsPage/>}/><Route path="accounts/:accountId" element={<AdminAccountDetailsPage/>}/>
                  <Route path="transactions" element={<AdminTransactionsPage/>}/><Route path="transactions/:transactionId" element={<AdminTransactionDetailsPage/>}/>
                  <Route path="deposits" element={<AdminDepositsPage/>}/><Route path="deposits/:depositId" element={<AdminDepositsPage/>}/>
                  <Route path="withdrawals" element={<AdminWithdrawalsPage/>}/>
                  <Route path="transfer-approvals" element={<AdminTransferApprovalsPage/>}/>
                  <Route path="currencies" element={<AdminCurrenciesPage/>}/>
                  <Route path="exchange-rates" element={<AdminExchangeRatesPage/>}/>
                  <Route path="reserves" element={<AdminReservesPage/>}/>
                  <Route path="fx-approvals" element={<AdminFxApprovalsPage/>}/>
                  <Route path="risk-reviews" element={<RiskReviewsPage/>}/>
                  <Route path="fraud" element={<FraudDashboardPage/>}/><Route path="fraud/alerts" element={<FraudAlertsPage/>}/><Route path="fraud/cases" element={<FraudCasesPage/>}/><Route path="fraud/models" element={<FraudModelsPage/>}/>
                  <Route path="monitoring" element={<MonitoringEventsPage/>}/><Route path="account-freezes" element={<AccountFreezesPage/>}/>
                  <Route path="audit-logs" element={<AuditLogPage/>}/>
                  <Route path="staff" element={<StaffPage/>}/><Route path="change-requests" element={<ChangeRequestsPage/>}/>
                  <Route path="appeals" element={<AppealsPage/>}/><Route path="incidents" element={<IncidentsPage/>}/>
                </Route>
              </Route>
              <Route path="/support" element={<RequireRole allowed={["SUPPORT"]}/>}>
                <Route element={<PortalLayout role="SUPPORT"/>}>
                  <Route path="profile" element={<ProfilePage/>}/>
                  <Route index element={<Navigate to="dashboard" replace/>}/>
                  <Route path="dashboard" element={<SupportDashboardPage/>}/>
                  <Route path="customers" element={<SupportCustomerSearchPage/>}/>
                  <Route path="accounts" element={<SupportCustomerAccountsPage/>}/>
                  <Route path="transactions" element={<SupportCustomerTransactionsPage/>}/>
                  <Route path="beneficiaries" element={<SupportBeneficiaryAssistancePage/>}/>
                  <Route path="tickets" element={page("Support Tickets")}/>
                  <Route path="operations" element={<SupportOperationsPage/>}/>
                  <Route path="audit-logs" element={<SupportAuditLogsPage/>}/>
                </Route>
              </Route>
              <Route path="/analyst" element={<RequireRole allowed={["RISK_ANALYST"]}/>}>
                <Route element={<PortalLayout role="RISK_ANALYST"/>}>
                  <Route index element={<Navigate to="dashboard" replace/>}/>
                  <Route path="profile" element={<ProfilePage/>}/>
                  <Route path="dashboard" element={<AnalystDashboardPage/>}/>
                  <Route path="risk-reviews" element={<RiskReviewsPage/>}/>
                  <Route path="fraud" element={<FraudDashboardPage/>}/><Route path="fraud/alerts" element={<FraudAlertsPage/>}/><Route path="fraud/cases" element={<FraudCasesPage/>}/>
                  <Route path="monitoring" element={<MonitoringEventsPage/>}/><Route path="account-freezes" element={<AccountFreezesPage/>}/>
                  <Route path="appeals" element={<AppealsPage/>}/><Route path="incidents" element={<IncidentsPage/>}/>
                </Route>
              </Route>
              <Route path="/auditor" element={<RequireRole allowed={["AUDITOR"]}/>}>
                <Route element={<PortalLayout role="AUDITOR"/>}>
                  <Route path="profile" element={<ProfilePage/>}/>
                  <Route index element={<Navigate to="dashboard" replace/>}/>
                  <Route path="dashboard" element={<AuditorDashboardPage/>}/>
                  <Route path="audit-logs" element={<AuditLogPage/>}/>
                  <Route path="users" element={<AdminUsersPage/>}/><Route path="users/:userId" element={<AdminUserDetailsPage/>}/>
                  <Route path="deposits" element={<AdminDepositsPage/>}/><Route path="deposits/:depositId" element={<AdminDepositsPage/>}/>
                  <Route path="withdrawals" element={<AdminWithdrawalsPage/>}/>
                  <Route path="risk-reviews" element={<RiskReviewsPage/>}/>
                  <Route path="fraud" element={<FraudDashboardPage/>}/><Route path="fraud/alerts" element={<FraudAlertsPage/>}/><Route path="fraud/cases" element={<FraudCasesPage/>}/>
                  <Route path="appeals" element={<AppealsPage/>}/><Route path="incidents" element={<IncidentsPage/>}/>
                  <Route path="change-requests" element={<ChangeRequestsPage/>}/>
                  <Route path="transactions" element={<AuditorTransactionsPage/>}/>
                  <Route path="account-activity" element={<AuditorAccountActivityPage/>}/>
                  <Route path="approvals" element={<AuditorApprovalsPage/>}/>
                  <Route path="fx-requests" element={<AuditorFxRequestsPage/>}/>
                  <Route path="currencies" element={<AuditorCurrencyReservePage/>}/>
                  <Route path="monitoring" element={<MonitoringEventsPage/>}/><Route path="account-freezes" element={<AccountFreezesPage/>}/>
                  <Route path="reserves" element={<AuditorCurrencyReservePage/>}/>
                </Route>
              </Route>
            </Route>
            <Route path="/403" element={<ForbiddenPage/>}/>
            <Route path="/entry" element={<EntryRedirect/>}/>
            <Route path="*" element={<MissingPage/>}/>
          </Routes>
          <Toaster richColors position="top-right" />
        </BrowserRouter>
      </AuthProvider>
      </ServerGate>
    </ThemeProvider>
  );
}
export default App;
