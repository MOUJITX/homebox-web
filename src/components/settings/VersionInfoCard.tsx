import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { getSystemVersion } from "@/api/systemConfig";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const formatVersion = (version: string) => {
  if (version.startsWith("v") || version === "dev") {
    return version;
  }
  return `v${version}`;
};

const VersionInfoCard = () => {
  const { t } = useTranslation();
  const [backendVersion, setBackendVersion] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const fetchVersion = async () => {
      try {
        const { data } = await getSystemVersion();
        if (!cancelled) {
          setBackendVersion(data.version || null);
        }
      } catch {
        if (!cancelled) {
          setBackendVersion(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    void fetchVersion();
    return () => {
      cancelled = true;
    };
  }, []);

  const backendDisplay = loading
    ? t("common.loading")
    : backendVersion
      ? formatVersion(backendVersion)
      : t("settings.version.unknown");

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("settings.version.title")}</CardTitle>
        <CardDescription>{t("settings.version.description")}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex items-center justify-between rounded-md border px-4 py-3">
          <span className="text-sm font-medium">
            {t("settings.version.frontend")}
          </span>
          <Badge variant="secondary" className="font-mono">
            {formatVersion(__APP_VERSION__)}
          </Badge>
        </div>
        <div className="flex items-center justify-between rounded-md border px-4 py-3">
          <span className="text-sm font-medium">
            {t("settings.version.backend")}
          </span>
          <Badge variant="secondary" className="font-mono">
            {backendDisplay}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
};

export default VersionInfoCard;
