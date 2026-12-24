import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { RotateCcwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface NotificationScheduleDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly placeholder: string;
  readonly value: string;
  readonly defaultValue: string;
  readonly inputType?: "text" | "number";
  readonly saving?: boolean;
  readonly onSave: (value: string) => Promise<void>;
}

const NotificationScheduleDialog = ({
  open,
  onOpenChange,
  title,
  placeholder,
  value,
  defaultValue,
  inputType = "text",
  saving = false,
  onSave,
}: NotificationScheduleDialogProps) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    if (open) {
      setDraft(value);
    }
  }, [open, value]);

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await onSave(draft.trim());
    onOpenChange(false);
  };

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
          <Input
            type={inputType}
            min={inputType === "number" ? 1 : undefined}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={placeholder}
            className={inputType === "text" ? "font-mono" : undefined}
            autoFocus
          />

          <DialogFooter className="sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              disabled={saving || draft.trim() === defaultValue}
              onClick={() => setDraft(defaultValue)}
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
