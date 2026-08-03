"use client";

import { useState } from "react";

// Every chart ships a "View as table" toggle producing an equivalent table
// with proper <th scope> — this is the primary accessible path for chart
// data (MAX-5 accessibility notes), not an afterthought.
export function BarChart({
  title,
  data,
}: {
  title: string;
  data: Array<{ label: string; value: number }>;
}) {
  const [asTable, setAsTable] = useState(false);
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-medium text-text-secondary">{title}</h3>
        <button
          type="button"
          onClick={() => setAsTable((v) => !v)}
          className="text-xs font-medium text-brand-primary underline underline-offset-2"
        >
          {asTable ? "View as chart" : "View as table"}
        </button>
      </div>
      {asTable ? (
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th scope="col" className="border-b border-border-default py-1 text-left font-medium text-text-secondary">
                Day
              </th>
              <th scope="col" className="border-b border-border-default py-1 text-right font-medium text-text-secondary">
                Incidents
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.label}>
                <td className="py-1 text-text-primary">{d.label}</td>
                <td className="py-1 text-right text-text-primary">{d.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="flex h-40 items-end gap-2" role="img" aria-label={`${title}: ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}>
          {data.map((d) => (
            <div key={d.label} className="flex flex-1 flex-col items-center gap-1">
              <div
                className="w-full rounded-t bg-brand-primary motion-reduce:transition-none"
                style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value > 0 ? "4px" : "1px" }}
              />
              <span className="text-[11px] text-text-secondary">{d.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
