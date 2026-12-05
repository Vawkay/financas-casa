"use client";

import { useState, useTransition } from "react";
import { undoAiChange } from "@/app/(app)/historico-ia/actions";
import { Button } from "@/components/ui/button";

export function UndoButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <Button
        type="button"
        size="sm"
        variant="secondary"
        disabled={pending}
        onClick={() => {
          if (!window.confirm("Desfazer esta alteração?")) return;
          start(async () => {
            const result = await undoAiChange(id);
            setError(result.ok ? "" : result.message);
          });
        }}
      >
        {pending ? "Desfazendo..." : "Desfazer"}
      </Button>
      {error && (
        <span className="max-w-56 text-right text-xs text-[var(--negative)]">
          {error}
        </span>
      )}
    </div>
  );
}
