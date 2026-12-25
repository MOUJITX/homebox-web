import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  BanIcon,
  CheckIcon,
  CopyIcon,
  EyeIcon,
  KeyRoundIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  RefreshCwIcon,
  RotateCwIcon,
  ShieldAlertIcon,
  Trash2Icon,
} from "lucide-react";
import {
  createApiKey,
  deleteApiKey,
  enableApiKey,
  getApiKeys,
  getMcpAuditLogKeyOptions,
  getMcpAuditLogs,
  getMcpScopes,
  getOAuthTokens,
  renewApiKey,
  revokeApiKey,
  revokeOAuthToken,
  updateApiKey,
  type ApiKeyItem,
  type McpAuditLogItem,
  type McpAuditLogKeyOption,
  type McpScopeItem,
  type OAuthTokenItem,
} from "@/api/mcp";
import { getErrorMessage } from "@/lib/error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverPopup, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const formatDateTime = (value: string | null | undefined) => {
  if (!value) return "-";
  return value.replace("T", " ").slice(0, 19);
};

const formatJson = (raw: string | null | undefined) => {
  if (!raw) return "";
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
};

const McpConfigCard = () => {
  const { t } = useTranslation();

  // API Keys & OAuth state
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [oauthTokens, setOauthTokens] = useState<OAuthTokenItem[]>([]);
  const [scopes, setScopes] = useState<McpScopeItem[]>([]);
  const [loadingKeys, setLoadingKeys] = useState(true);
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);

  // Create / Edit Dialog state
  const [formOpen, setFormOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<ApiKeyItem | null>(null);
  const [keyName, setKeyName] = useState("");
  const [selectedScopes, setSelectedScopes] = useState<string[]>([]);
  const [expiresAt, setExpiresAt] = useState("");
  const [saving, setSaving] = useState(false);

  // Newly created plaintext key modal
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [renewConfirmId, setRenewConfirmId] = useState<number | null>(null);
  const [revokeConfirmId, setRevokeConfirmId] = useState<number | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  // Audit logs state
  const [logs, setLogs] = useState<McpAuditLogItem[]>([]);
  const [logKeyOptions, setLogKeyOptions] = useState<McpAuditLogKeyOption[]>(
    [],
  );
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsRefreshing, setLogsRefreshing] = useState(false);
  const [logPage, setLogPage] = useState(0);
  const [logTotalPages, setLogTotalPages] = useState(0);
  const [logApiKeyId, setLogApiKeyId] = useState("ALL");
  const [logModule, setLogModule] = useState("ALL");
  const [logAction, setLogAction] = useState("ALL");
  const [logStatus, setLogStatus] = useState("ALL");
  const [selectedLog, setSelectedLog] = useState<McpAuditLogItem | null>(null);

  const mcpEndpoint = `${window.location.origin}/mcp`;

  const fetchKeysAndScopes = useCallback(async () => {
    try {
      const [keysRes, scopesRes, oauthRes, keyOptionsRes] = await Promise.all([
        getApiKeys(),
        getMcpScopes(),
        getOAuthTokens(),
        getMcpAuditLogKeyOptions(),
      ]);
      setKeys(keysRes.data);
      setScopes(scopesRes.data);
      setOauthTokens(oauthRes.data);
      setLogKeyOptions(keyOptionsRes.data);
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("common.operationFailed"));
    } finally {
      setLoadingKeys(false);
    }
  }, [t]);

  const [busyAction, setBusyAction] = useState<string | null>(null);

  const handleRevokeOAuth = async (id: number) => {
    const key = `revokeOAuth:${id}`;
    if (busyAction) return;
    setBusyAction(key);
    try {
      await revokeOAuthToken(id);
      await fetchKeysAndScopes();
      toast.success(t("settings.mcp.oauthRevokeSuccess"));
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("common.operationFailed"));
    } finally {
      setBusyAction(null);
    }
  };

  const fetchAuditLogs = useCallback(async () => {
    setLogsRefreshing(true);
    try {
      const { data } = await getMcpAuditLogs({
        apiKeyId: logApiKeyId === "ALL" ? undefined : Number(logApiKeyId),
        module: logModule === "ALL" ? undefined : logModule,
        action: logAction === "ALL" ? undefined : logAction,
        status: logStatus === "ALL" ? undefined : logStatus,
        page: logPage,
        size: 15,
      });
      setLogs(data.content);
      setLogTotalPages(data.totalPages);
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("common.operationFailed"));
    } finally {
      setLogsLoading(false);
      setLogsRefreshing(false);
    }
  }, [logAction, logApiKeyId, logModule, logPage, logStatus, t]);

  useEffect(() => {
    void fetchKeysAndScopes();
  }, [fetchKeysAndScopes]);

  useEffect(() => {
    void fetchAuditLogs();
  }, [fetchAuditLogs]);

  const groupedScopes = useMemo(() => {
    const map = new Map<string, McpScopeItem[]>();
    for (const s of scopes) {
      const list = map.get(s.module) ?? [];
      list.push(s);
      map.set(s.module, list);
    }
    return Array.from(map.entries());
  }, [scopes]);

  const openCreateDialog = () => {
    setEditingKey(null);
    setKeyName("");
    setSelectedScopes(
      scopes.filter((s) => s.defaultSelected).map((s) => s.code),
    );
    setExpiresAt("");
    setFormOpen(true);
  };

  const openEditDialog = (item: ApiKeyItem) => {
    setEditingKey(item);
    setKeyName(item.name);
    setSelectedScopes(item.scopes);
    setExpiresAt(item.expiresAt ? item.expiresAt.slice(0, 16) : "");
    setFormOpen(true);
  };

  const toggleScope = (code: string, checked: boolean) => {
    setSelectedScopes((prev) =>
      checked
        ? Array.from(new Set([...prev, code]))
        : prev.filter((item) => item !== code),
    );
  };

  const handleSaveKey = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!keyName.trim() || saving) return;
    setSaving(true);
    try {
      const normalizedExpires = expiresAt ? `${expiresAt}:00` : null;
      if (editingKey) {
        await updateApiKey(editingKey.id, {
          name: keyName.trim(),
          scopes: selectedScopes,
          expiresAt: normalizedExpires,
          clearExpiresAt: !expiresAt,
        });
        await fetchKeysAndScopes();
        toast.success(t("settings.mcp.updateSuccess"));
        setFormOpen(false);
      } else {
        const { data } = await createApiKey({
          name: keyName.trim(),
          scopes: selectedScopes,
          expiresAt: normalizedExpires,
        });
        await fetchKeysAndScopes();
        toast.success(t("settings.mcp.createSuccess"));
        setFormOpen(false);
        setRevealedKey(data.plainTextKey);
        setCopiedKey(false);
      }
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("common.operationFailed"));
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async (item: ApiKeyItem) => {
    const key = `revoke:${item.id}`;
    if (busyAction) return;
    setBusyAction(key);
    try {
      await revokeApiKey(item.id);
      await fetchKeysAndScopes();
      setRevokeConfirmId(null);
      toast.success(t("settings.mcp.revokeSuccess"));
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("common.operationFailed"));
    } finally {
      setBusyAction(null);
    }
  };

  const handleEnable = async (item: ApiKeyItem) => {
    const key = `enable:${item.id}`;
    if (busyAction) return;
    setBusyAction(key);
    try {
      await enableApiKey(item.id);
      await fetchKeysAndScopes();
      toast.success(t("settings.mcp.enableSuccess"));
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("common.operationFailed"));
    } finally {
      setBusyAction(null);
    }
  };

  const handleRenew = async (item: ApiKeyItem) => {
    const key = `renew:${item.id}`;
    if (busyAction) return;
    setBusyAction(key);
    try {
      const { data } = await renewApiKey(item.id);
      await fetchKeysAndScopes();
      setRenewConfirmId(null);
      toast.success(t("settings.mcp.renewSuccess"));
      setRevealedKey(data.plainTextKey);
      setCopiedKey(false);
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("common.operationFailed"));
    } finally {
      setBusyAction(null);
    }
  };

  const handleDelete = async (item: ApiKeyItem) => {
    const key = `delete:${item.id}`;
    if (busyAction) return;
    setBusyAction(key);
    try {
      await deleteApiKey(item.id);
      await fetchKeysAndScopes();
      setDeleteConfirmId(null);
      toast.success(t("settings.mcp.deleteSuccess"));
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("common.operationFailed"));
    } finally {
      setBusyAction(null);
    }
  };

  const copyText = async (text: string, onCopied: () => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onCopied();
      toast.success(t("settings.mcp.copied"));
    } catch {
      toast.error(t("common.operationFailed"));
    }
  };

  return (
    <div className="grid gap-6">
      {/* MCP Endpoint Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRoundIcon className="size-4" />
            {t("settings.mcp.endpointTitle")}
          </CardTitle>
          <CardDescription>
            {t("settings.mcp.endpointDescription")}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div className="flex items-center gap-2">
            <Input value={mcpEndpoint} readOnly className="font-mono text-xs" />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                void copyText(mcpEndpoint, () => {
                  setCopiedEndpoint(true);
                  setTimeout(() => setCopiedEndpoint(false), 2000);
                })
              }
            >
              {copiedEndpoint ? (
                <CheckIcon className="size-4" />
              ) : (
                <CopyIcon className="size-4" />
              )}
              {t("settings.mcp.copy")}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {t("settings.mcp.endpointHint")}
          </p>
        </CardContent>
      </Card>

      {/* API Keys Card */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>{t("settings.mcp.keysTitle")}</CardTitle>
            <CardDescription>
              {t("settings.mcp.keysDescription")}
            </CardDescription>
          </div>
          <Button type="button" size="sm" onClick={openCreateDialog}>
            <PlusIcon className="size-4" />
            {t("settings.mcp.createKey")}
          </Button>
        </CardHeader>
        <CardContent>
          {loadingKeys ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t("common.loading")}
            </p>
          ) : keys.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t("settings.mcp.noKeys")}
            </p>
          ) : (
            <div className="grid gap-3">
              {keys.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="grid gap-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-sm">{item.name}</span>
                      <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
                        {item.keyPrefix}...
                      </code>
                      {item.revoked ? (
                        <Badge variant="destructive">
                          {t("settings.mcp.statusRevoked")}
                        </Badge>
                      ) : item.expired ? (
                        <Badge variant="secondary">
                          {t("settings.mcp.statusExpired")}
                        </Badge>
                      ) : (
                        <Badge variant="default">
                          {t("settings.mcp.statusActive")}
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>
                        {t("settings.mcp.lastUsed")}:{" "}
                        {formatDateTime(item.lastUsedAt)}
                        {item.lastUsedIp ? ` (${item.lastUsedIp})` : ""}
                      </span>
                      <span>
                        {t("settings.mcp.expiresAt")}:{" "}
                        {item.expiresAt
                          ? formatDateTime(item.expiresAt)
                          : t("settings.mcp.neverExpires")}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Popover
                      open={renewConfirmId === item.id}
                      onOpenChange={(open) =>
                        setRenewConfirmId(open ? item.id : null)
                      }
                    >
                      <PopoverTrigger
                        render={
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            title={t("settings.mcp.renew")}
                          />
                        }
                      >
                        <RotateCwIcon className="size-3.5" />
                      </PopoverTrigger>
                      <PopoverPopup className="w-64">
                        <p className="text-xs text-muted-foreground">
                          {t("settings.mcp.renewConfirm")}
                        </p>
                        <div className="mt-3 flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setRenewConfirmId(null)}
                          >
                            {t("common.cancel")}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            loading={busyAction === `renew:${item.id}`}
                            disabled={busyAction !== null}
                            onClick={() => void handleRenew(item)}
                          >
                            {t("common.confirm")}
                          </Button>
                        </div>
                      </PopoverPopup>
                    </Popover>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyAction !== null}
                      onClick={() => openEditDialog(item)}
                      title={t("common.edit")}
                    >
                      <PencilIcon className="size-3.5" />
                    </Button>
                    {item.revoked ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        loading={busyAction === `enable:${item.id}`}
                        disabled={busyAction !== null}
                        onClick={() => void handleEnable(item)}
                        title={t("settings.mcp.enable")}
                      >
                        <PlayIcon className="size-3.5" />
                      </Button>
                    ) : (
                      <Popover
                        open={revokeConfirmId === item.id}
                        onOpenChange={(open) =>
                          setRevokeConfirmId(open ? item.id : null)
                        }
                      >
                        <PopoverTrigger
                          render={
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={busyAction !== null}
                              title={t("settings.mcp.revoke")}
                            />
                          }
                        >
                          <BanIcon className="size-3.5" />
                        </PopoverTrigger>
                        <PopoverPopup className="w-64">
                          <p className="text-xs text-muted-foreground">
                            {t("settings.mcp.revokeConfirm")}
                          </p>
                          <div className="mt-3 flex justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={busyAction !== null}
                              onClick={() => setRevokeConfirmId(null)}
                            >
                              {t("common.cancel")}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              loading={busyAction === `revoke:${item.id}`}
                              disabled={busyAction !== null}
                              onClick={() => void handleRevoke(item)}
                            >
                              {t("common.confirm")}
                            </Button>
                          </div>
                        </PopoverPopup>
                      </Popover>
                    )}
                    <Popover
                      open={deleteConfirmId === item.id}
                      onOpenChange={(open) =>
                        setDeleteConfirmId(open ? item.id : null)
                      }
                    >
                      <PopoverTrigger
                        render={
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={busyAction !== null}
                            title={t("common.delete")}
                          />
                        }
                      >
                        <Trash2Icon className="size-3.5 text-destructive" />
                      </PopoverTrigger>
                      <PopoverPopup className="w-64">
                        <p className="text-xs text-muted-foreground">
                          {t("settings.mcp.deleteConfirm")}
                        </p>
                        <div className="mt-3 flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={busyAction !== null}
                            onClick={() => setDeleteConfirmId(null)}
                          >
                            {t("common.cancel")}
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            loading={busyAction === `delete:${item.id}`}
                            disabled={busyAction !== null}
                            onClick={() => void handleDelete(item)}
                          >
                            {t("common.delete")}
                          </Button>
                        </div>
                      </PopoverPopup>
                    </Popover>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Authorized OAuth Applications Card */}
      <Card>
        <CardHeader>
          <CardTitle>{t("settings.mcp.oauthAppsTitle")}</CardTitle>
          <CardDescription>
            {t("settings.mcp.oauthAppsDescription")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loadingKeys ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              {t("common.loading")}
            </p>
          ) : oauthTokens.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              {t("settings.mcp.noOAuthApps")}
            </p>
          ) : (
            <div className="grid gap-3">
              {oauthTokens.map((tok) => (
                <div
                  key={tok.id}
                  className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="grid gap-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-sm">
                        {tok.clientName}
                      </span>
                      {tok.revoked ? (
                        <Badge variant="destructive">
                          {t("settings.mcp.statusRevoked")}
                        </Badge>
                      ) : tok.expired ? (
                        <Badge variant="secondary">
                          {t("settings.mcp.statusExpired")}
                        </Badge>
                      ) : (
                        <Badge variant="default">
                          {t("settings.mcp.statusActive")}
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {tok.scopes.map((sc) => (
                        <Badge
                          key={sc}
                          variant={
                            sc.startsWith("medical:")
                              ? "destructive"
                              : "outline"
                          }
                          className="text-[11px]"
                        >
                          {sc}
                        </Badge>
                      ))}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {t("settings.mcp.lastUsed")}:{" "}
                      {formatDateTime(tok.lastUsedAt)}
                    </div>
                  </div>
                  {!tok.revoked && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      loading={busyAction === `revokeOAuth:${tok.id}`}
                      disabled={busyAction !== null}
                      onClick={() => void handleRevokeOAuth(tok.id)}
                    >
                      <BanIcon className="size-3.5" />
                      {t("settings.mcp.revoke")}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Audit Logs Card */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>{t("settings.mcp.auditTitle")}</CardTitle>
            <CardDescription>
              {t("settings.mcp.auditDescription")}
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={logsRefreshing}
            onClick={() => void fetchAuditLogs()}
          >
            <RefreshCwIcon
              className={`size-3.5 ${logsRefreshing ? "animate-spin" : ""}`}
            />
            {t("settings.mcp.refresh")}
          </Button>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap gap-2">
            <Select
              value={logApiKeyId}
              onValueChange={(val) => {
                setLogApiKeyId(val ?? "ALL");
                setLogPage(0);
              }}
            >
              <SelectTrigger className="w-44">
                <SelectValue>
                  {(() => {
                    if (logApiKeyId === "ALL") {
                      return t("settings.mcp.allKeys");
                    }
                    const matched = logKeyOptions.find(
                      (k) => String(k.apiKeyId) === logApiKeyId,
                    );
                    if (!matched) return logApiKeyId;
                    return matched.deleted
                      ? `${matched.name} (${t("settings.mcp.keyDeleted")})`
                      : matched.name;
                  })()}
                </SelectValue>
              </SelectTrigger>
              <SelectPopup>
                <SelectItem value="ALL">{t("settings.mcp.allKeys")}</SelectItem>
                {logKeyOptions.map((k) => (
                  <SelectItem key={k.apiKeyId} value={String(k.apiKeyId)}>
                    {k.deleted ? (
                      <span className="text-muted-foreground">
                        {k.name} ({t("settings.mcp.keyDeleted")})
                      </span>
                    ) : (
                      k.name
                    )}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>

            <Select
              value={logModule}
              onValueChange={(val) => {
                setLogModule(val ?? "ALL");
                setLogPage(0);
              }}
            >
              <SelectTrigger className="w-36">
                <SelectValue>
                  {logModule === "ALL"
                    ? t("settings.mcp.allModules")
                    : logModule}
                </SelectValue>
              </SelectTrigger>
              <SelectPopup>
                <SelectItem value="ALL">
                  {t("settings.mcp.allModules")}
                </SelectItem>
                {[
                  "search",
                  "dashboard",
                  "trips",
                  "invoices",
                  "assets",
                  "subscriptions",
                  "goods",
                  "books",
                  "documents",
                  "medical",
                  "notifications",
                  "files",
                ].map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>

            <Select
              value={logAction}
              onValueChange={(val) => {
                setLogAction(val ?? "ALL");
                setLogPage(0);
              }}
            >
              <SelectTrigger className="w-36">
                <SelectValue>
                  {logAction === "ALL"
                    ? t("settings.mcp.allActions")
                    : logAction}
                </SelectValue>
              </SelectTrigger>
              <SelectPopup>
                <SelectItem value="ALL">
                  {t("settings.mcp.allActions")}
                </SelectItem>
                <SelectItem value="READ">READ</SelectItem>
                <SelectItem value="CREATE">CREATE</SelectItem>
                <SelectItem value="UPDATE">UPDATE</SelectItem>
                <SelectItem value="PREPARE_DELETE">PREPARE_DELETE</SelectItem>
                <SelectItem value="CONFIRM_DELETE">CONFIRM_DELETE</SelectItem>
                <SelectItem value="UPLOAD">UPLOAD</SelectItem>
              </SelectPopup>
            </Select>

            <Select
              value={logStatus}
              onValueChange={(val) => {
                setLogStatus(val ?? "ALL");
                setLogPage(0);
              }}
            >
              <SelectTrigger className="w-32">
                <SelectValue>
                  {logStatus === "ALL"
                    ? t("settings.mcp.allStatuses")
                    : logStatus}
                </SelectValue>
              </SelectTrigger>
              <SelectPopup>
                <SelectItem value="ALL">
                  {t("settings.mcp.allStatuses")}
                </SelectItem>
                <SelectItem value="SUCCESS">SUCCESS</SelectItem>
                <SelectItem value="DENIED">DENIED</SelectItem>
                <SelectItem value="ERROR">ERROR</SelectItem>
              </SelectPopup>
            </Select>
          </div>

          {logsLoading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t("common.loading")}
            </p>
          ) : logs.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t("settings.mcp.noAuditLogs")}
            </p>
          ) : (
            <>
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("settings.mcp.colTime")}</TableHead>
                      <TableHead>{t("settings.mcp.colKey")}</TableHead>
                      <TableHead>{t("settings.mcp.colTool")}</TableHead>
                      <TableHead>{t("settings.mcp.colAction")}</TableHead>
                      <TableHead>{t("settings.mcp.colStatus")}</TableHead>
                      <TableHead className="text-right">
                        {t("common.actions")}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {logs.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="whitespace-nowrap text-xs">
                          {formatDateTime(entry.createdAt)}
                        </TableCell>
                        <TableCell className="text-xs">
                          {entry.apiKeyName ?? entry.username ?? "-"}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {entry.toolName}
                          {entry.targetId ? ` #${entry.targetId}` : ""}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[11px]">
                            {entry.action}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              entry.status === "SUCCESS"
                                ? "default"
                                : "destructive"
                            }
                            className="text-[11px]"
                          >
                            {entry.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedLog(entry)}
                          >
                            <EyeIcon className="size-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {logTotalPages > 1 && (
                <div className="flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={logPage <= 0}
                    onClick={() => setLogPage((p) => Math.max(0, p - 1))}
                  >
                    {t("common.previous")}
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {logPage + 1} / {logTotalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={logPage + 1 >= logTotalPages}
                    onClick={() => setLogPage((p) => p + 1)}
                  >
                    {t("common.next")}
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit API Key Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingKey
                ? t("settings.mcp.editKeyTitle")
                : t("settings.mcp.createKeyTitle")}
            </DialogTitle>
            <DialogDescription>
              {t("settings.mcp.keyFormDescription")}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveKey} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="mcp-key-name">{t("settings.mcp.keyName")}</Label>
              <Input
                id="mcp-key-name"
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                placeholder={t("settings.mcp.keyNamePlaceholder")}
                required
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="mcp-key-expires">
                {t("settings.mcp.expiresAt")}
              </Label>
              <Input
                id="mcp-key-expires"
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                {t("settings.mcp.expiresHint")}
              </p>
            </div>

            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label>{t("settings.mcp.scopes")}</Label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-xs"
                    onClick={() =>
                      setSelectedScopes(
                        scopes
                          .filter((s) => s.defaultSelected)
                          .map((s) => s.code),
                      )
                    }
                  >
                    {t("settings.mcp.presetReadOnly")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-xs"
                    onClick={() => setSelectedScopes(scopes.map((s) => s.code))}
                  >
                    {t("settings.mcp.selectAll")}
                  </Button>
                </div>
              </div>
              <div className="grid gap-2 rounded-md border p-3 max-h-64 overflow-y-auto">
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

            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" />}>
                {t("common.cancel")}
              </DialogClose>
              <Button type="submit" disabled={saving}>
                {saving ? t("common.saving") : t("common.save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* One-time Plaintext API Key Reveal Dialog */}
      <Dialog
        open={Boolean(revealedKey)}
        onOpenChange={(open) => {
          if (!open) setRevealedKey(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("settings.mcp.revealTitle")}</DialogTitle>
            <DialogDescription>
              {t("settings.mcp.revealDescription")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2">
            <Input
              value={revealedKey ?? ""}
              readOnly
              className="font-mono text-xs"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                revealedKey &&
                void copyText(revealedKey, () => setCopiedKey(true))
              }
            >
              {copiedKey ? (
                <CheckIcon className="size-4" />
              ) : (
                <CopyIcon className="size-4" />
              )}
              {t("settings.mcp.copy")}
            </Button>
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setRevealedKey(null)}>
              {t("common.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Audit Log Detail Snapshot Dialog */}
      <Dialog
        open={Boolean(selectedLog)}
        onOpenChange={(open) => {
          if (!open) setSelectedLog(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {selectedLog?.toolName} ({selectedLog?.action})
            </DialogTitle>
            <DialogDescription>
              {formatDateTime(selectedLog?.createdAt)} ·{" "}
              {selectedLog?.apiKeyName ?? selectedLog?.username} ·{" "}
              {selectedLog?.durationMs ?? 0}ms
            </DialogDescription>
          </DialogHeader>
          {selectedLog && (
            <div className="grid gap-3 text-xs">
              {selectedLog.errorMessage && (
                <div className="rounded-md bg-destructive/10 p-3 text-destructive">
                  {selectedLog.errorMessage}
                </div>
              )}
              {selectedLog.requestSummary && (
                <div>
                  <p className="mb-1 font-medium text-muted-foreground">
                    {t("settings.mcp.requestSummary")}
                  </p>
                  <pre className="overflow-x-auto rounded-md bg-muted p-3 whitespace-pre-wrap break-all">
                    {formatJson(selectedLog.requestSummary)}
                  </pre>
                </div>
              )}
              {selectedLog.beforeSnapshot && (
                <div>
                  <p className="mb-1 font-medium text-muted-foreground">
                    {t("settings.mcp.beforeSnapshot")}
                  </p>
                  <pre className="overflow-x-auto rounded-md bg-muted p-3 whitespace-pre-wrap break-all">
                    {formatJson(selectedLog.beforeSnapshot)}
                  </pre>
                </div>
              )}
              {selectedLog.afterSnapshot && (
                <div>
                  <p className="mb-1 font-medium text-muted-foreground">
                    {t("settings.mcp.afterSnapshot")}
                  </p>
                  <pre className="overflow-x-auto rounded-md bg-muted p-3 whitespace-pre-wrap break-all">
                    {formatJson(selectedLog.afterSnapshot)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default McpConfigCard;
