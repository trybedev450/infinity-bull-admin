"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export type MemberOption = { id: string; fullName: string; membershipId: string };

/** Search-as-you-type member picker. Submits the chosen member's id as a hidden input. */
export function MemberPicker({ name, defaultValue, excludeId, placeholder = "Search by name or Membership ID", required }: {
  name: string;
  defaultValue?: MemberOption | null;
  excludeId?: string;
  placeholder?: string;
  required?: boolean;
}) {
  const [selected, setSelected] = useState<MemberOption | null>(defaultValue ?? null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MemberOption[]>([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (query.trim().length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      const res = await fetch(`/api/members/search?q=${encodeURIComponent(query.trim())}`, { signal: ctrl.signal }).catch(() => null);
      if (res?.ok) setResults(((await res.json()) as MemberOption[]).filter((m) => m.id !== excludeId));
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, excludeId]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  if (selected) {
    return (
      <div className="flex h-8 items-center justify-between rounded-lg border px-2.5 text-sm">
        <input type="hidden" name={name} value={selected.id} />
        <span>
          {selected.fullName} <span className="text-muted-foreground">· {selected.membershipId}</span>
        </span>
        <Button type="button" variant="ghost" size="icon-xs" aria-label="Clear" onClick={() => setSelected(null)}>
          <X />
        </Button>
      </div>
    );
  }

  return (
    <div className="relative" ref={boxRef}>
      <Input
        value={query}
        placeholder={placeholder}
        required={required}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          if (e.target.value.trim().length < 2) setResults([]);
        }}
        onFocus={() => setOpen(true)}
      />
      {open && query.trim().length >= 2 && (
        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border bg-popover shadow-md">
          {results.length === 0 ? (
            <div className="px-3 py-2 text-sm text-muted-foreground">No members found</div>
          ) : (
            results.map((m) => (
              <button
                key={m.id}
                type="button"
                className="block w-full px-3 py-2 text-left text-sm hover:bg-muted"
                onClick={() => {
                  setSelected(m);
                  setOpen(false);
                  setQuery("");
                }}
              >
                {m.fullName} <span className="text-muted-foreground">· {m.membershipId}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
