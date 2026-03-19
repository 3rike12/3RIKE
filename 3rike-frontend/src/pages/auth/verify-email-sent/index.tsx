import { Button } from "@/components/ui/button";
import { useNavigate, useLocation } from "react-router-dom";
import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function VerifyEmailSent() {
  const navigate = useNavigate();
  const location = useLocation();
  const email = (location.state as { email?: string })?.email;

  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);

  const handleResend = async () => {
    if (!email) return;
    setResending(true);
    try {
      await supabase.auth.signInWithOtp({ email });
      setResent(true);
    } catch {
      // silently fail
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-white">
      <div className="max-w-md w-full p-6 text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-[#E8F8EE] flex items-center justify-center mx-auto">
          <svg className="w-8 h-8 text-[#01C259]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </div>

        <h1 className="text-2xl font-extrabold text-black">Check your email</h1>
        <p className="text-gray-400 text-sm">
          We've sent a verification link to{" "}
          {email ? (
            <span className="font-semibold text-gray-600">{email}</span>
          ) : (
            "your email address"
          )}
          . Please check your inbox and click the link to verify your account.
        </p>

        <Button
          onClick={() => navigate("/login")}
          className="w-full py-6 bg-[#01C259] hover:bg-[#019f4a] rounded-md"
        >
          Go to Login
        </Button>

        {email && (
          <button
            type="button"
            onClick={handleResend}
            disabled={resending || resent}
            className="text-sm text-[#01C259] font-semibold hover:underline disabled:opacity-50"
          >
            {resent ? "Email resent!" : resending ? "Resending..." : "Resend verification email"}
          </button>
        )}
      </div>
    </div>
  );
}
