import { primaryButton } from "@/styles/buttons";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, Loader2 } from "lucide-react";

import { requestEmailCode, verifyEmailCode, emailCodeError } from "@/api/auth.api";
import AuthLayout from "@/components/AuthLayout";
import { useAuth } from "@/contexts/AuthContext";

const CODE_LENGTH = 6;

type VerificationState = {
  inviteId?: string;
  email: string;
  mode: "login" | "signup";
  retryAt: number;
};

const maskEmail = (email: string) => {
  const at = email.lastIndexOf("@");
  const domain = email.slice(at + 1);
  const suffix = domain.slice(domain.lastIndexOf("."));

  return email[0] + "***@" + domain[0] + "***" + suffix;
};

const VerifyEmailPage = () => {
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

  const handleVerify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || code.length !== CODE_LENGTH) return;

    setError(null);
    setStatus("");
    setPending("verify");
    try {
      const credentials = await verifyEmailCode(email, code);
      setCredentials(credentials);
      navigate(challenge.inviteId ? "/invite/" + encodeURIComponent(challenge.inviteId) : "/home", { replace: true, state: { welcome: credentials.isNewAccount } });
    } catch (failure) {
      setError({ ...emailCodeError(failure, "Could not verify the passcode. Try again."), invalidCode: true });
      inputRef.current?.focus();
    } finally {
      setPending(null);
    }
  };

  const handleResend = async () => {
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
  };

  const startCooldown = (seconds: number) => {
    const receivedAt = Date.now();
    setNow(receivedAt);
    setRetryAt(receivedAt + seconds * 1000);
  };

  return (
    <AuthLayout title="Check your email">
      <p id="code-description" className="-mt-2 mb-5 text-center wrap-anywhere text-[var(--app-muted)] sm:mb-6 [&_strong]:text-[var(--app-text)]">
        We sent a six-digit passcode to <strong>{maskEmail(email)}</strong>.
      </p>

      <form className="grid gap-4" onSubmit={handleVerify}>
        <div className="group relative">
          <input
            ref={inputRef}
            aria-label="Six-digit passcode"
            aria-describedby={error ? "code-description code-error" : "code-description"}
            aria-invalid={error?.invalidCode || undefined}
            autoComplete="one-time-code"
            className="absolute inset-0 z-1 size-full cursor-text text-base opacity-0"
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
          <div className="grid grid-cols-6 gap-[clamp(.25rem,1.5vw,.625rem)]" aria-hidden="true">
            {Array.from({ length: CODE_LENGTH }, (_, index) => (
              <span
                className="grid min-h-[clamp(2.75rem,11vw,4.5rem)] place-items-center rounded-xl border border-[var(--app-control)] bg-[var(--app-surface)] text-[clamp(1.4rem,5vw,2rem)] font-bold tabular-nums data-[filled=true]:bg-[var(--app-raised)] group-focus-within:data-[active=true]:outline-2 group-focus-within:data-[active=true]:outline-[var(--app-focus)] group-focus-within:data-[active=true]:empty:after:h-[1.25em] group-focus-within:data-[active=true]:empty:after:w-px group-focus-within:data-[active=true]:empty:after:bg-current"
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
          <p id="code-error" className="flex items-start gap-2 text-sm text-[var(--app-negative)]" role="alert">
            <AlertCircle className="shrink-0" size={16} />
            {error.message}
          </p>
        )}
        <button
          className={primaryButton + " flex w-full min-h-[var(--auth-control-height)] items-center justify-center gap-2.5 px-4 py-2.5 font-bold"}
          disabled={Boolean(pending) || code.length !== CODE_LENGTH}
          type="submit"
        >
          {pending === "verify" && <Loader2 className="motion-safe:animate-spin" size={15} />}
          Verify email
        </button>
      </form>

      <div className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm *:inline-flex *:min-h-11 *:items-center *:text-[var(--app-focus)] [&_a:hover]:underline [&_button:enabled:hover]:underline [&_button:disabled]:text-[var(--app-muted)]">
        <button disabled={Boolean(pending) || wait > 0} type="button" onClick={handleResend}>
          {pending === "resend" ? "Sending?" : wait > 0 ? "Resend in " + wait + "s" : "Resend code"}
        </button>
        <Link state={{ email, inviteId: challenge.inviteId }} to={"/auth/" + mode}>
          Change email address
        </Link>
      </div>
      {status && <p className="mt-1.5 text-center text-sm text-[var(--app-muted)]" role="status">{status}</p>}
    </AuthLayout>
  );
};

export default VerifyEmailPage;
