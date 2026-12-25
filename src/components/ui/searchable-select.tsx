import { useState, useRef, useEffect } from "react";
import { SearchIcon, ChevronDownIcon, XIcon, LoaderIcon } from "lucide-react";
import { Input } from "@/components/ui/input";

type Option = {
  value: number;
  label: string;
  tag?: string;
};

type SearchableSelectProps = {
  value: number | null;
  onChange: (value: number | null) => void;
  options: Option[];
  placeholder?: string;
  emptyMessage?: string;
  onSearch?: (query: string) => void;
  loading?: boolean;
};

const SearchableSelect = ({
  value,
  onChange,
  options,
  placeholder = "Search...",
  emptyMessage = "No results",
  onSearch,
  loading = false,
}: SearchableSelectProps) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [navigatedByArrow, setNavigatedByArrow] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const suppressFocusOpenRef = useRef(false);

  const selected = options.find((o) => o.value === value);

  const filtered = search
    ? options.filter(
        (o) =>
          o.label.toLowerCase().includes(search.toLowerCase()) ||
          (o.tag && o.tag.toLowerCase().includes(search.toLowerCase())),
      )
    : options;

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
    setActiveIndex(filtered.length > 0 ? 0 : -1);
    setNavigatedByArrow(false);
  }, [open, search, filtered.length]);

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

  const selectOption = (opt: Option, restoreFocus = false) => {
    onChange(opt.value);
    if (restoreFocus) {
      closeAndFocusTrigger();
    } else {
      setSearch("");
      setOpen(false);
    }
  };

  const selectActiveOption = () => {
    if (activeIndex >= 0 && activeIndex < filtered.length) {
      selectOption(filtered[activeIndex], true);
      return true;
    }
    if (filtered.length === 1) {
      selectOption(filtered[0], true);
      return true;
    }
    return false;
  };

  const clearSelection = () => {
    onChange(null);
    setSearch("");
    setOpen(false);
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full"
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
            ref={inputRef}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setNavigatedByArrow(false);
              onSearch?.(e.target.value);
            }}
            placeholder={selected?.label ?? placeholder}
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
                if (filtered.length > 0) {
                  setNavigatedByArrow(true);
                  setActiveIndex((prev) =>
                    prev < 0 ? 0 : (prev + 1) % filtered.length,
                  );
                }
                return;
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                if (filtered.length > 0) {
                  setNavigatedByArrow(true);
                  setActiveIndex((prev) =>
                    prev <= 0 ? filtered.length - 1 : prev - 1,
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
          {loading ? (
            <LoaderIcon className="absolute right-2 top-1/2 size-3.5 -translate-y-1/2 animate-spin text-muted-foreground" />
          ) : (
            <ChevronDownIcon
              className="absolute right-2 top-1/2 size-3.5 -translate-y-1/2 cursor-pointer text-muted-foreground"
              onClick={() => closeAndFocusTrigger()}
            />
          )}
        </div>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          className="flex h-8 w-full items-center justify-between rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none hover:bg-accent/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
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
              value != null
            ) {
              e.preventDefault();
              clearSelection();
            }
          }}
        >
          <span className={selected ? "" : "text-muted-foreground"}>
            {selected ? (
              <span className="flex items-center gap-2">
                {selected.label}
                {selected.tag && (
                  <span className="rounded bg-muted px-1 py-0.5 text-[10px] text-muted-foreground">
                    {selected.tag}
                  </span>
                )}
              </span>
            ) : (
              placeholder
            )}
          </span>
          {selected && value != null ? (
            <XIcon
              className="size-3.5 opacity-50 hover:opacity-100"
              onClick={(e) => {
                e.stopPropagation();
                clearSelection();
              }}
            />
          ) : (
            <ChevronDownIcon className="size-4 opacity-50" />
          )}
        </button>
      )}

      {open && (
        <div
          role="listbox"
          className="absolute z-50 mt-1 max-h-48 w-full overflow-auto rounded-lg border bg-popover p-1 text-sm shadow-md ring-1 ring-foreground/10"
        >
          {loading ? (
            <div className="flex items-center justify-center gap-2 px-2 py-4 text-xs text-muted-foreground">
              <LoaderIcon className="size-3.5 animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-2 py-2 text-center text-xs text-muted-foreground">
              {emptyMessage}
            </div>
          ) : (
            filtered.map((opt, index) => {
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
                  className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left outline-none ${
                    isActive
                      ? "bg-accent text-accent-foreground"
                      : "hover:bg-accent hover:text-accent-foreground"
                  }`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectOption(opt, true);
                  }}
                >
                  <span>{opt.label}</span>
                  {opt.tag && (
                    <span className="ml-2 shrink-0 rounded bg-muted px-1 py-0.5 text-[10px] text-muted-foreground">
                      {opt.tag}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export { SearchableSelect, type Option };
