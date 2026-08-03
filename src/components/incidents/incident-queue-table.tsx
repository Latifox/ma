"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { SeverityBadge, IncidentStatusChip } from "@/components/ui/badge";
import { SearchBox } from "@/components/ui/search-box";
import { formatRelativeTime } from "@/lib/view/format";
import type { IncidentListItem } from "@/lib/view/incidents";
import { EmptyState } from "@/components/ui/empty-state";
import { Inbox } from "lucide-react";

const SEVERITIES = ["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const;

export function IncidentQueueTable({ incidents }: { incidents: IncidentListItem[] }) {
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState<string>("");

  const filtered = useMemo(() => {
    return incidents.filter((incident) => {
      if (severity && incident.severity !== severity) return false;
      if (search && !incident.title.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [incidents, search, severity]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <SearchBox value={search} onChange={setSearch} placeholder="Search incidents by title" />
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          aria-label="Filter by severity"
          className="rounded-md border border-border-default bg-surface px-3 py-2 text-sm text-text-primary"
        >
          <option value="">All severities</option>
          {SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {s.charAt(0) + s.slice(1).toLowerCase()}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          Icon={Inbox}
          title="No incidents match"
          description="Try a different search term, severity filter, or status tab."
        />
      ) : (
        <>
          {/* Desktop table */}
          <table className="hidden w-full text-sm md:table">
            <thead>
              <tr className="text-left text-text-secondary">
                <th scope="col" className="border-b border-border-default py-2 font-medium">Severity</th>
                <th scope="col" className="border-b border-border-default py-2 font-medium">Title</th>
                <th scope="col" className="border-b border-border-default py-2 font-medium">Status</th>
                <th scope="col" className="border-b border-border-default py-2 font-medium">Confidence</th>
                <th scope="col" className="border-b border-border-default py-2 font-medium">Source</th>
                <th scope="col" className="border-b border-border-default py-2 font-medium">Entities</th>
                <th scope="col" className="border-b border-border-default py-2 font-medium">Age</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((incident) => (
                <tr key={incident.id} className="hover:bg-surface-raised">
                  <td className="border-b border-border-default py-2">
                    <SeverityBadge severity={incident.severity as never} />
                  </td>
                  <td className="relative border-b border-border-default py-2 font-medium text-text-primary">
                    <Link href={`/incidents/${incident.id}`} className="hover:underline">
                      {incident.title}
                    </Link>
                  </td>
                  <td className="border-b border-border-default py-2">
                    <IncidentStatusChip status={incident.status} />
                  </td>
                  <td className="border-b border-border-default py-2 text-text-primary">{incident.confidence}%</td>
                  <td className="border-b border-border-default py-2 text-text-secondary">{incident.source}</td>
                  <td className="border-b border-border-default py-2 text-text-secondary">{incident.entityCount}</td>
                  <td className="border-b border-border-default py-2 text-text-secondary">
                    {formatRelativeTime(incident.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Mobile stacked cards */}
          <ul className="flex flex-col gap-3 md:hidden">
            {filtered.map((incident) => (
              <li key={incident.id}>
                <Link
                  href={`/incidents/${incident.id}`}
                  className="flex flex-col gap-2 rounded-lg border border-border-default bg-surface p-4"
                >
                  <div className="flex items-center justify-between">
                    <SeverityBadge severity={incident.severity as never} />
                    <IncidentStatusChip status={incident.status} />
                  </div>
                  <p className="text-sm font-medium text-text-primary">{incident.title}</p>
                  <div className="flex items-center justify-between text-xs text-text-secondary">
                    <span>{incident.source}</span>
                    <span>{formatRelativeTime(incident.createdAt)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
