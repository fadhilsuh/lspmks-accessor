import type * as React from "react";
import { cn } from "@/shared/lib/cn";

/** A plain table that scrolls sideways inside its container. */
export function Table({
  columns,
  className,
  children,
  ...props
}: React.ComponentProps<"table"> & { columns: string[] }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn("w-full text-left text-sm", className)} {...props}>
        <thead className="text-xs text-muted-foreground">
          <tr className="border-b">
            {columns.map((column) => (
              <th key={column} className="px-2 py-2 font-medium whitespace-nowrap">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-b [&>tr:last-child]:border-0 [&_td]:px-2 [&_td]:py-3 [&_td]:align-top">
          {children}
        </tbody>
      </table>
    </div>
  );
}
