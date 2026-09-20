import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/useAuth";
import { oidcLogin } from "@/api/auth";
import { getErrorMessage } from "@/lib/error";
import AuthFormLayout from "@/components/AuthFormLayout";
import { Button } from "@/components/ui/button";

const OidcCallbackPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const auth = useAuth();

  const [requestError, setRequestError] = useState("");
  const started = useRef(false);

  const providerError = searchParams.get("error");
  const errorDescription = searchParams.get("error_description");
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const paramError = providerError
    ? t("oidcCallback.providerError", { error: errorDescription ?? providerError })
    : !code || !state
      ? t("oidcCallback.missingParams")
      : "";

  const error = paramError || requestError;

  useEffect(() => {
    if (paramError || !code || !state || started.current) return;
    started.current = true;

    oidcLogin(code, state).then(
      ({ data }) => {
        auth.login(data.token);
        navigate(data.forceChangePassword ? "/change-password" : "/dashboard", {
          replace: true,
        });
      },
      (err) => {
        setRequestError(getErrorMessage(err) ?? t("oidcCallback.failed"));
      },
    );
  }, [auth, code, navigate, paramError, state, t]);

  return (
    <AuthFormLayout
      title={t("oidcCallback.title")}
      description={t("oidcCallback.description")}
    >
      <div className="grid gap-4">
        {error ? (
          <>
            <p className="text-sm text-destructive text-center">{error}</p>
            <Button
              type="button"
              className="w-full"
              onClick={() => navigate("/login", { replace: true })}
            >
              {t("oidcCallback.backToLogin")}
            </Button>
          </>
        ) : (
          <p className="text-sm text-center text-muted-foreground">
            {t("oidcCallback.processing")}
          </p>
        )}
      </div>
    </AuthFormLayout>
  );
};

export default OidcCallbackPage;
