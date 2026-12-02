import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { checkUsernameAvailability, signUpUser } from "../services/api";
import { useAuth } from "../context/useAuth";

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,24}$/;

const SignUp = () => {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const [username, setUsername] = useState("");
  const [checkResult, setCheckResult] = useState({
    username: "",
    status: "idle",
    message: "",
  });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const trimmedUsername = username.trim();
  const isValidFormat = USERNAME_REGEX.test(trimmedUsername);

  let usernameStatus = "idle";
  let usernameMessage = "";
  if (trimmedUsername) {
    if (!isValidFormat) {
      usernameStatus = "invalid";
      usernameMessage = "3–24 characters using only letters, numbers, or _.";
    } else if (checkResult.username === trimmedUsername) {
      usernameStatus = checkResult.status;
      usernameMessage = checkResult.message;
    } else {
      usernameStatus = "checking";
      usernameMessage = "Checking availability...";
    }
  }

  useEffect(() => {
    if (!trimmedUsername || !USERNAME_REGEX.test(trimmedUsername)) {
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await checkUsernameAvailability(trimmedUsername, controller.signal);
        const available = Boolean(res.data?.data?.available);
        setCheckResult({
          username: trimmedUsername,
          status: available ? "available" : "taken",
          message: available
            ? `@${trimmedUsername} is available`
            : `@${trimmedUsername} is already taken`,
        });
      } catch (err) {
        if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
          return;
        }
        if (err?.response?.status === 429) {
          setCheckResult({
            username: trimmedUsername,
            status: "rate_limited",
            message: err.response?.data?.message || "Too many checks. Try again shortly.",
          });
          return;
        }
        setCheckResult({
          username: trimmedUsername,
          status: "error",
          message: "",
        });
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedUsername]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const cleanUser = username.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[a-zA-Z0-9_]{3,24}$/.test(cleanUser)) {
      setError("Username must be 3–24 characters using letters, numbers, or underscores.");
      return;
    }
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      const res = await signUpUser({ username: cleanUser, email: cleanEmail, password });
      const data = res.data?.data;
      if (data?.token && data?.user) {
        setSession(data.token, data.user, data.refreshToken);
        navigate("/account");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-2 sm:px-6 py-12">
      <Helmet>
        <title>Sign Up — BokBok</title>
        <meta
          name="description"
          content="Create an optional BokBok account with a unique username and email to save your rooms and Arcade stats."
        />
      </Helmet>

      <div className="nb-card-lg w-full max-w-md p-6 sm:p-8">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="nb-badge bg-[#4CAF50] text-black border-black">
            Unique Username
          </span>
          <Link to="/arcade" className="text-xs font-bold underline">
            Play without account
          </Link>
        </div>

        <h1 className="text-3xl font-bold mb-2">
          <span className="inline-block bg-[#FFEB3B] px-2.5 py-0.5 border-[3px] border-black shadow-[3px_3px_0px_#000]">
            Sign Up
          </span>
        </h1>
        <p className="text-sm opacity-80 mb-6">
          Claim a unique username with an email for password recovery. Signing up is optional —
          anyone can still chat and play anonymously.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="signup-username" className="block text-sm font-bold mb-1.5">
              Unique Username (3–24 chars: letters, numbers, _)
            </label>
            <input
              id="signup-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. neon_otter"
              minLength={3}
              maxLength={24}
              aria-describedby="signup-username-status"
              required
              className="nb-input w-full px-4 py-3 text-sm"
            />
            {usernameMessage && (
              <p
                id="signup-username-status"
                aria-live="polite"
                className={`mt-1.5 text-xs font-bold ${
                  usernameStatus === "available"
                    ? "text-[#1b5e20]"
                    : usernameStatus === "taken" || usernameStatus === "invalid" || usernameStatus === "rate_limited"
                    ? "text-[#b71c1c]"
                    : "opacity-75"
                }`}
              >
                {usernameMessage}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="signup-email" className="block text-sm font-bold mb-1.5">
              Email Address (for password recovery)
            </label>
            <input
              id="signup-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              maxLength={120}
              required
              className="nb-input w-full px-4 py-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="signup-password" className="block text-sm font-bold mb-1.5">
              Password (8+ chars)
            </label>
            <input
              id="signup-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              minLength={8}
              maxLength={72}
              required
              className="nb-input w-full px-4 py-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="signup-confirm" className="block text-sm font-bold mb-1.5">
              Confirm Password
            </label>
            <input
              id="signup-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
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
            disabled={loading || usernameStatus === "taken"}
            className="nb-btn nb-btn-yellow w-full py-3.5 text-base mt-1"
          >
            {loading ? <span className="nb-spinner" /> : "Create Account"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t-2 border-black text-center text-sm">
          Already have an account?{" "}
          <Link to="/signin" className="font-bold underline">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};

export default SignUp;
