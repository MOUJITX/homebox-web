import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { RotateCcwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface NotificationScheduleField {
  readonly key: string;
  readonly label: string;
  readonly placeholder: string;
  readonly value: string;
  readonly defaultValue: string;
  readonly inputType?: "text" | "number";
}

interface NotificationScheduleDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly fields: readonly NotificationScheduleField[];
  readonly saving?: boolean;
  readonly onSave: (values: Record<string, string>) => Promise<boolean>;
}

const buildInitialDrafts = (
  fields: readonly NotificationScheduleField[],
): Record<string, string> => {
  const drafts: Record<string, string> = {};
  for (const field of fields) {
    drafts[field.key] = field.value;
  }
  return drafts;
};

const NotificationScheduleDialog = ({
  open,
  onOpenChange,
  title,
  fields,
  saving = false,
  onSave,
}: NotificationScheduleDialogProps) => {
  const { t } = useTranslation();
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    buildInitialDrafts(fields),
  );

  useEffect(() => {
    if (open) {
      setDrafts(buildInitialDrafts(fields));
    }
  }, [open, fields]);

  const isDefault = fields.every(
    (field) => (drafts[field.key] ?? "").trim() === field.defaultValue,
  );

  const handleReset = () => {
    const defaults: Record<string, string> = {};
    for (const field of fields) {
      defaults[field.key] = field.defaultValue;
    }
    setDrafts(defaults);
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed: Record<string, string> = {};
    for (const field of fields) {
      trimmed[field.key] = (drafts[field.key] ?? "").trim();
    }
    const ok = await onSave(trimmed);
    if (ok) {
      onOpenChange(false);
    }
  };

  const showFieldLabels = fields.length > 1;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {t("settings.notification.scheduleDialogDescription")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="grid gap-4">
          {fields.map((field, index) => {
            const inputType = field.inputType ?? "text";
            const inputId = `schedule-field-${field.key}`;
            return (
              <div key={field.key} className="grid gap-2">
                {showFieldLabels && (
                  <Label htmlFor={inputId}>{field.label}</Label>
                )}
                <Input
                  id={inputId}
                  type={inputType}
                  min={inputType === "number" ? 1 : undefined}
                  value={drafts[field.key] ?? ""}
                  onChange={(e) =>
                    setDrafts((prev) => ({
                      ...prev,
                      [field.key]: e.target.value,
                    }))
                  }
                  placeholder={field.placeholder}
                  className={inputType === "text" ? "font-mono" : undefined}
                  autoFocus={index === 0}
                />
              </div>
            );
          })}

          <DialogFooter className="sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              disabled={saving || isDefault}
              onClick={handleReset}
            >
              <RotateCcwIcon className="mr-1.5 size-4" />
              {t("settings.notification.resetDefaultSchedule")}
            </Button>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => onOpenChange(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? t("common.saving") : t("common.save")}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default NotificationScheduleDialog;
