import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDownIcon, PlusIcon, SearchIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverPopup, PopoverTrigger } from "@/components/ui/popover";

export interface PresetOption {
  value: string;
  label?: string;
  tag?: string;
}

interface PresetSelectProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly options: ReadonlyArray<string | PresetOption>;
  readonly placeholder?: string;
  readonly allowCreate?: boolean;
  readonly createPlaceholder?: string;
  readonly emptyMessage?: string;
}

const PresetSelect = ({
  value,
  onChange,
  options,
  placeholder,
  allowCreate = false,
  createPlaceholder,
  emptyMessage,
}: PresetSelectProps) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [customDraft, setCustomDraft] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const normalizedOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ value: string; label: string; tag?: string }> = [];
    for (const raw of options) {
      const opt =
        typeof raw === "string"
          ? { value: raw, label: raw }
          : { value: raw.value, label: raw.label ?? raw.value, tag: raw.tag };
      if (!opt.value || seen.has(opt.value)) continue;
      seen.add(opt.value);
      list.push(opt);
    }
    return list;
  }, [options]);

  const selected = normalizedOptions.find((o) => o.value === value);
  const displayText = selected?.label ?? value;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.tag && o.tag.toLowerCase().includes(q)),
    );
  }, [normalizedOptions, search]);

  const trimmedSearch = search.trim();
  const exactMatch = normalizedOptions.some(
    (o) => o.value.toLowerCase() === trimmedSearch.toLowerCase(),
  );

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setSearch("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectValue = (nextVal: string) => {
    onChange(nextVal);
    setSearch("");
    setOpen(false);
  };

  const handleConfirmCreate = () => {
    const trimmed = customDraft.trim();
    if (!trimmed) return;
    onChange(trimmed);
    setCustomDraft("");
    setCreateOpen(false);
  };

  return (
    <div className="flex w-full min-w-0 items-center gap-1">
      <div ref={containerRef} className="relative min-w-0 flex-1">
        {open ? (
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={displayText || placeholder}
              className="h-8 pl-7 pr-7 text-sm"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setOpen(false);
                  setSearch("");
                }
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (filtered.length === 1) {
                    selectValue(filtered[0].value);
                  } else if (allowCreate && trimmedSearch) {
                    selectValue(trimmedSearch);
                  }
                }
              }}
            />
            <ChevronDownIcon
              className="absolute right-2 top-1/2 size-3.5 -translate-y-1/2 cursor-pointer text-muted-foreground"
              onClick={() => {
                setOpen(false);
                setSearch("");
              }}
            />
          </div>
        ) : (
          <button
            type="button"
            className="flex h-8 w-full min-w-0 items-center justify-between gap-1 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none hover:bg-accent/50"
            onClick={() => setOpen(true)}
          >
            <span
              className={
                displayText ? "truncate" : "truncate text-muted-foreground"
              }
            >
              {displayText || placeholder || ""}
            </span>
            {value ? (
              <XIcon
                className="size-3.5 shrink-0 opacity-50 hover:opacity-100"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange("");
                }}
              />
            ) : (
              <ChevronDownIcon className="size-4 shrink-0 opacity-50" />
            )}
          </button>
        )}

        {open && (
          <div className="absolute z-50 mt-1 max-h-48 w-full overflow-auto rounded-lg border bg-popover p-1 text-sm shadow-md ring-1 ring-foreground/10">
            {filtered.length === 0 && !(allowCreate && trimmedSearch) ? (
              <div className="px-2 py-2 text-center text-xs text-muted-foreground">
                {emptyMessage ?? t("common.noResults")}
              </div>
            ) : (
              <>
                {filtered.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left outline-none hover:bg-accent hover:text-accent-foreground"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectValue(opt.value);
                    }}
                  >
                    <span className="truncate">{opt.label}</span>
                    {opt.tag && (
                      <span className="shrink-0 rounded bg-muted px-1 py-0.5 text-[10px] text-muted-foreground">
                        {opt.tag}
                      </span>
                    )}
                  </button>
                ))}
                {allowCreate && trimmedSearch && !exactMatch && (
                  <button
                    type="button"
                    className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-xs text-primary outline-none hover:bg-accent"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectValue(trimmedSearch);
                    }}
                  >
                    <PlusIcon className="size-3.5 shrink-0" />
                    <span className="truncate">
                      {t("common.useCustomValue", { value: trimmedSearch })}
                    </span>
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {allowCreate && (
        <Popover
          open={createOpen}
          onOpenChange={(nextOpen) => {
            setCreateOpen(nextOpen);
            if (!nextOpen) setCustomDraft("");
          }}
        >
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8 shrink-0"
                title={t("common.addCustomOption")}
              />
            }
          >
            <PlusIcon className="size-3.5" />
          </PopoverTrigger>
          <PopoverPopup side="top" align="end" className="w-60 p-2.5">
            <div className="flex gap-1.5">
              <Input
                value={customDraft}
                onChange={(e) => setCustomDraft(e.target.value)}
                placeholder={
                  createPlaceholder ??
                  placeholder ??
                  t("common.addCustomOption")
                }
                className="h-8 text-xs"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleConfirmCreate();
                  }
                }}
              />
              <Button
                type="button"
                size="sm"
                className="h-8 shrink-0 px-2.5 text-xs"
                disabled={!customDraft.trim()}
                onClick={handleConfirmCreate}
              >
                {t("common.confirm")}
              </Button>
            </div>
          </PopoverPopup>
        </Popover>
      )}
    </div>
  );
};

export { PresetSelect };
