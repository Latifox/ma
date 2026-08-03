import { Boxes, Paperclip } from "lucide-react";

// Non-graph fallback for entities/evidence (MAX-5: "must always ship with
// the list/table equivalent" since force-directed graphs aren't
// screen-reader or keyboard navigable). This IS the primary accessible
// path, not a degraded one — no graph visualization is built in Phase 1.
function describe(value: unknown): string {
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const label = obj.name ?? obj.type ?? obj.id ?? obj.ref;
    if (typeof label === "string") return label;
  }
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

export function EntitiesList({ entities }: { entities: unknown[] }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="flex items-center gap-2 text-sm font-medium text-text-secondary">
        <Boxes size={16} aria-hidden />
        Entities involved ({entities.length})
      </h3>
      {entities.length === 0 ? (
        <p className="text-sm text-text-secondary">No entities recorded.</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm text-text-primary">
          {entities.map((entity, i) => (
            <li key={i} className="rounded-md border border-border-default px-2 py-1.5">
              {describe(entity)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function EvidenceList({ evidenceRefs }: { evidenceRefs: unknown[] }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="flex items-center gap-2 text-sm font-medium text-text-secondary">
        <Paperclip size={16} aria-hidden />
        Evidence ({evidenceRefs.length})
      </h3>
      {evidenceRefs.length === 0 ? (
        <p className="text-sm text-text-secondary">No evidence attached.</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm text-text-primary">
          {evidenceRefs.map((ref, i) => (
            <li key={i} className="rounded-md border border-border-default px-2 py-1.5">
              {describe(ref)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
