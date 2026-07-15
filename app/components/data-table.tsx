"use client";

import React from "react";

export type DataColumn<T> = {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
};

type DataTableProps<T> = {
  columns: DataColumn<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
  emptyMessage?: string;
};

export function DataTable<T>({ columns, rows, rowKey, emptyMessage = "No records yet." }: DataTableProps<T>) {
  return (
    <div className="rounded-md border border-black overflow-hidden">
      <table className="w-full text-sm border-collapse">
        <thead className="bg-black text-white">
          <tr>
            {columns.map((column) => (
              <th key={column.key} className="text-left p-3 font-semibold border-r border-white last:border-r-0">
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="p-4 text-gray-600 bg-white">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row, index) => (
              <tr key={rowKey(row, index)} className="bg-white border-t border-black">
                {columns.map((column) => (
                  <td key={column.key} className="align-top p-3 border-r border-black last:border-r-0">
                    {column.render(row)}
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

