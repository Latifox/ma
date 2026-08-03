import { FileText, ShieldAlert, RotateCcw, CheckCircle2 } from "lucide-react";
import { formatDateTime } from "@/lib/view/format";
import type { IncidentNote } from "@/lib/view/incidents";

interface TimelineEntry {
  key: string;
  at: string;
  kind: "opened" | "note" | "resolved" | "reopened";
  body: string;
}

export function Timeline({
  createdAt,
  resolvedAt,
  reopenedCount,
  notes,
  source,
}: {
  createdAt: string;
  resolvedAt: string | null;
  reopenedCount: number;
  notes: IncidentNote[];
  source: string;
}) {
  const entries: TimelineEntry[] = [
    { key: "opened", at: createdAt, kind: "opened", body: `Opened from ${source}` },
    ...notes.map((n, i) => ({ key: `note-${i}`, at: n.at, kind: "note" as const, body: n.body })),
  ];
  if (resolvedAt) {
    entries.push({ key: "resolved", at: resolvedAt, kind: "resolved", body: "Marked resolved" });
  }
  if (reopenedCount > 0) {
    entries.push({
      key: "reopened",
      at: resolvedAt ?? createdAt,
      kind: "reopened",
      body: `Reopened ${reopenedCount} time${reopenedCount === 1 ? "" : "s"}`,
    });
  }
  entries.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  const ICONS = { opened: ShieldAlert, note: FileText, resolved: CheckCircle2, reopened: RotateCcw };

  return (
    <ol className="flex flex-col gap-4" aria-label="Incident timeline">
      {entries.map((entry) => {
        const Icon = ICONS[entry.kind];
        return (
          <li key={entry.key} className="flex gap-3">
            <Icon size={16} className="mt-0.5 shrink-0 text-text-secondary" aria-hidden />
            <div className="flex flex-col gap-0.5">
              <p className="text-sm text-text-primary">{entry.body}</p>
              <p className="text-xs text-text-secondary">{formatDateTime(entry.at)}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
