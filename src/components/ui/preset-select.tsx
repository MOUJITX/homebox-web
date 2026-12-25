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
  const [activeIndex, setActiveIndex] = useState(0);
  const [navigatedByArrow, setNavigatedByArrow] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [customDraft, setCustomDraft] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const suppressFocusOpenRef = useRef(false);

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
  const showCustomOption = Boolean(allowCreate && trimmedSearch && !exactMatch);
  const totalSelectable = filtered.length + (showCustomOption ? 1 : 0);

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

  useEffect(() => {
    if (!open) return;
    setActiveIndex(totalSelectable > 0 ? 0 : -1);
    setNavigatedByArrow(false);
  }, [open, search, totalSelectable]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex]);

  const closeAndFocusTrigger = () => {
    suppressFocusOpenRef.current = true;
    setOpen(false);
    setSearch("");
    requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  };

  const selectValue = (nextVal: string, restoreFocus = false) => {
    onChange(nextVal);
    if (restoreFocus) {
      closeAndFocusTrigger();
    } else {
      setSearch("");
      setOpen(false);
    }
  };

  const selectActiveOption = () => {
    if (activeIndex >= 0 && activeIndex < filtered.length) {
      selectValue(filtered[activeIndex].value, true);
      return true;
    }
    if (showCustomOption && activeIndex === filtered.length) {
      selectValue(trimmedSearch, true);
      return true;
    }
    if (filtered.length === 1) {
      selectValue(filtered[0].value, true);
      return true;
    }
    if (allowCreate && trimmedSearch) {
      selectValue(trimmedSearch, true);
      return true;
    }
    return false;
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
      <div
        ref={containerRef}
        className="relative min-w-0 flex-1"
        onBlur={(e) => {
          if (
            open &&
            !containerRef.current?.contains(e.relatedTarget as Node | null)
          ) {
            setOpen(false);
            setSearch("");
          }
        }}
      >
        {open ? (
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setNavigatedByArrow(false);
              }}
              placeholder={displayText || placeholder}
              className="h-8 pl-7 pr-7 text-sm"
              autoFocus
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  closeAndFocusTrigger();
                  return;
                }
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  if (totalSelectable > 0) {
                    setNavigatedByArrow(true);
                    setActiveIndex((prev) =>
                      prev < 0 ? 0 : (prev + 1) % totalSelectable,
                    );
                  }
                  return;
                }
                if (e.key === "ArrowUp") {
                  e.preventDefault();
                  if (totalSelectable > 0) {
                    setNavigatedByArrow(true);
                    setActiveIndex((prev) =>
                      prev <= 0 ? totalSelectable - 1 : prev - 1,
                    );
                  }
                  return;
                }
                if (e.key === "Enter") {
                  e.preventDefault();
                  selectActiveOption();
                  return;
                }
                if (e.key === " " && (navigatedByArrow || search === "")) {
                  e.preventDefault();
                  selectActiveOption();
                }
              }}
            />
            <ChevronDownIcon
              className="absolute right-2 top-1/2 size-3.5 -translate-y-1/2 cursor-pointer text-muted-foreground"
              onClick={() => closeAndFocusTrigger()}
            />
          </div>
        ) : (
          <button
            ref={triggerRef}
            type="button"
            className="flex h-8 w-full min-w-0 items-center justify-between gap-1 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none hover:bg-accent/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            onClick={() => setOpen(true)}
            onFocus={() => {
              if (suppressFocusOpenRef.current) {
                suppressFocusOpenRef.current = false;
                return;
              }
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (
                e.key === "ArrowDown" ||
                e.key === "ArrowUp" ||
                e.key === "Enter" ||
                e.key === " "
              ) {
                e.preventDefault();
                setOpen(true);
              } else if (
                (e.key === "Backspace" || e.key === "Delete") &&
                value
              ) {
                e.preventDefault();
                onChange("");
              }
            }}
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
          <div
            role="listbox"
            className="absolute z-50 mt-1 max-h-48 w-full overflow-auto rounded-lg border bg-popover p-1 text-sm shadow-md ring-1 ring-foreground/10"
          >
            {filtered.length === 0 && !showCustomOption ? (
              <div className="px-2 py-2 text-center text-xs text-muted-foreground">
                {emptyMessage ?? t("common.noResults")}
              </div>
            ) : (
              <>
                {filtered.map((opt, index) => {
                  const isActive = index === activeIndex;
                  return (
                    <button
                      key={opt.value}
                      ref={(el) => {
                        optionRefs.current[index] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      tabIndex={-1}
                      className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left outline-none ${
                        isActive
                          ? "bg-accent text-accent-foreground"
                          : "hover:bg-accent hover:text-accent-foreground"
                      }`}
                      onMouseEnter={() => setActiveIndex(index)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        selectValue(opt.value, true);
                      }}
                    >
                      <span className="truncate">{opt.label}</span>
                      {opt.tag && (
                        <span className="shrink-0 rounded bg-muted px-1 py-0.5 text-[10px] text-muted-foreground">
                          {opt.tag}
                        </span>
                      )}
                    </button>
                  );
                })}
                {showCustomOption && (
                  <button
                    ref={(el) => {
                      optionRefs.current[filtered.length] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={activeIndex === filtered.length}
                    tabIndex={-1}
                    className={`flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-xs text-primary outline-none ${
                      activeIndex === filtered.length
                        ? "bg-accent"
                        : "hover:bg-accent"
                    }`}
                    onMouseEnter={() => setActiveIndex(filtered.length)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectValue(trimmedSearch, true);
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
