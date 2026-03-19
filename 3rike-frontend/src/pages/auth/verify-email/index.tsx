import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { api } from "@/lib/api";

export default function VerifyEmail() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    // Supabase magic link puts tokens in the URL hash (#access_token=...&type=...).
    // onAuthStateChange fires when Supabase picks up and processes those tokens.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_IN' && session?.user?.email) {
          try {
            await api.auth.verifyEmail(session.user.email);
            setStatus('success');
          } catch (err) {
            setStatus('error');
            setErrorMessage(err instanceof Error ? err.message : 'Failed to mark email as verified');
          }
        }
      }
    );

    // Fallback: if tokens are already processed (e.g. page reload), check existing session
    const checkExistingSession = async () => {
      // Give onAuthStateChange a moment to fire first
      await new Promise((r) => setTimeout(r, 2000));

      // If still loading, try getSession as fallback
      setStatus((current) => {
        if (current === 'loading') {
          supabase.auth.getSession().then(async ({ data, error }) => {
            if (error) {
              setStatus('error');
              setErrorMessage(error.message);
              return;
            }
            if (data.session?.user?.email) {
              try {
                await api.auth.verifyEmail(data.session.user.email);
                setStatus('success');
              } catch (err) {
                setStatus('error');
                setErrorMessage(err instanceof Error ? err.message : 'Verification failed');
              }
            } else {
              setStatus('error');
              setErrorMessage('No verification session found. The link may have expired.');
            }
          });
        }
        return current;
      });
    };

    checkExistingSession();

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-white">
      <div className="max-w-md w-full p-6 text-center space-y-6">
        {status === 'loading' && (
          <>
            <Loader2 className="w-12 h-12 animate-spin text-[#01C259] mx-auto" />
            <p className="text-gray-400">Verifying your email...</p>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="w-16 h-16 rounded-full bg-[#E8F8EE] flex items-center justify-center mx-auto">
              <svg className="w-8 h-8 text-[#01C259]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="text-2xl font-extrabold text-black">Email Verified!</h1>
            <p className="text-gray-400 text-sm">Your email has been verified successfully. You can now log in.</p>
            <Button
              onClick={() => navigate("/login")}
              className="w-full py-6 bg-[#01C259] hover:bg-[#019f4a] rounded-md"
            >
              Go to Login
            </Button>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mx-auto">
              <svg className="w-8 h-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <h1 className="text-2xl font-extrabold text-black">Verification Failed</h1>
            <p className="text-gray-400 text-sm">{errorMessage}</p>
            <Button
              onClick={() => navigate("/login")}
              className="w-full py-6 bg-[#01C259] hover:bg-[#019f4a] rounded-md"
            >
              Go to Login
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
