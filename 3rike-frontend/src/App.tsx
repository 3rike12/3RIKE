import "./App.css";
import { Routes, Route, BrowserRouter } from "react-router-dom";
import Layout from "@/components/ui/layout";
import { AuthProvider } from "@/lib/auth-context";
import ProtectedRoute from "@/components/ui/protected-route";
import { CreateAccountForm, ForgotPasswordEmailForm, ForgotPasswordPhoneForm, Landing, LoginForm, NoMatch, Onboarding, DriverDashboard, VerifyAccountForm, VerificationSuccess, VerificationFailed, VerificationFailedForm, LoanDashboard, LoanRequestSuccess, LoanNotification, SavingsOnboarding, SavingsDashboard, Loan, Savings, Verification, SavingsTargetDashboard, SavingsTargetForm, SavingsSummary, SavingsNotification, SavingsTargetSuccess, AiDashboard, DriverNotification, Withdraw, SetPinWithdraw, WithdrawBankDetails, WithdrawSendMoney, Settings, SettingsHome, SettingsProfile, PaymentSettings, ChangePaymentPin, WithdrawCryptoAsset, Investment, InvestmentHome, VerifyEmailSent, VerifyEmail } from "./pages";
import SelectCryptoAsset from "./pages/driver/withdraw/crypto/select-crypto";


function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div style={{ fontFamily: "Geist" }}>
          <Routes>

            {/* auth */}
            <Route path="/create-account-rider" element={<CreateAccountForm />} />
            <Route path="/login" element={<LoginForm />} />
            <Route path="/forgot-password-phone" element={<ForgotPasswordPhoneForm />} />
            <Route path="/forgot-password-email" element={<ForgotPasswordEmailForm />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/verify-email-sent" element={<VerifyEmailSent />} />
            <Route path="/verify-email" element={<VerifyEmail />} />

            {/* Shared layout (Navbar + Footer are inside Layout) */}
            <Route element={<Layout />}>
              <Route path="/" element={<Landing />} />
            </Route>

            {/* Driver — Protected */}
            <Route path="/driver">
              <Route index element={<ProtectedRoute><DriverDashboard /></ProtectedRoute>} />
              <Route path="3rikeAi" element={<ProtectedRoute><AiDashboard /></ProtectedRoute>} />
              <Route path="notification" element={<ProtectedRoute><DriverNotification /></ProtectedRoute>} />
              {/* Verification routes */}
              <Route path="verification" element={<ProtectedRoute><Verification /></ProtectedRoute>}>
                <Route index element={<VerifyAccountForm />} />
                <Route path="success" element={<VerificationSuccess />} />
                <Route path="failed" element={<VerificationFailed />} />
                <Route path="retry" element={<VerificationFailedForm />} />
              </Route>

              {/* Loan routes */}
              <Route path="loan" element={<ProtectedRoute><Loan /></ProtectedRoute>}>
                <Route index element={<LoanDashboard />} />
                <Route path="submitted" element={<LoanRequestSuccess />} />
                <Route path="notification" element={<LoanNotification />} />
              </Route>

              {/* Withdraw routes */}
              <Route path="withdraw" element={<ProtectedRoute><Withdraw /></ProtectedRoute>}>
                <Route index element={<SetPinWithdraw />} />
                <Route path="bank-details" element={<WithdrawBankDetails />} />
                <Route path="send-money" element={<WithdrawSendMoney />} />
                <Route path="crypto" element={<SelectCryptoAsset />} />
                <Route path="crypto-withdraw" element={<WithdrawCryptoAsset />} />
              </Route>

              {/* Savings route */}
              <Route path="savings" element={<ProtectedRoute><Savings /></ProtectedRoute>}>
                <Route index element={<SavingsOnboarding />} />
                <Route path="dashboard" element={<SavingsDashboard />} />
                <Route path="target" element={<SavingsTargetDashboard />} />
                <Route path="create-target" element={<SavingsTargetForm />} />
                <Route path="summary" element={<SavingsSummary />} />
                <Route path="notification" element={<SavingsNotification />} />
                <Route path="success" element={<SavingsTargetSuccess />} />
              </Route>

              {/* Investment route */}
              <Route path="investment" element={<ProtectedRoute><Investment /></ProtectedRoute>}>
                <Route index element={<InvestmentHome />} />
              </Route>

              {/* Settings route */}
              <Route path="settings" element={<ProtectedRoute><Settings /></ProtectedRoute>}>
                <Route index element={<SettingsHome />} />
                <Route path="profile" element={<SettingsProfile />} />
                <Route path="payment" element={<PaymentSettings />} />
                <Route path="change-pin" element={<ChangePaymentPin />} />
              </Route>

              <Route path="*" element={<NoMatch />} />
            </Route>

            <Route path="*" element={<NoMatch />} />

          </Routes>
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
