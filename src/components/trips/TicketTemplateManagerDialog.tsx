import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  CopyIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  StarIcon,
  TrashIcon,
} from "lucide-react";
import type { TicketTemplate } from "@/api/trips";
import {
  useDeleteTicketTemplate,
  useDuplicateTicketTemplate,
  useResetTicketTemplate,
  useSetDefaultTicketTemplate,
  useTicketTemplates,
} from "@/hooks/queries/useTrips";
import { getErrorMessage } from "@/lib/error";
import { SAMPLE_TRIP_DATA } from "@/lib/ticketRendererUtils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import TicketCardRenderer from "./TicketCardRenderer";
import TicketTemplateEditorDialog from "./TicketTemplateEditorDialog";

interface TicketTemplateManagerDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

export const TicketTemplateManagerDialog = ({
  open,
  onOpenChange,
}: TicketTemplateManagerDialogProps) => {
  const { t } = useTranslation();
  const { data: templates = [], isLoading } = useTicketTemplates();
  const duplicateMutation = useDuplicateTicketTemplate();
  const setDefaultMutation = useSetDefaultTicketTemplate();
  const resetMutation = useResetTicketTemplate();
  const deleteMutation = useDeleteTicketTemplate();

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<TicketTemplate | null>(
    null,
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const handleCreateNew = () => {
    setEditingTemplate(null);
    setEditorOpen(true);
  };

  const handleDuplicate = async (tpl: TicketTemplate) => {
    if (busyAction) return;
    setBusyAction(`duplicate:${tpl.id}`);
    try {
      const copied = await duplicateMutation.mutateAsync({ id: tpl.id });
      toast.success(t("trips.templates.duplicateSuccess"));
      setEditingTemplate(copied);
      setEditorOpen(true);
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("common.operationFailed"));
    } finally {
      setBusyAction(null);
    }
  };

  const handleSetDefault = async (tpl: TicketTemplate) => {
    if (busyAction) return;
    setBusyAction(`default:${tpl.id}`);
    try {
      await setDefaultMutation.mutateAsync(tpl.id);
      toast.success(t("trips.templates.defaultSuccess"));
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("common.operationFailed"));
    } finally {
      setBusyAction(null);
    }
  };

  const handleReset = async (tpl: TicketTemplate) => {
    if (busyAction) return;
    if (!window.confirm(t("trips.templates.resetConfirm"))) return;
    setBusyAction(`reset:${tpl.id}`);
    try {
      await resetMutation.mutateAsync(tpl.id);
      toast.success(t("trips.templates.resetSuccess"));
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("common.operationFailed"));
    } finally {
      setBusyAction(null);
    }
  };

  const handleDelete = async (tpl: TicketTemplate) => {
    if (busyAction) return;
    if (!window.confirm(t("trips.templates.deleteConfirm"))) return;
    setBusyAction(`delete:${tpl.id}`);
    try {
      await deleteMutation.mutateAsync(tpl.id);
      toast.success(t("trips.templates.deleteSuccess"));
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("common.operationFailed"));
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-5xl">
          <DialogHeader>
            <div className="flex items-center justify-between gap-4 pr-6">
              <div>
                <DialogTitle>{t("trips.templates.title")}</DialogTitle>
                <DialogDescription>
                  {t("trips.templates.description")}
                </DialogDescription>
              </div>
              <Button size="sm" onClick={handleCreateNew}>
                <PlusIcon className="mr-1.5 size-4" />
                {t("trips.templates.create")}
              </Button>
            </div>
          </DialogHeader>

          {isLoading ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              {t("common.loading")}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex flex-col gap-3 rounded-lg border p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 font-medium">
                        <span>{tpl.name}</span>
                        {tpl.builtIn && (
                          <Badge variant="secondary" className="text-[10px]">
                            {t("trips.templates.builtIn")}
                          </Badge>
                        )}
                        {tpl.isDefault && (
                          <Badge variant="default" className="text-[10px]">
                            {t("trips.templates.default")}
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {t(`trips.types.${tpl.tripType}`)}
                        {tpl.description ? ` · ${tpl.description}` : ""}
                      </div>
                    </div>
                  </div>

                  <div className="flex min-h-[140px] items-center justify-center rounded-md bg-muted/30 p-3">
                    <TicketCardRenderer
                      template={tpl}
                      data={SAMPLE_TRIP_DATA[tpl.tripType]}
                      maxWidth={tpl.aspectRatio < 0.8 ? 150 : 340}
                    />
                  </div>

                  <div className="mt-auto flex flex-wrap justify-end gap-1.5">
                    {!tpl.isDefault && (
                      <Button
                        size="sm"
                        variant="ghost"
                        loading={busyAction === `default:${tpl.id}`}
                        disabled={busyAction !== null}
                        onClick={() => handleSetDefault(tpl)}
                      >
                        <StarIcon className="mr-1 size-3.5" />
                        {t("trips.templates.setDefault")}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyAction !== null}
                      onClick={() => {
                        setEditingTemplate(tpl);
                        setEditorOpen(true);
                      }}
                    >
                      <PencilIcon className="mr-1 size-3.5" />
                      {t("common.edit")}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      loading={busyAction === `duplicate:${tpl.id}`}
                      disabled={busyAction !== null}
                      onClick={() => handleDuplicate(tpl)}
                    >
                      <CopyIcon className="mr-1 size-3.5" />
                      {t("trips.templates.duplicate")}
                    </Button>
                    {tpl.builtIn ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        loading={busyAction === `reset:${tpl.id}`}
                        disabled={busyAction !== null}
                        onClick={() => handleReset(tpl)}
                      >
                        <RotateCcwIcon className="mr-1 size-3.5" />
                        {t("trips.templates.resetDefault")}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="destructive"
                        loading={busyAction === `delete:${tpl.id}`}
                        disabled={busyAction !== null}
                        onClick={() => handleDelete(tpl)}
                      >
                        <TrashIcon className="mr-1 size-3.5" />
                        {t("common.delete")}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <TicketTemplateEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        template={editingTemplate}
      />
    </>
  );
};

export default TicketTemplateManagerDialog;
