import { primaryButton, secondaryButton } from "@/styles/buttons";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, ArrowRight, Loader2, X } from "lucide-react";
import { Button, Form } from "@heroui/react";
import { GoogleOAuthProvider, useGoogleLogin, useGoogleOAuth } from "@react-oauth/google";

import { GoogleIcon } from "@/assets/icons";
import { emailCodeError, googleAuthApi, requestEmailCode } from "@/api/auth.api";
import AuthLayout from "@/components/AuthLayout";
import { useAuth } from "@/contexts/AuthContext";

interface AuthPageProps {
  mode: "login" | "signup";
}

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();

interface GoogleSignInProps {
  isDisabled: boolean;
  onAccessToken: (accessToken: string) => Promise<void>;
  onError: (message: string | null) => void;
}

const GoogleSignIn = ({ isDisabled, onAccessToken, onError }: GoogleSignInProps) => {
  const { scriptLoadedSuccessfully } = useGoogleOAuth();
  const [ready, setReady] = useState(false);
  const login = useGoogleLogin({
    scope: "openid email profile",
    onSuccess: (response) => void onAccessToken(response.access_token),
    onError: () => onError("Try Google again or enter your email for a passcode."),
    onNonOAuthError: (error) =>
      onError(
        error.type === "popup_closed"
          ? "Google sign-in was closed before it finished."
          : "Google sign-in popup could not open. Please disable popup blockers and try again.",
      ),
  });
  // The SDK initializes its token client in an effect after the script loads.
  useEffect(() => setReady(scriptLoadedSuccessfully), [scriptLoadedSuccessfully]);

  const startGoogleLogin = () => {
    onError(null);
    login();
  };

  return <GoogleSignInButton isDisabled={isDisabled || !ready} onPress={startGoogleLogin} />;
};

const GoogleSignInButton = ({
  isDisabled,
  onPress,
}: {
  isDisabled: boolean;
  onPress?: () => void;
}) => {
  return (
    <Button
      className={secondaryButton + " flex w-full min-h-[var(--auth-control-height)] items-center justify-center gap-2.5 px-4 py-2.5 font-bold"}
      isDisabled={isDisabled}
      type="button"
      onPress={onPress}
    >
      <GoogleIcon className="shrink-0" height={20} width={20} />
      Continue with Google
    </Button>
  );
};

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
        state: { email: address, mode, retryAt: Date.now() + retryAfter * 1000 },
      });
    } catch (error) {
      setFormError(emailCodeError(error, "Could not send a passcode. Try again.").message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleAccessToken = async (accessToken: string) => {
    setFormError(null);
    setIsLoading(true);
    try {
      const result = await googleAuthApi(accessToken);

      setCredentials(result);
      navigate("/home", { replace: true, state: { welcome: result.isNewAccount } });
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
        <div className="mb-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-2.5 rounded-xl border-s-[3px] border-[var(--app-negative)] bg-[var(--app-danger-soft)] ps-3 pe-1 text-start text-sm leading-5">
          <AlertCircle aria-hidden="true" size={18} className="mt-3.5 text-[var(--app-negative)]" />
          <div className="wrap-anywhere py-3" role="alert">
            <strong className="block font-semibold text-[var(--app-negative)]">{isSignUp ? "Couldn't create your account" : "Couldn't sign in"}</strong>
            <p className="mt-1" id="auth-error-detail">{formError}</p>
          </div>
          <button type="button" aria-label="Dismiss sign-in error" className="mt-0.5 grid size-11 place-items-center rounded-lg text-[var(--app-muted)] hover:text-[var(--app-text)]" onClick={() => {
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
            <Loader2 className="animate-spin" size={17} />
          ) : (
            <ArrowRight aria-hidden="true" size={18} />
          )}
        </Button>
      </Form>

      <div className="my-2.5 flex items-center gap-3.5 text-[.8125rem] text-[var(--app-muted)] before:h-px before:flex-1 before:bg-[var(--app-border)] after:h-px after:flex-1 after:bg-[var(--app-border)]">or</div>

      {googleClientId ? (
        <GoogleOAuthProvider key={googleAttempt} clientId={googleClientId} onScriptLoadError={() => setGoogleLoadFailed(true)}>
          <GoogleSignIn
            isDisabled={isLoading}
            onAccessToken={handleGoogleAccessToken}
            onError={setFormError}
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
          <GoogleSignInButton isDisabled />
          <p className="mt-2 text-center text-xs text-[var(--app-muted)]">Google sign-in is unavailable.</p>
        </>
      )}

      <p className="mt-3 text-center text-sm text-[var(--app-muted)]">
        {isSignUp ? "Already have an account?" : "Don't have an account?"}{" "}
        <Link
          className="font-semibold text-[var(--app-text)] hover:underline"
          to={isSignUp ? "/auth/login" : "/auth/signup"}
        >
          {isSignUp ? "Sign in" : "Sign up free"}
        </Link>
      </p>

    </AuthLayout>
  );
};

export default AuthPage;
