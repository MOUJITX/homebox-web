import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ImageUpIcon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/error";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectPopup,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import {
  createVisitRecord,
  parseVisitRecordImages,
  updateVisitRecord,
  type CreateVisitRecordRequest,
  type UploadedVisitParseFile,
  type VisitRecord,
  type VisitType,
  type Gender,
} from "@/api/medical";
import type { MedicalInstitution } from "@/api/institutions";
import PasteVisitTextDialog from "./PasteVisitTextDialog";

const MAX_VISIT_PARSE_IMAGES = 5;
const MAX_UPLOAD_SIZE_BYTES = 100 * 1024 * 1024;

interface Props {
  open: boolean;
  initialData?: VisitRecord | null;
  institutions: MedicalInstitution[];
  onClose: () => void;
  onSuccess: () => void;
}

const CreateVisitDialog = ({
  open,
  initialData,
  institutions,
  onClose,
  onSuccess,
}: Props) => {
  const { t } = useTranslation();
  const isEdit = !!initialData;

  const [patientName, setPatientName] = useState("");
  const [patientAge, setPatientAge] = useState("");
  const [patientGender, setPatientGender] = useState<Gender | "">("");
  const [visitType, setVisitType] = useState<VisitType>("OUTPATIENT");
  const [visitDate, setVisitDate] = useState("");
  const [institutionId, setInstitutionId] = useState("");
  const [medicalContent, setMedicalContent] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [doctor, setDoctor] = useState("");
  const [department, setDepartment] = useState("");
  const [dischargeDate, setDischargeDate] = useState("");
  const [dischargeDept, setDischargeDept] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<
    UploadedVisitParseFile[]
  >([]);
  const [parsingImages, setParsingImages] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [parseOpen, setParseOpen] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setPatientName("");
    setPatientAge("");
    setPatientGender("");
    setVisitType("OUTPATIENT");
    setVisitDate("");
    setInstitutionId("");
    setMedicalContent("");
    setDiagnosis("");
    setDoctor("");
    setDepartment("");
    setDischargeDate("");
    setDischargeDept("");
    setPendingAttachments([]);
  };

  useEffect(() => {
    if (open) {
      if (initialData) {
        setPatientName(initialData.patientName);
        setPatientAge(
          initialData.patientAge != null ? String(initialData.patientAge) : "",
        );
        setPatientGender(initialData.patientGender ?? "");
        setVisitType(initialData.visitType);
        setVisitDate(initialData.visitDate);
        setInstitutionId(String(initialData.institutionId));
        setMedicalContent(initialData.medicalContent ?? "");
        setDiagnosis(initialData.diagnosis ?? "");
        setDoctor(initialData.doctor ?? "");
        setDepartment(initialData.department ?? "");
        setDischargeDate(initialData.dischargeDate ?? "");
        setDischargeDept(initialData.dischargeDept ?? "");
        setPendingAttachments([]);
      } else {
        resetForm();
      }
    }
  }, [open, initialData]);

  const applyParseResult = (result: Record<string, unknown>) => {
    if (result.patientName) setPatientName(result.patientName as string);
    if (result.patientAge != null) setPatientAge(String(result.patientAge));
    if (result.patientGender) setPatientGender(result.patientGender as Gender);
    if (result.visitType) setVisitType(result.visitType as VisitType);
    if (result.visitDate) setVisitDate(result.visitDate as string);
    if (result.medicalContent)
      setMedicalContent(result.medicalContent as string);
    if (result.diagnosis) setDiagnosis(result.diagnosis as string);
    if (result.doctor) setDoctor(result.doctor as string);
    if (result.department) setDepartment(result.department as string);
    if (result.dischargeDate) setDischargeDate(result.dischargeDate as string);
    if (result.dischargeDept) setDischargeDept(result.dischargeDept as string);
  };

  const handleImageUploadParse = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const fileList = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (fileList.length === 0) return;

    if (fileList.length > MAX_VISIT_PARSE_IMAGES) {
      toast.error(
        t("medical.parseImageLimitExceeded", { max: MAX_VISIT_PARSE_IMAGES }),
      );
      return;
    }
    for (const f of fileList) {
      if (f.size > MAX_UPLOAD_SIZE_BYTES) {
        toast.error(t("medical.parseImageTooLarge", { name: f.name }));
        return;
      }
    }

    setParsingImages(true);
    try {
      const { data } = await parseVisitRecordImages(fileList);
      applyParseResult(data as unknown as Record<string, unknown>);
      if (data.uploadedFiles && data.uploadedFiles.length > 0) {
        setPendingAttachments((prev) => {
          const existing = new Set(prev.map((p) => p.fileId));
          const merged = [...prev];
          for (const item of data.uploadedFiles ?? []) {
            if (!existing.has(item.fileId)) {
              merged.push(item);
            }
          }
          return merged;
        });
      }
      if (data.parseError) {
        toast.warning(data.parseError);
      } else {
        toast.success(t("medical.parseImageSuccess"));
      }
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("medical.parseFailed"));
    } finally {
      setParsingImages(false);
    }
  };

  const handleSubmit = async () => {
    if (!patientName.trim() || !visitDate || !institutionId) return;
    setSubmitting(true);
    try {
      const data: CreateVisitRecordRequest = {
        patientName: patientName.trim(),
        visitType,
        visitDate,
        institutionId: Number(institutionId),
      };
      if (patientAge) data.patientAge = Number(patientAge);
      if (patientGender) data.patientGender = patientGender;
      if (medicalContent) data.medicalContent = medicalContent;
      if (diagnosis) data.diagnosis = diagnosis;
      if (doctor) data.doctor = doctor;
      if (department) data.department = department;
      if (dischargeDate) data.dischargeDate = dischargeDate;
      if (dischargeDept) data.dischargeDept = dischargeDept;
      if (!isEdit && pendingAttachments.length > 0) {
        data.attachmentFileIds = pendingAttachments.map((f) => f.fileId);
      }

      if (isEdit && initialData) {
        await updateVisitRecord(initialData.id, data);
      } else {
        await createVisitRecord(data);
      }
      onClose();
      onSuccess();
    } catch {
      /* handled by interceptor */
    } finally {
      setSubmitting(false);
    }
  };

  const isInpatient = visitType === "INPATIENT";

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(v) => {
          if (!v) onClose();
        }}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-lg">
          <DialogHeader>
            <div className="flex items-center justify-between gap-2">
              <DialogTitle>
                {isEdit ? t("medical.edit") : t("medical.create")}
              </DialogTitle>
              <div className="flex items-center gap-1.5">
                {!isEdit && (
                  <>
                    <input
                      ref={imageInputRef}
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,image/bmp,image/gif"
                      className="hidden"
                      onChange={handleImageUploadParse}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      loading={parsingImages}
                      onClick={() => imageInputRef.current?.click()}
                    >
                      {!parsingImages && (
                        <ImageUpIcon className="mr-1 size-3.5" />
                      )}
                      {t("medical.parseImage")}
                    </Button>
                  </>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={parsingImages}
                  onClick={() => setParseOpen(true)}
                >
                  {t("medical.parsePaste")}
                </Button>
              </div>
            </div>
          </DialogHeader>

          <div className="flex flex-col gap-3 max-h-[60vh] overflow-y-auto p-0.5">
            {!isEdit && pendingAttachments.length > 0 && (
              <div className="rounded-md border bg-muted/30 p-2.5">
                <div className="mb-2 text-xs font-medium text-muted-foreground">
                  {t("medical.pendingAttachments", {
                    count: pendingAttachments.length,
                  })}
                </div>
                <div className="flex flex-wrap gap-2">
                  {pendingAttachments.map((file) => (
                    <div
                      key={file.fileId}
                      className="group relative flex items-center gap-1.5 rounded border bg-background p-1 pr-6"
                    >
                      <img
                        src={file.fileUrl}
                        alt={file.originalFilename}
                        className="size-8 rounded object-cover"
                      />
                      <span className="max-w-28 truncate text-xs">
                        {file.originalFilename}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingAttachments((prev) =>
                            prev.filter((p) => p.fileId !== file.fileId),
                          )
                        }
                        className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        title={t("common.delete")}
                      >
                        <XIcon className="size-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="grid grid-cols-3 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium">
                  {t("medical.form.patientName")} *
                </label>
                <Input
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder={t("medical.form.patientNamePlaceholder")}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium">
                  {t("medical.form.patientAge")}
                </label>
                <Input
                  type="number"
                  value={patientAge}
                  onChange={(e) => setPatientAge(e.target.value)}
                  placeholder={t("medical.form.patientAgePlaceholder")}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium">
                  {t("medical.form.patientGender")}
                </label>
                <Select
                  value={patientGender || null}
                  onValueChange={(v) => setPatientGender((v as Gender) || "")}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="">
                      {() =>
                        patientGender
                          ? t(`medical.gender.${patientGender}`)
                          : ""
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectPopup>
                    <SelectItem value={null}>-</SelectItem>
                    <SelectItem value="MALE">
                      {t("medical.gender.MALE")}
                    </SelectItem>
                    <SelectItem value="FEMALE">
                      {t("medical.gender.FEMALE")}
                    </SelectItem>
                  </SelectPopup>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium">
                  {t("medical.form.institution")} *
                </label>
                <Select
                  value={institutionId || null}
                  onValueChange={(v) => setInstitutionId(v ? String(v) : "")}
                >
                  <SelectTrigger>
                    <SelectValue
                      placeholder={t("medical.form.institutionPlaceholder")}
                    >
                      {() =>
                        institutionId
                          ? institutions.find(
                              (i) => i.id === Number(institutionId),
                            )?.name
                          : ""
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectPopup>
                    {institutions.map((i) => (
                      <SelectItem key={i.id} value={i.id}>
                        {i.name}
                      </SelectItem>
                    ))}
                  </SelectPopup>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium">
                  {t("medical.form.visitType")} *
                </label>
                <Select
                  value={visitType}
                  onValueChange={(v) => setVisitType(v as VisitType)}
                >
                  <SelectTrigger>
                    <SelectValue>
                      {() => t(`medical.visitType.${visitType}`)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectPopup>
                    <SelectItem value="OUTPATIENT">
                      {t("medical.visitType.OUTPATIENT")}
                    </SelectItem>
                    <SelectItem value="INPATIENT">
                      {t("medical.visitType.INPATIENT")}
                    </SelectItem>
                  </SelectPopup>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium">
                  {isInpatient
                    ? t("medical.form.admissionDept")
                    : t("medical.form.department")}
                </label>
                <Input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium">
                  {isInpatient
                    ? t("medical.form.admissionDate")
                    : t("medical.form.visitDate")}{" "}
                  *
                </label>
                <Input
                  type="date"
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                />
              </div>
            </div>

            {isInpatient && (
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium">
                    {t("medical.form.dischargeDept")}
                  </label>
                  <Input
                    value={dischargeDept}
                    onChange={(e) => setDischargeDept(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium">
                    {t("medical.form.dischargeDate")}
                  </label>
                  <Input
                    type="date"
                    value={dischargeDate}
                    onChange={(e) => setDischargeDate(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium">
                {t("medical.form.medicalContent")}
              </label>
              <textarea
                className="flex w-full rounded-md border bg-transparent px-3 py-2 text-sm outline-none min-h-20"
                value={medicalContent}
                onChange={(e) => setMedicalContent(e.target.value)}
                placeholder={t("medical.form.medicalContentPlaceholder")}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium">
                {t("medical.form.diagnosis")}
              </label>
              <Input
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder={t("medical.form.diagnosisPlaceholder")}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium">
                {t("medical.form.doctor")}
              </label>
              <Input
                value={doctor}
                onChange={(e) => setDoctor(e.target.value)}
                placeholder={t("medical.form.doctorPlaceholder")}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={
                submitting ||
                !patientName.trim() ||
                !visitDate ||
                !institutionId
              }
            >
              {isEdit ? t("common.save") : t("common.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PasteVisitTextDialog
        open={parseOpen}
        onClose={() => setParseOpen(false)}
        onApply={(result) => {
          applyParseResult(result);
          setParseOpen(false);
        }}
      />
    </>
  );
};

export default CreateVisitDialog;
