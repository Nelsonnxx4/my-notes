import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { Button, Form } from "@heroui/react";
import { GoogleOAuthProvider, useGoogleLogin } from "@react-oauth/google";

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

function GoogleSignIn({ isDisabled, onAccessToken, onError }: GoogleSignInProps) {
  const login = useGoogleLogin({
    scope: "openid email profile",
    onSuccess: (response) => void onAccessToken(response.access_token),
    onError: (response) =>
      onError(
        response.error_description ??
          "Google sign-in failed. Please try again or use email.",
      ),
    onNonOAuthError: (error) =>
      onError(
        error.type === "popup_closed"
          ? "Google sign-in was closed before it finished."
          : "Google sign-in popup could not open. Please disable popup blockers and try again.",
      ),
  });

  const startGoogleLogin = () => {
    onError(null);
    login();
  };

  return <GoogleSignInButton isDisabled={isDisabled} onPress={startGoogleLogin} />;
}

function GoogleSignInButton({
  isDisabled,
  onPress,
}: {
  isDisabled: boolean;
  onPress?: () => void;
}) {
  return (
    <Button
      className="secondary-button auth-google"
      isDisabled={isDisabled}
      type="button"
      onPress={onPress}
    >
      <GoogleIcon className="shrink-0" height={20} width={20} />
      Continue with Google
    </Button>
  );
}

const AuthPage: React.FC<AuthPageProps> = ({ mode }) => {
  const isSignUp = mode === "signup";
  const { state } = useLocation();
  const [email, setEmail] = useState<string>(state?.email ?? "");
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [searchParams] = useSearchParams();
  const { setCredentials, logoutNotice } = useAuth();
  const navigate = useNavigate();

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
      navigate("/home", { replace: true });
    } catch (error: any) {
      setFormError(
        error?.response?.data?.message ??
          "Google sign-in failed. Please try again or use email.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      compactControls={isSignUp}
      title={isSignUp ? "Create your account" : "Welcome back"}
    >
      {logoutNotice && (
        <p className="mb-4 text-center text-sm text-[var(--app-muted)]" role="status">{logoutNotice}</p>
      )}

      {searchParams.get("error") && (
        <div className="mb-5 flex items-center gap-2 rounded-[var(--app-radius-control)] border border-[var(--app-negative)] bg-[var(--app-danger-soft)] p-3 text-sm text-[var(--app-negative)]">
          <AlertCircle className="shrink-0" size={16} />
          Google sign-in failed. Please try again or use email.
        </div>
      )}

      {googleClientId ? (
        <GoogleOAuthProvider clientId={googleClientId}>
          <GoogleSignIn
            isDisabled={isLoading}
            onAccessToken={handleGoogleAccessToken}
            onError={setFormError}
          />
        </GoogleOAuthProvider>
      ) : (
        <>
          <GoogleSignInButton isDisabled />
          <p className="auth-google-status">Google sign-in is unavailable.</p>
        </>
      )}

      <div className="auth-divider">or continue with email</div>

      {formError && (
        <div
          aria-live="polite"
          className="mb-4 flex w-full items-start gap-2 rounded-[var(--app-radius-control)] border border-[var(--app-negative)] bg-[var(--app-danger-soft)] p-3 text-sm text-[var(--app-negative)]"
        >
          <AlertCircle className="mt-0.5 shrink-0" size={16} />
          <span>{formError}</span>
        </div>
      )}

      <Form className="flex w-full flex-col gap-4" onSubmit={handleSubmit}>
        <label className="sr-only" htmlFor="email">Email address</label>
        <input
          required
          autoComplete="email"
          className="auth-input"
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
        <Button className="primary-button auth-submit" isDisabled={isLoading} type="submit">
          Next
          {isLoading ? (
            <Loader2 className="animate-spin" size={17} />
          ) : (
            <ArrowRight aria-hidden="true" size={18} />
          )}
        </Button>
      </Form>

      <p className="mt-6 text-center text-sm text-[var(--app-muted)]">
        {isSignUp ? "Already have an account?" : "Don't have an account?"}{" "}
        <Link
          className="font-semibold text-[var(--app-text)] hover:underline"
          to={isSignUp ? "/auth/login" : "/auth/signup"}
        >
          {isSignUp ? "Sign in" : "Sign up free"}
        </Link>
      </p>

      {isSignUp && (
        <p className="mt-4 text-center text-xs text-[var(--app-muted)]">
          We will send a one-time passcode to confirm your email address.
        </p>
      )}
    </AuthLayout>
  );
};

export default AuthPage;
