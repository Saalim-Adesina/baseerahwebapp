"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Filter } from "lucide-react";
import {
  type ColumnDef,
  type ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  type SortingState,
  type VisibilityState,
  useReactTable,
} from "@tanstack/react-table";

type Screening = {
  decision?: string | null;
  recommendation?: string | null;
  weighted_total_score?: number | null;
};

export type DealTableRow = {
  id: string;
  name: string;
  source: string;
  sender_email?: string | null;
  stage?: string | null;
  created_at?: string | null;
  first_pass?: Screening | null;
  full?: Screening | null;
};

export default function DealsTable({
  deals,
  sourcePrefix,
  sourceExact,
  showSenderEmailColumn = false,
  showCreatedAtColumn = false,
  emptyMessage = "No deals found.",
}: {
  deals: DealTableRow[];
  sourcePrefix?: string;
  sourceExact?: string;
  showSenderEmailColumn?: boolean;
  showCreatedAtColumn?: boolean;
  emptyMessage?: string;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});

  const rows = useMemo(
    () =>
      deals
        .filter((deal) => {
          const source = deal.source || "";
          if (sourceExact) return source === sourceExact;
          if (sourcePrefix) return source.startsWith(sourcePrefix);
          return true;
        })
        .map((deal) => ({
          ...deal,
          first_pass_decision: deal.first_pass?.decision || "",
          recommendation: deal.full?.recommendation || "",
          score: deal.full?.weighted_total_score ?? null,
        })),
    [deals, sourceExact, sourcePrefix],
  );
  const uniqueSources = useMemo(
    () => Array.from(new Set(rows.map((row) => row.source).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [rows],
  );

  const columns = useMemo<ColumnDef<(typeof rows)[number]>[]>(
    () => [
      {
        id: "name",
        accessorKey: "name",
        header: "Deal",
        cell: ({ row }) => (
          <Link href={`/vc/deals/${row.original.id}`} className="underline underline-offset-2">
            {row.original.name}
          </Link>
        ),
      },
      {
        id: "source",
        accessorKey: "source",
        header: "Source",
        cell: ({ row }) => <span className="uppercase text-xs tracking-wider">{row.original.source}</span>,
      },
      ...(showSenderEmailColumn
        ? ([
            {
              id: "sender_email",
              accessorKey: "sender_email",
              header: "Email",
              cell: ({ row }) => row.original.sender_email || "—",
            },
          ] satisfies ColumnDef<(typeof rows)[number]>[])
        : []),
      {
        id: "stage",
        accessorKey: "stage",
        header: "Stage",
        cell: ({ row }) => row.original.stage || "—",
      },
      {
        id: "first_pass_decision",
        accessorKey: "first_pass_decision",
        header: "First pass",
        cell: ({ row }) => <Badge value={row.original.first_pass_decision} />,
      },
      {
        id: "recommendation",
        accessorKey: "recommendation",
        header: "Recommendation",
        cell: ({ row }) => row.original.recommendation || "—",
      },
      {
        id: "score",
        accessorKey: "score",
        header: "Score",
        cell: ({ row }) => row.original.score ?? "—",
      },
      ...(showCreatedAtColumn
        ? ([
            {
              id: "created_at",
              accessorKey: "created_at",
              header: "Received",
              cell: ({ row }) => {
                const raw = row.original.created_at;
                if (!raw) return "—";
                const date = new Date(raw);
                if (Number.isNaN(date.getTime())) return "—";
                return date.toLocaleDateString();
              },
            },
          ] satisfies ColumnDef<(typeof rows)[number]>[])
        : []),
    ],
    [showCreatedAtColumn, showSenderEmailColumn],
  );

  const table = useReactTable({
    data: rows,
    columns,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  if (rows.length === 0) {
    return <p className="text-sm text-black/60">{emptyMessage}</p>;
  }

  return (
    <div className="space-y-3">
      <div className={`grid gap-2 ${showSenderEmailColumn ? "md:grid-cols-5" : "md:grid-cols-4"}`}>
        <label className="text-xs uppercase tracking-[0.15em]">
          <span className="inline-flex items-center gap-1">
            Filter source
            {table.getColumn("source")?.getIsFiltered() ? <Filter size={12} /> : null}
          </span>
          <input
            value={(table.getColumn("source")?.getFilterValue() as string) ?? ""}
            onChange={(event) => table.getColumn("source")?.setFilterValue(event.target.value)}
            className="mt-1 w-full border border-black px-2 py-1 text-sm normal-case tracking-normal"
            placeholder="e.g. form:pre-seed"
            list="deal-source-options"
          />
          <datalist id="deal-source-options">
            {uniqueSources.map((source) => (
              <option key={source} value={source} />
            ))}
          </datalist>
        </label>
        <label className="text-xs uppercase tracking-[0.15em]">
          Filter stage
          <input
            value={(table.getColumn("stage")?.getFilterValue() as string) ?? ""}
            onChange={(event) => table.getColumn("stage")?.setFilterValue(event.target.value)}
            className="mt-1 w-full border border-black px-2 py-1 text-sm normal-case tracking-normal"
            placeholder="e.g. MVP"
          />
        </label>
        <label className="text-xs uppercase tracking-[0.15em]">
          Filter recommendation
          <input
            value={(table.getColumn("recommendation")?.getFilterValue() as string) ?? ""}
            onChange={(event) => table.getColumn("recommendation")?.setFilterValue(event.target.value)}
            className="mt-1 w-full border border-black px-2 py-1 text-sm normal-case tracking-normal"
            placeholder="e.g. PASS"
          />
        </label>
        <label className="text-xs uppercase tracking-[0.15em]">
          Filter deal name
          <input
            value={(table.getColumn("name")?.getFilterValue() as string) ?? ""}
            onChange={(event) => table.getColumn("name")?.setFilterValue(event.target.value)}
            className="mt-1 w-full border border-black px-2 py-1 text-sm normal-case tracking-normal"
            placeholder="e.g. zameeli"
          />
        </label>
        {showSenderEmailColumn ? (
          <label className="text-xs uppercase tracking-[0.15em]">
            Filter email
            <input
              value={(table.getColumn("sender_email")?.getFilterValue() as string) ?? ""}
              onChange={(event) => table.getColumn("sender_email")?.setFilterValue(event.target.value)}
              className="mt-1 w-full border border-black px-2 py-1 text-sm normal-case tracking-normal"
              placeholder="founder@startup.com"
            />
          </label>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs uppercase tracking-[0.15em] text-black/60">Columns</span>
        {table.getAllLeafColumns().map((column) => (
          <label key={column.id} className="inline-flex items-center gap-1 border border-black px-2 py-1 text-xs">
            <input
              type="checkbox"
              checked={column.getIsVisible()}
              onChange={column.getToggleVisibilityHandler()}
            />
            {column.columnDef.header as string}
          </label>
        ))}
      </div>

      <table className="w-full border-collapse text-sm">
        <thead>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id} className="border-b border-black text-left uppercase tracking-[0.15em] text-xs">
              {headerGroup.headers.map((header) => {
                const sortState = header.column.getIsSorted();
                const isFiltered = header.column.getIsFiltered();
                return (
                  <th key={header.id} className="py-2 pr-4">
                    {header.isPlaceholder ? null : (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1"
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {isFiltered ? <Filter size={12} /> : null}
                        {sortState === "asc" ? "↑" : sortState === "desc" ? "↓" : ""}
                      </button>
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.length === 0 ? (
            <tr>
              <td colSpan={table.getVisibleLeafColumns().length} className="py-3 text-sm text-black/60">
                No rows match the current filters.
              </td>
            </tr>
          ) : (
            table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="border-b border-black/20 hover:bg-black/5">
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="py-2 pr-4 align-top">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function Badge({ value }: { value?: string | null }) {
  if (!value) return <span className="text-black/40">—</span>;
  const isNo = value.toUpperCase().includes("NO");
  return <span className={`border px-2 py-0.5 text-xs ${isNo ? "border-black bg-black text-white" : "border-black"}`}>{value}</span>;
}
