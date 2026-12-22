import { primaryButton, secondaryButton } from "@/styles/buttons";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import ForwardArrow from "@/components/ForwardArrow";
import { AlertCircle, Loader2, X } from "lucide-react";
import { Button, Form } from "@heroui/react";
import { GoogleOAuthProvider, GoogleLogin, useGoogleOAuth } from "@react-oauth/google";

import { GoogleIcon } from "@/assets/icons";
import { emailCodeError, googleAuthApi, requestEmailCode } from "@/api/auth.api";
import AuthLayout from "@/components/AuthLayout";
import { useAuth } from "@/contexts/AuthContext";

interface AuthPageProps {
  mode: "login" | "signup";
}

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();

function GoogleSignIn({ busy, onCredential, onError }: {
  busy: boolean;
  onCredential: (credential: string) => Promise<void>;
  onError: () => void;
}) {
  const { scriptLoadedSuccessfully } = useGoogleOAuth();
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const measure = () => setWidth(Math.min(400, element.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={container} className="flex w-full justify-center">
      {scriptLoadedSuccessfully && width > 0 && !busy ? (
        <GoogleLogin
          text="continue_with"
          size="large"
          width={width}
          use_fedcm_for_button
          onSuccess={({ credential }) => credential ? void onCredential(credential) : onError()}
          onError={onError}
        />
      ) : <GoogleSignInPlaceholder />}
    </div>
  );
}

function GoogleSignInPlaceholder() {
  return (
    <Button className={secondaryButton + " flex min-h-10 w-full items-center justify-center gap-2.5"} isDisabled type="button">
      <GoogleIcon height={20} width={20} />
      Continue with Google
    </Button>
  );
}

const AuthPage: React.FC<AuthPageProps> = ({ mode }) => {
  const isSignUp = mode === "signup";
  const { state } = useLocation();
  const [email, setEmail] = useState<string>(state?.email ?? "");
  const [searchParams] = useSearchParams();
  const [formError, setFormError] = useState<string | null>(() =>
    searchParams.get("error") ? "Try Google again or enter your email for a passcode." : null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [googleLoadFailed, setGoogleLoadFailed] = useState(false);
  const [googleAttempt, setGoogleAttempt] = useState(0);
  const { setCredentials, logoutNotice } = useAuth();
  const navigate = useNavigate();
  const emailInput = useRef<HTMLInputElement>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLoading) return;

    setFormError(null);
    setIsLoading(true);
    const address = email.trim().toLowerCase();
    try {
      const { retryAfter } = await requestEmailCode(address);
      navigate("/auth/verify", {
        state: { email: address, mode, inviteId: state?.inviteId, retryAt: Date.now() + retryAfter * 1000 },
      });
    } catch (error) {
      setFormError(emailCodeError(error, "Could not send a passcode. Try again.").message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleCredential = async (credential: string) => {
    setFormError(null);
    setIsLoading(true);
    try {
      const result = await googleAuthApi(credential);

      setCredentials(result);
      navigate(state?.inviteId ? "/invite/" + encodeURIComponent(state.inviteId) : "/home", { replace: true, state: { welcome: result.isNewAccount } });
    } catch (error) {
      const { message } = emailCodeError(error, "Try Google again or enter your email for a passcode.");
      setFormError(message === "Invalid Google credentials." || message === "Validation error"
        ? "We couldn't verify this Google sign-in. Try again or enter your email for a passcode."
        : message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      mode={mode}
      title={isSignUp ? "Create your account" : "Welcome back"}
    >
      {logoutNotice && (
        <p className="mb-4 text-center text-sm text-[var(--app-muted)]" role="status">{logoutNotice}</p>
      )}

      {formError && (
        <div className="mb-2 flex items-center gap-2 text-[var(--app-muted)]">
          <AlertCircle aria-hidden="true" size={16} className="shrink-0 text-[var(--app-negative)]" />
          <p id="auth-error-detail" role="alert" className="min-w-0 flex-1 wrap-anywhere text-start text-sm leading-5">{formError}</p>
          <button type="button" aria-label="Dismiss sign-in error" className="grid size-11 shrink-0 place-items-center rounded-lg hover:text-[var(--app-text)]" onClick={() => {
            setFormError(null);
            emailInput.current?.focus();
          }}><X aria-hidden="true" size={16} /></button>
        </div>
      )}

      <Form className="flex w-full flex-col gap-2" onSubmit={handleSubmit}>
        <label className="sr-only" htmlFor="email">Email address</label>
        <input
          ref={emailInput}
          aria-describedby={formError ? "auth-error-detail" : undefined}
          required
          autoComplete="email"
          className="w-full min-h-[var(--auth-control-height)] rounded-[.875rem] border border-[var(--app-control)] bg-[var(--app-surface)] px-4 py-2.5 text-base placeholder:text-[var(--app-muted)] focus:border-[var(--app-focus)]"
          id="email"
          maxLength={254}
          name="email"
          placeholder="Email address"
          type="email"
          value={email}
          onChange={(event) => {
            setFormError(null);
            setEmail(event.target.value);
          }}
        />
        <Button className={primaryButton + " flex w-full min-h-[var(--auth-control-height)] items-center justify-center gap-2.5 px-4 py-2.5 font-bold"} isDisabled={isLoading} type="submit">
          Next
          {isLoading ? (
            <Loader2 className="motion-safe:animate-spin" size={17} />
          ) : (
            <ForwardArrow size={18} />
          )}
        </Button>
      </Form>

      <div className="my-2.5 flex items-center gap-3.5 text-[.8125rem] text-[var(--app-muted)] before:h-px before:flex-1 before:bg-[var(--app-border)] after:h-px after:flex-1 after:bg-[var(--app-border)]">or</div>

      {googleClientId ? (
        <GoogleOAuthProvider key={googleAttempt} clientId={googleClientId} onScriptLoadError={() => setGoogleLoadFailed(true)}>
          <GoogleSignIn
            busy={isLoading}
            onCredential={handleGoogleCredential}
            onError={() => setFormError("Try Google again or enter your email for a passcode.")}
          />
          {googleLoadFailed && (
            <div className="mt-2 text-center text-sm text-[var(--app-muted)]">
              <p role="status">Google sign-in couldn’t load. You can still sign in by email.</p>
              <button type="button" className="min-h-10 px-2 font-semibold text-[var(--app-focus)] underline"
                onClick={() => { setGoogleLoadFailed(false); setGoogleAttempt(attempt => attempt + 1); }}>
                Retry Google sign-in
              </button>
            </div>
          )}
        </GoogleOAuthProvider>
      ) : (
        <>
          <GoogleSignInPlaceholder />
          <p className="mt-2 text-center text-xs text-[var(--app-muted)]">Google sign-in is unavailable.</p>
        </>
      )}

      <p className="mt-3 text-center text-sm text-[var(--app-muted)]">
        {isSignUp ? "Already have an account?" : "Don't have an account?"}{" "}
        <Link
          className="font-semibold text-[var(--app-text)] hover:underline"
          to={isSignUp ? "/auth/login" : "/auth/signup"}
          state={{ inviteId: state?.inviteId, email }}
        >
          {isSignUp ? "Sign in" : "Sign up free"}
        </Link>
      </p>

    </AuthLayout>
  );
};

export default AuthPage;
