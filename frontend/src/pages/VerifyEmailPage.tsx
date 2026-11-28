import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, Loader2 } from "lucide-react";

import { requestEmailCode, verifyEmailCode, emailCodeError } from "@/api/auth.api";
import AuthLayout from "@/components/AuthLayout";
import { useAuth } from "@/contexts/AuthContext";

const CODE_LENGTH = 6;

type VerificationState = {
  email: string;
  mode: "login" | "signup";
  retryAt: number;
};

function maskEmail(email: string) {
  const at = email.lastIndexOf("@");
  const domain = email.slice(at + 1);
  const suffix = domain.slice(domain.lastIndexOf("."));

  return email[0] + "***@" + domain[0] + "***" + suffix;
}

export default function VerifyEmailPage() {
  const { state } = useLocation();
  const challenge = state as VerificationState | null;
  const [code, setCode] = useState("");
  const [caret, setCaret] = useState(0);
  const [retryAt, setRetryAt] = useState(challenge?.retryAt ?? 0);
  const [now, setNow] = useState(Date.now);
  const [pending, setPending] = useState<"verify" | "resend" | null>(null);
  const [error, setError] = useState<{ message: string; invalidCode: boolean } | null>(null);
  const [status, setStatus] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { setCredentials } = useAuth();

  const wait = Math.max(0, Math.ceil((retryAt - now) / 1000));

  useEffect(() => {
    if (!wait) return;

    const timer = window.setTimeout(() => setNow(Date.now()), 1000);

    return () => window.clearTimeout(timer);
  }, [now, wait]);

  if (!challenge?.email) return <Navigate replace to="/auth/login" />;

  const { email, mode } = challenge;

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || code.length !== CODE_LENGTH) return;

    setError(null);
    setStatus("");
    setPending("verify");
    try {
      const credentials = await verifyEmailCode(email, code);
      setCredentials(credentials);
      navigate("/home", { replace: true });
    } catch (failure) {
      setError({ ...emailCodeError(failure, "Could not verify the passcode. Try again."), invalidCode: true });
      inputRef.current?.focus();
    } finally {
      setPending(null);
    }
  }

  async function handleResend() {
    if (pending || retryAt > Date.now()) return;

    setError(null);
    setStatus("");
    setPending("resend");
    try {
      const { retryAfter } = await requestEmailCode(email);
      startCooldown(retryAfter);
      setCode("");
      setCaret(0);
      setStatus("We sent you a new passcode.");
      inputRef.current?.focus();
    } catch (failure) {
      const detail = emailCodeError(failure, "Could not resend the passcode. Try again.");
      if (detail.retryAfter) startCooldown(detail.retryAfter);
      setError({ message: detail.message, invalidCode: false });
    } finally {
      setPending(null);
    }
  }

  function startCooldown(seconds: number) {
    const receivedAt = Date.now();
    setNow(receivedAt);
    setRetryAt(receivedAt + seconds * 1000);
  }

  return (
    <AuthLayout title="Check your email">
      <p id="code-description" className="auth-code-description">
        We sent a six-digit passcode to <strong>{maskEmail(email)}</strong>.
      </p>

      <form className="auth-code-form" onSubmit={handleVerify}>
        <div className="auth-code-entry">
          <input
            ref={inputRef}
            aria-label="Six-digit passcode"
            aria-describedby={error ? "code-description code-error" : "code-description"}
            aria-invalid={error?.invalidCode || undefined}
            autoComplete="one-time-code"
            className="auth-code-input"
            inputMode="numeric"
            name="code"
            readOnly={Boolean(pending)}
            type="text"
            value={code}
            onChange={(event) => {
              const value = event.currentTarget.value.replace(/\D/g, "").slice(0, CODE_LENGTH);
              setCode(value);
              setCaret(Math.min(event.currentTarget.selectionStart ?? value.length, value.length));
              setError(null);
            }}
            onSelect={(event) => setCaret(event.currentTarget.selectionStart ?? 0)}
          />
          <div className="auth-code-slots" aria-hidden="true">
            {Array.from({ length: CODE_LENGTH }, (_, index) => (
              <span
                key={index}
                data-active={index === Math.min(caret, CODE_LENGTH - 1)}
                data-filled={Boolean(code[index])}
              >
                {code[index]}
              </span>
            ))}
          </div>
        </div>

        {error && (
          <p id="code-error" className="auth-code-error" role="alert">
            <AlertCircle className="shrink-0" size={16} />
            {error.message}
          </p>
        )}
        <button
          className="primary-button auth-submit"
          disabled={Boolean(pending) || code.length !== CODE_LENGTH}
          type="submit"
        >
          {pending === "verify" && <Loader2 className="animate-spin" size={15} />}
          Verify email
        </button>
      </form>

      <div className="auth-code-actions">
        <button disabled={Boolean(pending) || wait > 0} type="button" onClick={handleResend}>
          {pending === "resend" ? "Sending?" : wait > 0 ? "Resend in " + wait + "s" : "Resend code"}
        </button>
        <Link state={{ email }} to={"/auth/" + mode}>
          Change email address
        </Link>
      </div>
      {status && <p className="auth-code-status" role="status">{status}</p>}
    </AuthLayout>
  );
}
