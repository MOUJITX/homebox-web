import { useCallback, useEffect, useState, type SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { PencilIcon } from "lucide-react";
import {
  getSystemConfigGroup,
  saveSystemConfigGroup,
} from "@/api/systemConfig";
import { testWebhook } from "@/api/notifications";
import { getErrorMessage } from "@/lib/error";
import { Badge } from "@/components/ui/badge";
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
import NotificationScheduleDialog from "@/components/settings/NotificationScheduleDialog";

interface NotificationScheduleItem {
  readonly key: string;
  readonly labelKey: string;
  readonly placeholderKey: string;
  readonly defaultValue: string;
  readonly inputType?: "text" | "number";
}

const NOTIFICATION_SCHEDULE_ITEMS: readonly NotificationScheduleItem[] = [
  {
    key: "notification.crontab",
    labelKey: "settings.notification.fields.crontab",
    placeholderKey: "settings.notification.placeholders.crontab",
    defaultValue: "0 0 8 * * ?",
  },
  {
    key: "notification.asset-expiring-soon-days",
    labelKey: "settings.notification.fields.assetExpiringSoonDays",
    placeholderKey: "settings.notification.placeholders.assetExpiringSoonDays",
    defaultValue: "30",
    inputType: "number",
  },
  {
    key: "notification.medication-crontab",
    labelKey: "settings.notification.fields.medicationCrontab",
    placeholderKey: "settings.notification.placeholders.medicationCrontab",
    defaultValue: "0 0 7-20 * * ?",
  },
  {
    key: "notification.subscription-crontab",
    labelKey: "settings.notification.fields.subscriptionCrontab",
    placeholderKey: "settings.notification.placeholders.subscriptionCrontab",
    defaultValue: "0 0 8 * * ?",
  },
  {
    key: "notification.archives-crontab",
    labelKey: "settings.notification.fields.archivesCrontab",
    placeholderKey: "settings.notification.placeholders.archivesCrontab",
    defaultValue: "0 0 8 * * ?",
  },
];

const NotificationConfigCard = () => {
  const { t } = useTranslation();
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editingSchedule, setEditingSchedule] =
    useState<NotificationScheduleItem | null>(null);

  const fetchConfig = useCallback(async () => {
    try {
      const { data } = await getSystemConfigGroup("notification");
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
  }, []);

  useEffect(() => {
    void fetchConfig();
  }, [fetchConfig]);

  const handleChange = (key: string, value: string) => {
    setFormValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await saveSystemConfigGroup("notification", formValues);
      toast.success(t("settings.saveSuccess"));
      await fetchConfig();
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("settings.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const handleScheduleSave = async (key: string, value: string) => {
    if (saving) return;
    const nextValues = { ...formValues, [key]: value };
    setFormValues(nextValues);
    setSaving(true);
    try {
      await saveSystemConfigGroup("notification", nextValues);
      toast.success(t("settings.saveSuccess"));
      await fetchConfig();
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("settings.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const handleTestWebhook = async () => {
    if (testing) return;
    setTesting(true);
    try {
      const { data } = await testWebhook();
      if (data.success) {
        toast.success(t("settings.notification.testSuccess"));
      } else {
        toast.error(
          t("settings.notification.testFailed", { message: data.message }),
        );
      }
    } catch (err) {
      toast.error(
        t("settings.notification.testFailed", {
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
    <>
      <Card>
        <CardHeader>
          <CardTitle>{t("settings.notification.title")}</CardTitle>
          <CardDescription>
            {t("settings.notification.description")}
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <CardContent className="grid min-w-0 gap-5">
            {/* Webhook Enabled */}
            <div className="flex items-center gap-3">
              <Checkbox
                id="config-notification.webhook-enabled"
                checked={formValues["notification.webhook-enabled"] === "true"}
                onCheckedChange={(checked) =>
                  handleChange(
                    "notification.webhook-enabled",
                    checked ? "true" : "false",
                  )
                }
              />
              <Label htmlFor="config-notification.webhook-enabled">
                {t("settings.notification.fields.webhookEnabled")}
              </Label>
            </div>

            {/* Webhook URL & Template */}
            {formValues["notification.webhook-enabled"] === "true" && (
              <>
                <div className="grid min-w-0 gap-2">
                  <Label htmlFor="config-notification.webhook-url">
                    {t("settings.notification.fields.webhookUrl")}
                  </Label>
                  <Input
                    id="config-notification.webhook-url"
                    value={formValues["notification.webhook-url"] ?? ""}
                    onChange={(e) =>
                      handleChange("notification.webhook-url", e.target.value)
                    }
                    placeholder={t(
                      "settings.notification.placeholders.webhookUrl",
                    )}
                  />
                </div>

                <div className="grid min-w-0 gap-2">
                  <Label htmlFor="config-notification.webhook-template">
                    {t("settings.notification.fields.webhookTemplate")}
                  </Label>
                  <textarea
                    id="config-notification.webhook-template"
                    value={formValues["notification.webhook-template"] ?? ""}
                    onChange={(e) =>
                      handleChange(
                        "notification.webhook-template",
                        e.target.value,
                      )
                    }
                    placeholder={t(
                      "settings.notification.placeholders.webhookTemplate",
                    )}
                    rows={8}
                    className="flex min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  />
                  <span className="text-xs text-muted-foreground">
                    {t("settings.notification.templateHint")}
                  </span>
                </div>
              </>
            )}

            {/* Schedule Items List (matches AI Prompt Settings style) */}
            <div className="grid min-w-0 gap-2">
              <Label>{t("settings.notification.schedulesTitle")}</Label>
              <div className="min-w-0 divide-y rounded-lg border">
                {NOTIFICATION_SCHEDULE_ITEMS.map((item) => {
                  const rawValue = (formValues[item.key] ?? "").trim();
                  const effectiveValue = rawValue || item.defaultValue;
                  const customized =
                    rawValue.length > 0 && rawValue !== item.defaultValue;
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
                              ? t("settings.notification.scheduleCustomized")
                              : t("settings.notification.scheduleDefault")}
                          </Badge>
                        </div>
                        <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
                          {effectiveValue}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        onClick={() => setEditingSchedule(item)}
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
            <Button type="submit" disabled={saving}>
              {saving ? t("common.saving") : t("common.save")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleTestWebhook}
              disabled={testing}
            >
              {testing
                ? t("common.loading")
                : t("settings.notification.testWebhook")}
            </Button>
          </CardFooter>
        </form>
      </Card>

      {editingSchedule && (
        <NotificationScheduleDialog
          open={Boolean(editingSchedule)}
          onOpenChange={(open) => {
            if (!open) setEditingSchedule(null);
          }}
          title={t(editingSchedule.labelKey)}
          placeholder={t(editingSchedule.placeholderKey)}
          value={
            (formValues[editingSchedule.key] ?? "").trim() ||
            editingSchedule.defaultValue
          }
          defaultValue={editingSchedule.defaultValue}
          inputType={editingSchedule.inputType}
          saving={saving}
          onSave={(val) => handleScheduleSave(editingSchedule.key, val)}
        />
      )}
    </>
  );
};

export default NotificationConfigCard;
