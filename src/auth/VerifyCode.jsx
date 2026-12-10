import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { authAPI } from "../api/auth.api";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import tokenManager from "../utils/tokenManager";
import { getRoleBasedRedirect } from "../utils/roleRedirect";
import AuthHeader from "../components/AuthHeader";
import CosmicSpaceBackground from "../components/CosmicSpaceBackground";

const CODE_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 60;

export default function VerifyCodePage() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const navigate = useNavigate();
  const { isAuthenticated, isEmailVerified, userRole, refreshAuth } = useAuth();

  const [pendingAuth, setPendingAuth] = useState(() => tokenManager.getPendingVerification());
  const [digits, setDigits] = useState(Array(CODE_LENGTH).fill(""));
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(
    () => tokenManager.getPendingVerification()?.resendAfter ?? RESEND_COOLDOWN_SECONDS
  );
  const [error, setError] = useState(null);

  const inputRefs = useRef([]);
  const isSubmittingRef = useRef(false);

  // Redirect if already verified or if there is no pending verification challenge
  useEffect(() => {
    if (isAuthenticated && isEmailVerified) {
      navigate(getRoleBasedRedirect(userRole), { replace: true });
      return;
    }

    const currentPending = tokenManager.getPendingVerification();
    if (!currentPending || (!currentPending.challengeToken && !currentPending.token)) {
      navigate("/login", { replace: true });
      return;
    }

    setPendingAuth(currentPending);
  }, [isAuthenticated, isEmailVerified, userRole, navigate]);

  // Focus first digit box on mount
  useEffect(() => {
    if (pendingAuth && inputRefs.current[0]) {
      inputRefs.current[0].focus();
    }
  }, [pendingAuth]);

  // Resend cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const submitCode = useCallback(
    async (code) => {
      if (isSubmittingRef.current || !pendingAuth) return;

      if (code.length !== CODE_LENGTH) {
        setError(`Please enter the ${CODE_LENGTH}-digit verification code.`);
        return;
      }

      isSubmittingRef.current = true;
      setError(null);
      setLoading(true);

      try {
        if (!pendingAuth.challengeToken) {
          throw new Error(
            "No OTP challenge token was issued by the backend. Please ensure the updated backend server (backend new) is running on port 5000."
          );
        }

        const response = await authAPI.verifyLoginOtp({
          challengeToken: pendingAuth.challengeToken,
          otp: code,
        });

        const completed = tokenManager.completePendingVerification({
          token: response?.token,
          user: response?.user,
          expiresIn: response?.expiresIn,
        });

        if (!completed) {
          throw new Error("Unable to complete verification session. Please login again.");
        }

        window.dispatchEvent(
          new CustomEvent("loginSuccess", {
            detail: { message: "Email verified successfully", user: completed.user },
          })
        );
        refreshAuth();

        toast.success(response?.message || "Email verified! Redirecting to dashboard...");
        const targetRole = completed.user.role || completed.user.department;
        navigate(getRoleBasedRedirect(targetRole), { replace: true });
      } catch (err) {
        let message = "Invalid or expired verification code. Please try again.";
        if (err.response?.data) {
          const data = err.response.data;
          message = data.error || data.message || data.msg || message;
        } else if (err.request) {
          message = "Unable to connect to the server. Please check your connection or try again later.";
        } else if (err.message) {
          message = err.message;
        }
        setError(message);
      } finally {
        isSubmittingRef.current = false;
        setLoading(false);
      }
    },
    [pendingAuth, navigate, refreshAuth]
  );

  const handleDigitChange = useCallback(
    (index, value) => {
      const cleaned = value.replace(/\D/g, "");
      if (!cleaned) {
        setDigits((prev) => {
          const next = [...prev];
          next[index] = "";
          return next;
        });
        return;
      }

      const next = [...digits];

      // Handle multi-character input (e.g., mobile autofill)
      if (cleaned.length > 1) {
        const chars = cleaned.slice(0, CODE_LENGTH).split("");
        chars.forEach((char, offset) => {
          if (index + offset < CODE_LENGTH) {
            next[index + offset] = char;
          }
        });
        setDigits(next);
        const focusIdx = Math.min(index + chars.length, CODE_LENGTH - 1);
        inputRefs.current[focusIdx]?.focus();
      } else {
        next[index] = cleaned;
        setDigits(next);
        if (index < CODE_LENGTH - 1) {
          inputRefs.current[index + 1]?.focus();
        }
      }

      if (next.every((d) => d.length === 1)) {
        submitCode(next.join(""));
      }
    },
    [digits, submitCode]
  );

  const handleKeyDown = useCallback(
    (index, e) => {
      if (e.key === "Backspace" && !digits[index] && index > 0) {
        inputRefs.current[index - 1]?.focus();
      } else if (e.key === "ArrowLeft" && index > 0) {
        inputRefs.current[index - 1]?.focus();
      } else if (e.key === "ArrowRight" && index < CODE_LENGTH - 1) {
        inputRefs.current[index + 1]?.focus();
      }
    },
    [digits]
  );

  const handlePaste = useCallback(
    (e) => {
      e.preventDefault();
      const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, CODE_LENGTH);
      if (!pasted) return;

      const next = Array(CODE_LENGTH).fill("");
      pasted.split("").forEach((char, idx) => {
        next[idx] = char;
      });
      setDigits(next);

      const focusIdx = Math.min(pasted.length, CODE_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();

      if (pasted.length === CODE_LENGTH) {
        submitCode(next.join(""));
      }
    },
    [submitCode]
  );

  const handleSubmit = useCallback(
    (e) => {
      e.preventDefault();
      submitCode(digits.join(""));
    },
    [digits, submitCode]
  );

  const handleResend = useCallback(async () => {
    if (resending || cooldown > 0 || !pendingAuth?.challengeToken) return;

    setError(null);
    setResending(true);

    try {
      const response = await authAPI.resendLoginOtp(pendingAuth.challengeToken);
      toast.success(
        response?.message || `A new verification code has been sent to ${pendingAuth.email}`
      );
      setCooldown(response?.resendAfter ?? RESEND_COOLDOWN_SECONDS);
      setDigits(Array(CODE_LENGTH).fill(""));
      inputRefs.current[0]?.focus();
    } catch (err) {
      if (err.response?.status === 429 && err.response?.data?.retryAfter) {
        setCooldown(err.response.data.retryAfter);
      }
      let message = "Failed to resend verification code. Please try again.";
      if (err.response?.data) {
        const data = err.response.data;
        message = data.error || data.message || data.msg || message;
      } else if (err.message) {
        message = err.message;
      }
      setError(message);
    } finally {
      setResending(false);
    }
  }, [resending, cooldown, pendingAuth]);

  const handleBackToLogin = useCallback(() => {
    tokenManager.clearPendingVerification();
    tokenManager.clearAuthData();
    navigate("/login", { replace: true });
  }, [navigate]);

  if (!pendingAuth) {
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col pt-24 pb-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      <CosmicSpaceBackground />
      <AuthHeader />

      <div className="w-full max-w-lg mx-auto px-4 sm:px-0 relative z-10">
        <div
          className="rounded-2xl shadow-2xl overflow-hidden animate-fadeIn transition-colors duration-300"
          style={{
            backgroundColor: isDark ? "rgba(15, 42, 63, 0.85)" : "rgba(255, 255, 255, 0.9)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            border: isDark
              ? "1px solid rgba(12, 172, 120, 0.15)"
              : "1px solid rgba(12, 172, 120, 0.25)",
          }}
        >
          <div className="flex flex-col lg:flex-row">
            {/* Left Panel */}
            <div
              className="hidden lg:flex lg:w-[220px] flex-col justify-center p-6 relative overflow-hidden flex-shrink-0"
              style={{
                background: "linear-gradient(135deg, #0cac78 0%, #0a8f64 100%)",
              }}
            >
              <div className="relative z-10">
                <div className="mb-8">
                  <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mb-6">
                    <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                      />
                    </svg>
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-3">Verify Identity</h3>
                  <p className="text-white/90 text-sm leading-relaxed">
                    Enter the 6-digit verification code sent to your email to unlock your dashboard.
                  </p>
                </div>

                <div className="space-y-3 text-white text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-white/80" />
                    <span>Role-protected access</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-white/80" />
                    <span>One-time email code</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-white/80" />
                    <span>Encrypted session</span>
                  </div>
                </div>
              </div>

              <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-black/20 to-transparent" />
            </div>

            {/* Right Panel - Form */}
            <div className="flex-1 p-8 lg:p-10">
              <div className="text-center mb-8">
                <div className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider mb-3 bg-[#0cac78]/15 text-[#0cac78]">
                  Two-Factor Verification
                </div>
                <h2
                  className={`text-2xl font-black mb-2 uppercase tracking-tight ${
                    isDark ? "text-white" : "text-slate-900"
                  }`}
                >
                  Enter Verification Code
                </h2>
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: isDark ? "rgba(255, 255, 255, 0.65)" : "rgba(30, 41, 59, 0.7)" }}
                >
                  We sent a {CODE_LENGTH}-digit code to{" "}
                  <span className="font-semibold text-[#0cac78]">{pendingAuth.email}</span>
                </p>
              </div>

              {error && (
                <div className="mb-6 animate-fadeIn">
                  <div
                    className="p-3.5 rounded-xl flex items-center gap-3"
                    style={{
                      backgroundColor: "rgba(239, 68, 68, 0.1)",
                      border: "1px solid rgba(239, 68, 68, 0.25)",
                    }}
                  >
                    <svg className="h-5 w-5 shrink-0 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    <span className="text-xs font-medium text-red-500">{error}</span>
                  </div>
                </div>
              )}

              {!pendingAuth.challengeToken && !error && (
                <div className="mb-6 animate-fadeIn">
                  <div
                    className="p-3.5 rounded-xl flex items-center gap-3"
                    style={{
                      backgroundColor: "rgba(245, 158, 11, 0.1)",
                      border: "1px solid rgba(245, 158, 11, 0.3)",
                    }}
                  >
                    <span className="text-xs font-medium text-amber-500">
                      Running against a backend without OTP challenge support. Start the updated backend (`backend new`) on port 5000 to receive and verify email OTP codes.
                    </span>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* 6-Digit Code Inputs */}
                <div>
                  <label
                    className="block text-xs font-semibold uppercase tracking-wider mb-3 text-center"
                    style={{ color: isDark ? "rgba(255, 255, 255, 0.7)" : "rgba(30, 41, 59, 0.8)" }}
                  >
                    Verification Code
                  </label>
                  <div className="flex justify-center gap-2 sm:gap-3" onPaste={handlePaste}>
                    {digits.map((digit, index) => (
                      <input
                        key={index}
                        ref={(el) => {
                          inputRefs.current[index] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={CODE_LENGTH}
                        value={digit}
                        onChange={(e) => handleDigitChange(index, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(index, e)}
                        aria-label={`Verification digit ${index + 1}`}
                        className="w-10 h-12 sm:w-11 sm:h-13 text-center text-lg font-bold rounded-xl border transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#0cac78] focus:border-transparent"
                        style={{
                          backgroundColor: isDark ? "rgba(255, 255, 255, 0.06)" : "rgba(241, 245, 249, 0.9)",
                          borderColor: digit
                            ? "#0cac78"
                            : isDark
                            ? "rgba(12, 172, 120, 0.25)"
                            : "rgba(12, 172, 120, 0.35)",
                          color: isDark ? "#ffffff" : "#0f172a",
                        }}
                      />
                    ))}
                  </div>
                </div>

                {/* Verify Button */}
                <button
                  type="submit"
                  disabled={loading || digits.join("").length !== CODE_LENGTH}
                  className="w-full px-6 py-3.5 rounded-xl text-white font-semibold transition-all duration-300 hover:shadow-lg focus:outline-none transform hover:-translate-y-0.5 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                  style={{
                    background: "linear-gradient(135deg, #0cac78, #0a8f64)",
                    boxShadow: "0 15px 30px -10px rgba(12, 172, 120, 0.3)",
                  }}
                >
                  {loading ? "Verifying..." : "Verify & Continue"}
                </button>
              </form>

              {/* Resend & Back to Login */}
              <div className="mt-6 pt-5 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs"
                style={{ borderColor: isDark ? "rgba(255, 255, 255, 0.1)" : "rgba(15, 23, 42, 0.1)" }}
              >
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending || cooldown > 0}
                  className="font-semibold text-[#0cac78] hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                >
                  {resending
                    ? "Sending..."
                    : cooldown > 0
                    ? `Resend code in ${cooldown}s`
                    : "Resend verification code"}
                </button>

                <button
                  type="button"
                  onClick={handleBackToLogin}
                  className="font-semibold hover:opacity-80 transition-opacity"
                  style={{ color: isDark ? "rgba(255, 255, 255, 0.6)" : "rgba(30, 41, 59, 0.7)" }}
                >
                  Back to Login
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
