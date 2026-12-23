import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  getSystemConfigGroup,
  saveSystemConfigGroup,
  testOidcConnection,
} from "@/api/systemConfig";
import { getErrorMessage } from "@/lib/error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import MaskedInput from "@/components/settings/MaskedInput";

interface TextFieldProps {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
  readonly sensitive?: boolean;
}

const TextField = ({
  id,
  label,
  value,
  onChange,
  placeholder,
  sensitive,
}: TextFieldProps) => (
  <div className="grid gap-2">
    <Label htmlFor={id}>{label}</Label>
    {sensitive ? (
      <MaskedInput
        id={id}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        sensitive
      />
    ) : (
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    )}
  </div>
);

const OidcConfigCard = () => {
  const { t } = useTranslation();
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  const fetchConfig = useCallback(async () => {
    try {
      const { data } = await getSystemConfigGroup("oidc");
      const next: Record<string, string> = {};
      for (const item of data.items) {
        next[item.key] = item.value;
      }
      setValues(next);
    } catch {
      // handled by interceptor
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchConfig();
  }, [fetchConfig]);

  const setValue = (key: string) => (value: string) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const handleSave = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await saveSystemConfigGroup("oidc", values);
      toast.success(t("settings.saveSuccess"));
      await fetchConfig();
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("settings.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (testing) return;
    setTesting(true);
    try {
      const { data } = await testOidcConnection({
        "oidc.issuer": values["oidc.issuer"] ?? "",
      });
      if (data.success) {
        toast.success(t("settings.oidc.testSuccess"));
      } else {
        toast.error(t("settings.oidc.testFailed", { message: data.message }));
      }
    } catch (err) {
      toast.error(
        t("settings.oidc.testFailed", {
          message: getErrorMessage(err) ?? "",
        }),
      );
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          {t("common.loading")}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("settings.oidc.title")}</CardTitle>
        <CardDescription>{t("settings.oidc.description")}</CardDescription>
      </CardHeader>
      <form onSubmit={handleSave} className="flex flex-col gap-4">
        <CardContent className="grid gap-4">
          <div className="grid gap-2">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="oidc-enabled"
                  checked={values["oidc.enabled"] === "true"}
                  onCheckedChange={(checked) =>
                    setValue("oidc.enabled")(
                      checked === true ? "true" : "false",
                    )
                  }
                />
                <Label htmlFor="oidc-enabled" className="cursor-pointer">
                  {t("settings.oidc.fields.enabled")}
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="oidc-disable-password-login"
                  checked={values["oidc.disable-password-login"] === "true"}
                  onCheckedChange={(checked) =>
                    setValue("oidc.disable-password-login")(
                      checked === true ? "true" : "false",
                    )
                  }
                  disabled={values["oidc.enabled"] !== "true"}
                />
                <Label
                  htmlFor="oidc-disable-password-login"
                  className="cursor-pointer"
                >
                  {t("settings.oidc.fields.disablePasswordLogin")}
                </Label>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("settings.oidc.disablePasswordLoginHint")}
            </p>
          </div>

          <TextField
            id="oidc-issuer"
            label={t("settings.oidc.fields.issuer")}
            value={values["oidc.issuer"] ?? ""}
            onChange={setValue("oidc.issuer")}
            placeholder={t("settings.oidc.placeholders.issuer")}
          />
          <TextField
            id="oidc-client-id"
            label={t("settings.oidc.fields.clientId")}
            value={values["oidc.client-id"] ?? ""}
            onChange={setValue("oidc.client-id")}
            placeholder={t("settings.oidc.placeholders.clientId")}
          />
          <TextField
            id="oidc-client-secret"
            label={t("settings.oidc.fields.clientSecret")}
            value={values["oidc.client-secret"] ?? ""}
            onChange={setValue("oidc.client-secret")}
            placeholder={t("settings.oidc.placeholders.clientSecret")}
            sensitive
          />
          <TextField
            id="oidc-redirect-uri"
            label={t("settings.oidc.fields.redirectUri")}
            value={values["oidc.redirect-uri"] ?? ""}
            onChange={setValue("oidc.redirect-uri")}
            placeholder={t("settings.oidc.placeholders.redirectUri")}
          />
          <TextField
            id="oidc-app-redirect-uri"
            label={t("settings.oidc.fields.appRedirectUri")}
            value={values["oidc.app-redirect-uri"] ?? ""}
            onChange={setValue("oidc.app-redirect-uri")}
            placeholder={t("settings.oidc.placeholders.appRedirectUri")}
          />
          <TextField
            id="oidc-scopes"
            label={t("settings.oidc.fields.scopes")}
            value={values["oidc.scopes"] ?? ""}
            onChange={setValue("oidc.scopes")}
            placeholder={t("settings.oidc.placeholders.scopes")}
          />
          <TextField
            id="oidc-username-claim"
            label={t("settings.oidc.fields.usernameClaim")}
            value={values["oidc.username-claim"] ?? ""}
            onChange={setValue("oidc.username-claim")}
            placeholder={t("settings.oidc.placeholders.usernameClaim")}
          />

          <div className="flex items-center gap-2">
            <Checkbox
              id="oidc-auto-create-user"
              checked={values["oidc.auto-create-user"] === "true"}
              onCheckedChange={(checked) =>
                setValue("oidc.auto-create-user")(
                  checked === true ? "true" : "false",
                )
              }
            />
            <Label htmlFor="oidc-auto-create-user" className="cursor-pointer">
              {t("settings.oidc.fields.autoCreateUser")}
            </Label>
          </div>
          <TextField
            id="oidc-default-role"
            label={t("settings.oidc.fields.defaultRole")}
            value={values["oidc.default-role"] ?? ""}
            onChange={setValue("oidc.default-role")}
            placeholder={t("settings.oidc.placeholders.defaultRole")}
          />
          <p className="text-xs text-muted-foreground">
            {t("settings.oidc.hint")}
          </p>
        </CardContent>
        <CardFooter className="gap-2">
          <Button type="submit" disabled={saving}>
            {saving ? t("common.saving") : t("common.save")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleTest}
            disabled={testing}
          >
            {testing ? t("common.loading") : t("common.testConnection")}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
};

export default OidcConfigCard;
