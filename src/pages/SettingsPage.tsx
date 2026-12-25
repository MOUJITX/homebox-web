import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  getSystemConfigGroup,
  saveSystemConfigGroup,
  testQiniuConnection,
  testAiConnection,
  testDoubanConnection,
  type SystemConfigItem,
  type AiModel,
} from "@/api/systemConfig";
import { getErrorMessage } from "@/lib/error";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectPopup,
  SelectItem,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { PencilIcon, PlusIcon } from "lucide-react";
import MaskedInput from "@/components/settings/MaskedInput";
import AiModelsDialog from "@/components/settings/AiModelsDialog";
import AiPromptDialog from "@/components/settings/AiPromptDialog";
import NotificationConfigCard from "@/components/settings/NotificationConfigCard";
import ElasticsearchConfigCard from "@/components/settings/ElasticsearchConfigCard";
import OidcConfigCard from "@/components/settings/OidcConfigCard";
import VersionInfoCard from "@/components/settings/VersionInfoCard";
import McpConfigCard from "@/components/settings/McpConfigCard";

interface ConfigGroupCardProps {
  readonly group: string;
  readonly title: string;
  readonly description: string;
  readonly onTest: () => Promise<void>;
  readonly testLabel: string;
  readonly fieldLabels: Record<string, string>;
  readonly fieldPlaceholders: Record<string, string>;
  readonly textareaKeys?: readonly string[];
}

const ConfigGroupCard = ({
  group,
  title,
  description,
  onTest,
  testLabel,
  fieldLabels,
  fieldPlaceholders,
  textareaKeys,
}: ConfigGroupCardProps) => {
  const { t } = useTranslation();
  const [items, setItems] = useState<SystemConfigItem[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchConfig = useCallback(async () => {
    try {
      const { data } = await getSystemConfigGroup(group);
      setItems(data.items);
      const values: Record<string, string> = {};
      for (const item of data.items) {
        values[item.key] = item.value;
      }
      setFormValues(values);
    } catch {
      // handled by interceptor
    } finally {
      setLoading(false);
    }
  }, [group]);

  useEffect(() => {
    void fetchConfig();
  }, [fetchConfig]);

  const handleFieldChange = (key: string, value: string) => {
    setFormValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await saveSystemConfigGroup(group, formValues);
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
      await onTest();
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
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <form onSubmit={handleSave} className="flex flex-col gap-4">
        <CardContent className="grid gap-4">
          {items.map((item) => (
            <div key={item.key} className="grid gap-2">
              <Label htmlFor={`config-${item.key}`}>
                {fieldLabels[item.key] ?? item.description ?? item.key}
              </Label>
              {textareaKeys?.includes(item.key) ? (
                <textarea
                  id={`config-${item.key}`}
                  value={formValues[item.key] ?? ""}
                  onChange={(e) => handleFieldChange(item.key, e.target.value)}
                  placeholder={fieldPlaceholders[item.key]}
                  rows={6}
                  className="flex min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                />
              ) : (
                <MaskedInput
                  id={`config-${item.key}`}
                  value={formValues[item.key] ?? ""}
                  onChange={(v) => handleFieldChange(item.key, v)}
                  placeholder={fieldPlaceholders[item.key]}
                  sensitive={item.sensitive}
                />
              )}
            </div>
          ))}
        </CardContent>
        <CardFooter className="gap-2">
          <Button type="submit" loading={saving}>
            {saving ? t("common.saving") : t("common.save")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleTest}
            loading={testing}
          >
            {testing ? t("common.loading") : testLabel}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
};

const AI_PROMPT_ITEMS = [
  {
    key: "ai.system-prompt",
    labelKey: "settings.ai.fields.systemPrompt",
    placeholderKey: "settings.ai.placeholders.systemPrompt",
  },
  {
    key: "ai.visit-record-prompt",
    labelKey: "settings.ai.fields.visitRecordPrompt",
    placeholderKey: "settings.ai.placeholders.visitRecordPrompt",
  },
  {
    key: "ai.trip-record-prompt",
    labelKey: "settings.ai.fields.tripRecordPrompt",
    placeholderKey: "settings.ai.placeholders.tripRecordPrompt",
  },
] as const;

type AiPromptItem = (typeof AI_PROMPT_ITEMS)[number];

const AiConfigCard = () => {
  const { t } = useTranslation();
  const [models, setModels] = useState<AiModel[]>([]);
  const [activeModelId, setActiveModelId] = useState("");
  const [prompts, setPrompts] = useState<Record<string, string>>({});
  const [editingPrompt, setEditingPrompt] = useState<AiPromptItem | null>(null);
  const [savingPrompt, setSavingPrompt] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  const fetchConfig = useCallback(async () => {
    try {
      const { data } = await getSystemConfigGroup("ai");
      const map: Record<string, string> = {};
      for (const item of data.items) {
        map[item.key] = item.value;
      }
      try {
        setModels(map["ai.models"] ? JSON.parse(map["ai.models"]) : []);
      } catch {
        setModels([]);
      }
      setActiveModelId(map["ai.active-model"] ?? "");
      const nextPrompts: Record<string, string> = {};
      for (const item of AI_PROMPT_ITEMS) {
        nextPrompts[item.key] = map[item.key] ?? "";
      }
      setPrompts(nextPrompts);
    } catch {
      // handled by interceptor
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchConfig();
  }, [fetchConfig]);

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const payload: Record<string, string> = {
        "ai.models": JSON.stringify(models),
        "ai.active-model": activeModelId,
        ...prompts,
      };
      await saveSystemConfigGroup("ai", payload);
      toast.success(t("settings.saveSuccess"));
      await fetchConfig();
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("settings.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const handlePromptSave = async (key: string, nextValue: string) => {
    setSavingPrompt(true);
    try {
      await saveSystemConfigGroup("ai", { [key]: nextValue });
      setPrompts((prev) => ({ ...prev, [key]: nextValue }));
      toast.success(t("settings.saveSuccess"));
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("settings.saveFailed"));
      throw err;
    } finally {
      setSavingPrompt(false);
    }
  };

  const handleTest = async () => {
    if (testing) return;
    setTesting(true);
    try {
      const { data } = await testAiConnection();
      if (data.success) {
        if (data.visionSupported === true) {
          toast.success(t("settings.ai.testSuccessVision"));
        } else if (data.visionSupported === false) {
          toast.warning(
            t("settings.ai.testSuccessNoVision", {
              message: data.visionMessage ?? "",
            }),
          );
        } else {
          toast.success(t("settings.ai.testSuccess"));
        }
      } else {
        toast.error(t("settings.ai.testFailed", { message: data.message }));
      }
    } catch (err) {
      toast.error(
        t("settings.ai.testFailed", { message: getErrorMessage(err) ?? "" }),
      );
    } finally {
      setTesting(false);
    }
  };

  const handleModelsSave = async (updatedModels: AiModel[]) => {
    setModels(updatedModels);
    const payload: Record<string, string> = {
      "ai.models": JSON.stringify(updatedModels),
    };
    if (activeModelId && !updatedModels.find((m) => m.id === activeModelId)) {
      setActiveModelId("");
      payload["ai.active-model"] = "";
    }
    await saveSystemConfigGroup("ai", payload);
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
    <>
      <Card>
        <CardHeader>
          <CardTitle>{t("settings.ai.title")}</CardTitle>
          <CardDescription>{t("settings.ai.description")}</CardDescription>
        </CardHeader>
        <CardContent className="grid min-w-0 gap-5">
          <div className="grid min-w-0 gap-2">
            <Label>{t("settings.ai.fields.model")}</Label>
            <div className="flex min-w-0 gap-2">
              <div className="min-w-0 flex-1">
                <Select
                  value={activeModelId}
                  onValueChange={(val) => setActiveModelId(val as string)}
                >
                  <SelectTrigger>
                    <SelectValue>
                      {activeModelId
                        ? models.find((m) => m.id === activeModelId)?.name
                        : t("settings.ai.placeholders.model")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectPopup>
                    {models.length === 0 ? (
                      <div className="px-2 py-1.5 text-sm text-muted-foreground">
                        {t("settings.ai.noModels")}
                      </div>
                    ) : (
                      models.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.name}
                        </SelectItem>
                      ))
                    )}
                  </SelectPopup>
                </Select>
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="shrink-0"
                onClick={() => setDialogOpen(true)}
              >
                <PlusIcon className="size-4" />
              </Button>
            </div>
          </div>

          <div className="grid min-w-0 gap-2">
            <Label>{t("settings.ai.promptsTitle")}</Label>
            <div className="min-w-0 divide-y rounded-lg border">
              {AI_PROMPT_ITEMS.map((item) => {
                const value = prompts[item.key] ?? "";
                const customized = value.trim().length > 0;
                return (
                  <div
                    key={item.key}
                    className="flex min-w-0 items-center justify-between gap-4 px-3.5 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">
                          {t(item.labelKey)}
                        </span>
                        <Badge
                          variant={customized ? "default" : "secondary"}
                          className="text-[11px]"
                        >
                          {customized
                            ? t("settings.ai.promptCustomized")
                            : t("settings.ai.promptDefault")}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {customized
                          ? value.replace(/\s+/g, " ").trim()
                          : t(item.placeholderKey)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                      onClick={() => setEditingPrompt(item)}
                    >
                      <PencilIcon className="mr-1.5 size-3.5" />
                      {t("common.edit")}
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
        <CardFooter className="gap-2">
          <Button onClick={handleSave} loading={saving}>
            {saving ? t("common.saving") : t("common.save")}
          </Button>
          <Button variant="outline" onClick={handleTest} loading={testing}>
            {testing ? t("common.loading") : t("common.testConnection")}
          </Button>
        </CardFooter>
      </Card>

      <AiModelsDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        models={models}
        onSave={handleModelsSave}
      />

      <AiPromptDialog
        open={!!editingPrompt}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setEditingPrompt(null);
        }}
        title={editingPrompt ? t(editingPrompt.labelKey) : ""}
        placeholder={editingPrompt ? t(editingPrompt.placeholderKey) : ""}
        value={editingPrompt ? (prompts[editingPrompt.key] ?? "") : ""}
        saving={savingPrompt}
        onSave={async (nextVal) => {
          if (editingPrompt) {
            await handlePromptSave(editingPrompt.key, nextVal);
          }
        }}
      />
    </>
  );
};

type SettingsTab =
  | "storage"
  | "ai"
  | "notification"
  | "elasticsearch"
  | "douban"
  | "oidc"
  | "mcp"
  | "version";

const settingsTabs: { key: SettingsTab; label: string }[] = [
  { key: "storage", label: "settings.tabs.storage" },
  { key: "ai", label: "settings.tabs.ai" },
  { key: "notification", label: "settings.tabs.notification" },
  { key: "elasticsearch", label: "settings.tabs.elasticsearch" },
  { key: "douban", label: "settings.tabs.douban" },
  { key: "oidc", label: "settings.tabs.oidc" },
  { key: "mcp", label: "settings.tabs.mcp" },
  { key: "version", label: "settings.tabs.version" },
];

const SettingsPage = () => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<SettingsTab>("storage");

  const handleTestQiniu = async () => {
    try {
      const { data } = await testQiniuConnection();
      if (data.success) {
        toast.success(t("settings.qiniu.testSuccess"));
      } else {
        toast.error(t("settings.qiniu.testFailed", { message: data.message }));
      }
    } catch (err) {
      toast.error(
        t("settings.qiniu.testFailed", { message: getErrorMessage(err) ?? "" }),
      );
    }
  };

  const handleTestDouban = async () => {
    try {
      const { data } = await testDoubanConnection();
      if (data.success) {
        toast.success(t("settings.douban.testSuccess"));
      } else {
        toast.error(t("settings.douban.testFailed", { message: data.message }));
      }
    } catch (err) {
      toast.error(
        t("settings.douban.testFailed", {
          message: getErrorMessage(err) ?? "",
        }),
      );
    }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex overflow-x-auto overflow-y-hidden border-b">
        {settingsTabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`shrink-0 whitespace-nowrap px-4 py-2 text-sm font-medium transition-colors border-b-2 ${
              activeTab === tab.key
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t(tab.label)}
          </button>
        ))}
      </div>

      {activeTab === "storage" && (
        <div className="grid gap-6">
          <ConfigGroupCard
            group="qiniu"
            title={t("settings.qiniu.title")}
            description={t("settings.qiniu.description")}
            onTest={handleTestQiniu}
            testLabel={t("common.testConnection")}
            fieldLabels={{
              "qiniu.access-key": t("settings.qiniu.fields.accessKey"),
              "qiniu.secret-key": t("settings.qiniu.fields.secretKey"),
              "qiniu.bucket": t("settings.qiniu.fields.bucket"),
              "qiniu.folder": t("settings.qiniu.fields.folder"),
              "qiniu.domain": t("settings.qiniu.fields.domain"),
            }}
            fieldPlaceholders={{
              "qiniu.access-key": t("settings.qiniu.placeholders.accessKey"),
              "qiniu.secret-key": t("settings.qiniu.placeholders.secretKey"),
              "qiniu.bucket": t("settings.qiniu.placeholders.bucket"),
              "qiniu.folder": t("settings.qiniu.placeholders.folder"),
              "qiniu.domain": t("settings.qiniu.placeholders.domain"),
            }}
          />
        </div>
      )}

      {activeTab === "ai" && (
        <div className="grid gap-6">
          <AiConfigCard />
        </div>
      )}

      {activeTab === "notification" && (
        <div className="grid gap-6">
          <NotificationConfigCard />
        </div>
      )}

      {activeTab === "elasticsearch" && (
        <div className="grid gap-6">
          <ElasticsearchConfigCard />
        </div>
      )}

      {activeTab === "douban" && (
        <div className="grid gap-6">
          <ConfigGroupCard
            group="douban"
            title={t("settings.douban.title")}
            description={t("settings.douban.description")}
            onTest={handleTestDouban}
            testLabel={t("common.testConnection")}
            fieldLabels={{
              "douban.api-key": t("settings.douban.fields.apiKey"),
            }}
            fieldPlaceholders={{
              "douban.api-key": t("settings.douban.placeholders.apiKey"),
            }}
          />
        </div>
      )}

      {activeTab === "oidc" && (
        <div className="grid gap-6">
          <OidcConfigCard />
        </div>
      )}

      {activeTab === "mcp" && (
        <div className="grid gap-6">
          <McpConfigCard />
        </div>
      )}

      {activeTab === "version" && (
        <div className="grid gap-6">
          <VersionInfoCard />
        </div>
      )}
    </div>
  );
};

export default SettingsPage;
