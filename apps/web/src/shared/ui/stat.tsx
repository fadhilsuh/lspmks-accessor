import type { ReactNode } from "react";
import { Card, CardContent } from "@/shared/ui/card";

/** One headline number. */
export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <Card size="sm">
      <CardContent>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </CardContent>
    </Card>
  );
}
