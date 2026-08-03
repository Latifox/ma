"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, SlidersHorizontal, Target, Code2, Sparkles, Plus } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Field, inputClassName } from "@/components/ui/form";
import { api, ApiClientError } from "@/lib/api/browser-client";
import type { RuleType } from "@/generated/prisma/enums";
import { titleCase } from "@/lib/view/format";

const TYPE_META: Array<{ value: RuleType; Icon: LucideIcon; description: string }> = [
  { value: "QUERY", Icon: Search, description: "Match events against a saved query." },
  { value: "THRESHOLD", Icon: SlidersHorizontal, description: "Fire when a metric crosses a limit." },
  { value: "THREAT_MATCH", Icon: Target, description: "Match against a threat-intel indicator list." },
  { value: "CODE", Icon: Code2, description: "Custom detection logic." },
  { value: "AI_ASSISTED", Icon: Sparkles, description: "AI-assisted pattern detection." },
];

const DEFAULT_DEFINITION = "{\n  \n}";

export function CreateRuleDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [ruleType, setRuleType] = useState<RuleType | null>(null);
  const [name, setName] = useState("");
  const [definition, setDefinition] = useState(DEFAULT_DEFINITION);
  const [changeNote, setChangeNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  function reset() {
    setOpen(false);
    setRuleType(null);
    setName("");
    setDefinition(DEFAULT_DEFINITION);
    setChangeNote("");
    setError(undefined);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ruleType) return;
    setError(undefined);

    let parsedDefinition: Record<string, unknown>;
    try {
      parsedDefinition = JSON.parse(definition);
    } catch {
      setError("Definition must be valid JSON.");
      return;
    }

    setPending(true);
    try {
      const rule = await api.post<{ id: string }>("/api/v1/rules", {
        name,
        ruleType,
        definition: parsedDefinition,
        changeNote: changeNote || undefined,
      });
      reset();
      router.push(`/rules/${rule.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to create rule.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-md bg-brand-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90"
      >
        <Plus size={16} aria-hidden />
        New rule
      </button>

      {open ? (
        <Modal title={ruleType ? `New ${titleCase(ruleType)} rule` : "Choose a rule type"} onClose={reset}>
          {!ruleType ? (
            <div className="flex flex-col gap-2">
              {TYPE_META.map(({ value, Icon, description }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRuleType(value)}
                  className="flex items-start gap-3 rounded-md border border-border-default p-3 text-left hover:border-brand-primary hover:bg-surface"
                >
                  <Icon size={20} className="mt-0.5 text-brand-primary" aria-hidden />
                  <span>
                    <span className="block text-sm font-medium text-text-primary">{titleCase(value)}</span>
                    <span className="block text-xs text-text-secondary">{description}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <form onSubmit={onSubmit} className="flex flex-col gap-4">
              {error ? (
                <p role="alert" className="rounded-md border border-status-error/40 bg-status-error/10 px-3 py-2 text-sm text-status-error">
                  {error}
                </p>
              ) : null}
              <Field label="Name" name="name">
                <input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className={inputClassName()}
                />
              </Field>
              <Field label="Definition (JSON)" name="definition">
                <textarea
                  id="definition"
                  value={definition}
                  onChange={(e) => setDefinition(e.target.value)}
                  rows={6}
                  className={`${inputClassName()} font-mono`}
                />
              </Field>
              <Field label="Change note (optional)" name="changeNote">
                <input
                  id="changeNote"
                  value={changeNote}
                  onChange={(e) => setChangeNote(e.target.value)}
                  className={inputClassName()}
                />
              </Field>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRuleType(null)}
                  className="rounded-md px-3 py-2 text-sm text-text-secondary hover:bg-surface"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={pending || !name.trim()}
                  className="rounded-md bg-brand-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                >
                  {pending ? "Creating…" : "Create as draft"}
                </button>
              </div>
            </form>
          )}
        </Modal>
      ) : null}
    </>
  );
}
