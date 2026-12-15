"use client";

import { useState, type FormEvent } from "react";
import { BottomSheet, Button, ColorSwatchPicker, TextField } from "@/components/ui";
import { SubpageHeader } from "@/components/screens/BackButton";
import { CATEGORY_TASK_COUNTS } from "@/lib/data/mock";
import { useActions, useCategories } from "@/lib/data/store";
import type { Category } from "@/lib/data/types";
import { cn } from "@/lib/utils/cn";
import { PALETTE, tint } from "@/lib/utils/color";

const COLORS: string[] = PALETTE.map((p) => p.hex);
const NAMES = PALETTE.map((p) => p.name);

function CategoryCard({ c, open, onToggle }: { c: Category; open: boolean; onToggle: () => void }) {
  const { setCategoryColor } = useActions();
  const count = CATEGORY_TASK_COUNTS[c.id] ?? 0;
  return (
    <div className={cn("overflow-hidden rounded-18 border-[1.5px]", open ? "border-primary" : "border-divider")}>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex min-h-15 w-full items-center gap-3.5 bg-white px-4 text-left"
      >
        <span aria-hidden="true" className="size-7 rounded-9" style={{ background: c.color }} />
        <span className="flex-1 text-15 font-medium">{c.name}</span>
        <span className="text-12 text-muted">
          {count} {count === 1 ? "task" : "tasks"}
        </span>
      </button>
      {open && (
        <div className="flex flex-col gap-3 px-4 pt-1 pb-4">
          <ColorSwatchPicker
            layout="grid"
            label={`Colour for ${c.name}`}
            colors={COLORS}
            names={NAMES}
            value={c.color}
            onChange={(hex) => setCategoryColor(c.id, hex)}
          />
          <div className="flex items-center gap-2.5 rounded-12 px-3 py-2.5 text-13" style={{ background: tint(c.color, "block") }}>
            <span aria-hidden="true" className="size-2 rounded-full" style={{ background: c.color }} />
            Preview: how {c.name} tasks will look
          </div>
        </div>
      )}
    </div>
  );
}

/** "+ New category": name and colour in a sheet. */
export function NewCategorySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { addCategory } = useActions();
  const [name, setName] = useState("");
  const [color, setColor] = useState(COLORS[1]);
  const [error, setError] = useState("");

  function save(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Give the category a name.");
    addCategory(name.trim(), color);
    setName("");
    setError("");
    onClose();
  }

  return (
    <BottomSheet open={open} onClose={onClose} title="New category">
      <form onSubmit={save} className="flex flex-col gap-4.5" noValidate>
        <TextField label="Name" placeholder="e.g. Side project" value={name} onChange={(e) => setName(e.target.value)} />
        <ColorSwatchPicker layout="grid" label="Colour" colors={COLORS} names={NAMES} value={color} onChange={setColor} />
        {error && (
          <p role="alert" className="text-12 text-danger">
            {error}
          </p>
        )}
        <Button type="submit" size={52} fullWidth>
          Save category
        </Button>
      </form>
    </BottomSheet>
  );
}

export function CategoryList() {
  const categories = useCategories();
  const [open, setOpen] = useState<string | null>(categories[0]?.id ?? null);
  const [adding, setAdding] = useState(false);
  return (
    <>
      {categories.map((c) => (
        <CategoryCard key={c.id} c={c} open={open === c.id} onToggle={() => setOpen(open === c.id ? null : c.id)} />
      ))}
      <button
        type="button"
        onClick={() => setAdding(true)}
        className="h-14 shrink-0 rounded-18 border-[1.5px] border-dashed border-(--color-dashed) bg-white text-14 font-medium text-secondary"
      >
        + New category
      </button>
      <NewCategorySheet open={adding} onClose={() => setAdding(false)} />
    </>
  );
}

export function TaskColoursScreen() {
  return (
    <div className="flex h-dvh flex-col">
      <SubpageHeader title="Task colours" subtitle="Tap a category to change its colour" fallback="/profile" />
      <main className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-5 pb-6">
        <CategoryList />
      </main>
    </div>
  );
}
