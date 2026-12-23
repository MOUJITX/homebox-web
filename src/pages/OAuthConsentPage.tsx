import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ShieldAlertIcon, ShieldCheckIcon } from "lucide-react";
import {
  approveOAuthAuthorization,
  getMcpScopes,
  getOAuthClientInfo,
  type McpScopeItem,
  type OAuthClientInfo,
} from "@/api/mcp";
import { getErrorMessage } from "@/lib/error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";

const OAuthConsentPage = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();

  const clientId = searchParams.get("client_id") ?? "";
  const redirectUri = searchParams.get("redirect_uri") ?? "";
  const codeChallenge = searchParams.get("code_challenge") ?? "";
  const codeChallengeMethod =
    searchParams.get("code_challenge_method") ?? "S256";
  const state = searchParams.get("state") ?? undefined;
  const requestedScopeStr = searchParams.get("scope") ?? "";

  const [clientInfo, setClientInfo] = useState<OAuthClientInfo | null>(null);
  const [scopes, setScopes] = useState<McpScopeItem[]>([]);
  const [selectedScopes, setSelectedScopes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      if (!clientId || !redirectUri || !codeChallenge) {
        setError(t("settings.mcp.oauthInvalidParams"));
        setLoading(false);
        return;
      }
      try {
        const [infoRes, scopesRes] = await Promise.all([
          getOAuthClientInfo(clientId, redirectUri),
          getMcpScopes(),
        ]);
        setClientInfo(infoRes.data);
        setScopes(scopesRes.data);

        const requested = requestedScopeStr
          .split(/\s+/)
          .map((s) => s.trim())
          .filter(Boolean);
        const validCodes = new Set(scopesRes.data.map((s) => s.code));
        const matched = requested.filter((r) => validCodes.has(r));
        setSelectedScopes(
          matched.length > 0
            ? matched
            : scopesRes.data
                .filter((s) => s.defaultSelected)
                .map((s) => s.code),
        );
      } catch (err) {
        setError(getErrorMessage(err) ?? t("settings.mcp.oauthInvalidParams"));
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [clientId, codeChallenge, redirectUri, requestedScopeStr, t]);

  const groupedScopes = useMemo(() => {
    const map = new Map<string, McpScopeItem[]>();
    for (const s of scopes) {
      const list = map.get(s.module) ?? [];
      list.push(s);
      map.set(s.module, list);
    }
    return Array.from(map.entries());
  }, [scopes]);

  const toggleScope = (code: string, checked: boolean) => {
    setSelectedScopes((prev) =>
      checked
        ? Array.from(new Set([...prev, code]))
        : prev.filter((item) => item !== code),
    );
  };

  const handleApprove = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const { data } = await approveOAuthAuthorization({
        clientId,
        redirectUri,
        codeChallenge,
        codeChallengeMethod,
        state,
        scopes: selectedScopes,
      });
      window.location.href = data.redirectUrl;
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("common.operationFailed"));
      setSubmitting(false);
    }
  };

  const handleDeny = () => {
    if (!redirectUri) {
      window.close();
      return;
    }
    const url = new URL(redirectUri);
    url.searchParams.set("error", "access_denied");
    if (state) url.searchParams.set("state", state);
    window.location.href = url.toString();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheckIcon className="size-5 text-primary" />
            {t("settings.mcp.oauthConsentTitle")}
          </CardTitle>
          <CardDescription>
            {clientInfo
              ? t("settings.mcp.oauthConsentDescription", {
                  clientName: clientInfo.clientName,
                })
              : t("settings.mcp.oauthConsentLoading")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t("common.loading")}
            </p>
          ) : error ? (
            <p className="py-4 text-center text-sm text-destructive">{error}</p>
          ) : (
            <div className="grid gap-3">
              <div className="rounded-md bg-muted/60 p-3 text-xs text-muted-foreground">
                <div>
                  <strong>{t("settings.mcp.oauthClient")}:</strong>{" "}
                  {clientInfo?.clientName}
                </div>
                <div className="mt-1 break-all">
                  <strong>Redirect URI:</strong> {clientInfo?.redirectUri}
                </div>
              </div>
              <div className="grid gap-2 rounded-md border p-3 max-h-72 overflow-y-auto">
                {groupedScopes.map(([mod, modScopes]) => {
                  const isSensitive = modScopes.some((s) => s.sensitive);
                  return (
                    <div
                      key={mod}
                      className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 last:border-b-0 last:pb-0"
                    >
                      <div className="flex items-center gap-1.5 text-sm font-medium min-w-28">
                        <span>{mod}</span>
                        {isSensitive && (
                          <Badge
                            variant="destructive"
                            className="text-[10px] px-1 py-0"
                          >
                            <ShieldAlertIcon className="mr-0.5 size-2.5" />
                            {t("settings.mcp.sensitive")}
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        {modScopes.map((sc) => (
                          <label
                            key={sc.code}
                            className="flex items-center gap-1.5 text-xs cursor-pointer"
                          >
                            <Checkbox
                              checked={selectedScopes.includes(sc.code)}
                              onCheckedChange={(checked) =>
                                toggleScope(sc.code, Boolean(checked))
                              }
                            />
                            <span>{sc.action}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
        {!loading && !error && (
          <CardFooter className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleDeny}
              disabled={submitting}
            >
              {t("settings.mcp.oauthDeny")}
            </Button>
            <Button
              type="button"
              onClick={() => void handleApprove()}
              disabled={submitting || selectedScopes.length === 0}
            >
              {submitting ? t("common.saving") : t("settings.mcp.oauthApprove")}
            </Button>
          </CardFooter>
        )}
      </Card>
    </div>
  );
};

export default OAuthConsentPage;
