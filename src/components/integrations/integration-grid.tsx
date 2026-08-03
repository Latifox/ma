"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plug } from "lucide-react";
import { IntegrationStatusChip } from "@/components/ui/badge";
import { SearchBox } from "@/components/ui/search-box";
import { EmptyState } from "@/components/ui/empty-state";
import { formatRelativeTime, titleCase } from "@/lib/view/format";
import type { IntegrationListItem } from "@/lib/view/integrations";

export function IntegrationGrid({ integrations }: { integrations: IntegrationListItem[] }) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(
    () => integrations.filter((i) => !search || i.name.toLowerCase().includes(search.toLowerCase())),
    [integrations, search]
  );

  if (integrations.length === 0) {
    return (
      <EmptyState
        Icon={Plug}
        title="Connect your first integration to start seeing signals"
        description="Identity, endpoint, cloud, network, and SaaS sources all onboard the same way — least-privilege scopes, a connection test, then live health."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <SearchBox value={search} onChange={setSearch} placeholder="Search integrations by name" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((integration) => (
          <Link
            key={integration.id}
            href={`/integrations/${integration.id}`}
            className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface p-4 shadow-sm hover:border-brand-primary"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-text-primary">{integration.name}</p>
                <p className="text-xs text-text-secondary">{titleCase(integration.connectorType)}</p>
              </div>
              <IntegrationStatusChip status={integration.status} />
            </div>
            <p className="text-xs text-text-secondary">
              {integration.healthCheckedAt
                ? `Last checked ${formatRelativeTime(integration.healthCheckedAt)}`
                : "Not tested yet"}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
