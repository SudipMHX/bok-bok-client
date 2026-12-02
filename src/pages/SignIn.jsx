import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { signInUser } from "../services/api";
import { useAuth } from "../context/useAuth";

const SignIn = () => {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      setLoading(true);
      const res = await signInUser({ identifier: identifier.trim(), password });
      const data = res.data?.data;
      if (data?.token && data?.user) {
        setSession(data.token, data.user, data.refreshToken);
        navigate(data.user.role === "admin" ? "/admin" : "/account");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to sign in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-2 sm:px-6 py-12">
      <Helmet>
        <title>Sign In — BokBok</title>
        <meta
          name="description"
          content="Optional sign in to view your BokBok dashboard, active hosted rooms, and Arcade stats."
        />
      </Helmet>

      <div className="nb-card-lg w-full max-w-md p-6 sm:p-8">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="nb-badge bg-[#2196F3] text-black border-black">
            Optional Account
          </span>
          <Link to="/room" className="text-xs font-bold underline">
            Skip &amp; use anonymously
          </Link>
        </div>

        <h1 className="text-3xl font-bold mb-2">
          <span className="inline-block bg-[#FFEB3B] px-2.5 py-0.5 border-[3px] border-black shadow-[3px_3px_0px_#000]">
            Sign In
          </span>
        </h1>
        <p className="text-sm opacity-80 mb-6">
          Sign in with your username or email to access your dashboard.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="signin-identifier" className="block text-sm font-bold mb-1.5">
              Username or Email
            </label>
            <input
              id="signin-identifier"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="your_username or you@example.com"
              maxLength={120}
              required
              className="nb-input w-full px-4 py-3 text-sm"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="signin-password" className="block text-sm font-bold">
                Password
              </label>
              <Link to="/forgot-password" className="text-xs font-bold underline">
                Forgot password?
              </Link>
            </div>
            <input
              id="signin-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              minLength={8}
              maxLength={72}
              required
              className="nb-input w-full px-4 py-3 text-sm"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 bg-[#FF5252] text-black border-[3px] border-black text-xs font-bold"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="nb-btn nb-btn-yellow w-full py-3.5 text-base mt-1"
          >
            {loading ? <span className="nb-spinner" /> : "Sign In"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t-2 border-black text-center text-sm">
          Don&apos;t have an account?{" "}
          <Link to="/signup" className="font-bold underline">
            Create one
          </Link>
        </div>
      </div>
    </div>
  );
};

export default SignIn;
