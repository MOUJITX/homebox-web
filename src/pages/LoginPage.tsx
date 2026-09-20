import { useEffect, useState, type SubmitEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/useAuth";
import { getOidcAuthorizeUrl, getOidcConfig, login } from "@/api/auth";
import AuthFormLayout from "@/components/AuthFormLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const LoginPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const auth = useAuth();

  const successMessage = (location.state as { message?: string })?.message;

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [oidcEnabled, setOidcEnabled] = useState(false);
  const [passwordLoginEnabled, setPasswordLoginEnabled] = useState(true);
  const [oidcLoading, setOidcLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getOidcConfig().then(
      (res) => {
        if (cancelled) return;
        setOidcEnabled(res.data.enabled);
        setPasswordLoginEnabled(res.data.passwordLoginEnabled);
      },
      () => {
        // OIDC is optional, ignore discovery failures here
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);

    try {
      const { data } = await login({ username, password });
      auth.login(data.token);

      if (data.forceChangePassword) {
        navigate("/change-password", { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }
    } catch {
      setError(t("login.error"));
    } finally {
      setLoading(false);
    }
  };

  const handleOidcLogin = async () => {
    if (oidcLoading) return;
    setError("");
    setOidcLoading(true);
    try {
      const { data } = await getOidcAuthorizeUrl();
      window.location.href = data.authorizeUrl;
    } catch {
      setOidcLoading(false);
      setError(t("login.oidcError"));
    }
  };

  const showDivider = passwordLoginEnabled && oidcEnabled;

  return (
    <AuthFormLayout
      title={t("login.title")}
      description={t("login.description")}
    >
      <form onSubmit={handleSubmit} className="grid gap-4">
        {successMessage && (
          <p className="text-sm text-center text-muted-foreground">
            {successMessage}
          </p>
        )}
        {passwordLoginEnabled && (
          <>
            <div className="grid gap-2">
              <Label htmlFor="username">{t("login.username")}</Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={t("login.usernamePlaceholder")}
                required
                autoFocus
                autoComplete="username"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="password">{t("login.password")}</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("login.passwordPlaceholder")}
                required
                autoComplete="current-password"
              />
            </div>
          </>
        )}
        {error && (
          <p className="text-sm text-destructive text-center">{error}</p>
        )}
        {passwordLoginEnabled && (
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? t("login.submitting") : t("login.submit")}
          </Button>
        )}
        {showDivider && (
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">
                {t("login.or")}
              </span>
            </div>
          </div>
        )}
        {oidcEnabled && (
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={handleOidcLogin}
            disabled={oidcLoading}
          >
            {oidcLoading ? t("login.oidcRedirecting") : t("login.oidcButton")}
          </Button>
        )}
        {!passwordLoginEnabled && oidcEnabled && (
          <p className="text-xs text-center text-muted-foreground">
            {t("login.passwordDisabled")}
          </p>
        )}
        {!passwordLoginEnabled && !oidcEnabled && (
          <p className="text-sm text-destructive text-center">
            {t("login.noLoginMethod")}
          </p>
        )}
      </form>
    </AuthFormLayout>
  );
};

export default LoginPage;
