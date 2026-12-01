import { useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { requestPasswordReset, resetPassword } from "../services/api";

const ForgotPassword = () => {
  const [step, setStep] = useState("request"); // request | reset | done
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");

  const handleRequestCode = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    try {
      setLoading(true);
      const res = await requestPasswordReset({ email: email.trim().toLowerCase() });
      setInfo(
        res.data?.message ||
          "If an account with that email exists, a password reset code has been sent."
      );
      setStep("reset");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to send reset code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError("");
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    try {
      setLoading(true);
      const res = await resetPassword({
        email: email.trim().toLowerCase(),
        code: code.trim().toUpperCase(),
        newPassword,
      });
      setInfo(res.data?.message || "Password reset successfully.");
      setStep("done");
    } catch (err) {
      setError(err.response?.data?.message || "Invalid or expired reset code.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-2 sm:px-6 py-12">
      <Helmet>
        <title>Forgot Password — BokBok</title>
      </Helmet>

      <div className="nb-card-lg w-full max-w-md p-6 sm:p-8">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="nb-badge bg-[#FF9800] text-black border-black">
            Account Recovery
          </span>
          <Link to="/signin" className="text-xs font-bold underline">
            Back to Sign In
          </Link>
        </div>

        <h1 className="text-3xl font-bold mb-2">
          <span className="inline-block bg-[#FFEB3B] px-2.5 py-0.5 border-[3px] border-black shadow-[3px_3px_0px_#000]">
            Reset Password
          </span>
        </h1>

        {step === "request" && (
          <>
            <p className="text-sm opacity-80 mb-6">
              Enter your registered email address and we&apos;ll send an 8-character reset code.
            </p>
            <form onSubmit={handleRequestCode} className="flex flex-col gap-4">
              <div>
                <label htmlFor="forgot-email" className="block text-sm font-bold mb-1.5">
                  Email Address
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  maxLength={120}
                  required
                  className="nb-input w-full px-4 py-3 text-sm"
                />
              </div>

              {error && (
                <div role="alert" className="p-3 bg-[#FF5252] border-[3px] border-black text-xs font-bold">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="nb-btn nb-btn-yellow w-full py-3.5 text-base"
              >
                {loading ? <span className="nb-spinner" /> : "Send Reset Code"}
              </button>
            </form>
            <button
              type="button"
              onClick={() => setStep("reset")}
              className="mt-4 text-xs font-bold underline cursor-pointer"
            >
              Already have a reset code? Enter it
            </button>
          </>
        )}

        {step === "reset" && (
          <>
            <p className="text-sm opacity-80 mb-4">
              Enter the reset code sent to your email and choose a new password.
            </p>
            {info && (
              <div className="mb-4 p-3 bg-[#4CAF50] text-black border-2 border-black text-xs font-bold">
                {info}
              </div>
            )}
            <form onSubmit={handleResetPassword} className="flex flex-col gap-3.5">
              <div>
                <label htmlFor="reset-email" className="block text-xs font-bold mb-1">
                  Email Address
                </label>
                <input
                  id="reset-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="nb-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="reset-code" className="block text-xs font-bold mb-1">
                  Reset Code
                </label>
                <input
                  id="reset-code"
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="8-character code"
                  maxLength={16}
                  required
                  className="nb-input w-full px-3.5 py-2.5 text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label htmlFor="reset-password" className="block text-xs font-bold mb-1">
                  New Password (8+ chars)
                </label>
                <input
                  id="reset-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={8}
                  maxLength={72}
                  required
                  className="nb-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="reset-confirm" className="block text-xs font-bold mb-1">
                  Confirm New Password
                </label>
                <input
                  id="reset-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  maxLength={72}
                  required
                  className="nb-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              {error && (
                <div role="alert" className="p-3 bg-[#FF5252] border-[3px] border-black text-xs font-bold">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="nb-btn nb-btn-yellow w-full py-3 text-sm mt-1"
              >
                {loading ? <span className="nb-spinner" /> : "Update Password"}
              </button>
            </form>
          </>
        )}

        {step === "done" && (
          <div className="mt-4">
            <div className="p-4 bg-[#4CAF50] text-black border-[3px] border-black text-sm font-bold mb-5">
              {info}
            </div>
            <Link to="/signin" className="nb-btn nb-btn-yellow w-full py-3 text-sm">
              Go to Sign In
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export default ForgotPassword;
