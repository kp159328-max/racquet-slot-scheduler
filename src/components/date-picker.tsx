import { CalendarIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDate } from "@/lib/booking";
import { cn } from "@/lib/utils";

function toLocalDate(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}
function fromLocalDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Date picker over plain YYYY-MM-DD strings. */
export function DatePicker(props: {
  value: string;
  onChange: (value: string) => void;
  min: string;
  max?: string;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const before = toLocalDate(props.min);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-label={props.label ?? "Pick a date"}
          className={cn("justify-start font-medium", props.className)}
        >
          <CalendarIcon />
          {formatDate(props.value)}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={toLocalDate(props.value)}
          defaultMonth={toLocalDate(props.value)}
          disabled={props.max ? { before, after: toLocalDate(props.max) } : { before }}
          onSelect={(date) => {
            if (!date) return;
            props.onChange(fromLocalDate(date));
            setOpen(false);
          }}
          className="pointer-events-auto p-3"
        />
      </PopoverContent>
    </Popover>
  );
}
