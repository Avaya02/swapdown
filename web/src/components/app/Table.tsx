import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A table that scrolls sideways by itself when the screen is too narrow for it. */
export function Table({ children, minWidth = "" }: { children: ReactNode; minWidth?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className={`w-full text-left text-[14px] tabular-nums ${minWidth}`}>{children}</table>
    </div>
  );
}

type CellProps = { children?: ReactNode; right?: boolean; className?: string };

export function Head({ children, right = false, className = "" }: CellProps) {
  return (
    <th scope="col" className={cn("h-10 px-3 text-[13px] font-normal whitespace-nowrap text-text/60 first:pl-5 last:pr-5", right && "text-right", className)}>
      {children}
    </th>
  );
}

export function Cell({ children, right = false, className = "" }: CellProps) {
  return <td className={`h-12 px-3 whitespace-nowrap first:pl-5 last:pr-5 ${right ? "text-right" : ""} ${className}`}>{children}</td>;
}

export const ROW = "border-t border-white/[0.07]";

/** A preview from the server is the first line and the last words of a long text. */
function splitPreview(preview: string): [string, string] {
  const [start, end] = preview.split(" … ", 2);
  // The last words were cut at a letter, so the first piece is half a word.
  return [start, end ? `… ${end.slice(end.search(/\s/) + 1)}` : ""];
}

/** The cell that names a row and opens it. Its link covers the whole row. */
export function OpenCell({ preview, href }: { preview: string; href: string }) {
  const [start, end] = splitPreview(preview);
  return (
    <td className="h-12 w-full max-w-0 min-w-56 pr-3 pl-5">
      <Link href={href} scroll={false} className="flex min-w-0 gap-3 after:absolute after:inset-0">
        <span className={end ? "truncate sm:max-w-[60%] sm:shrink-0" : "truncate"}>{start}</span>
        <span className="hidden truncate text-text/50 sm:block">{end}</span>
      </Link>
    </td>
  );
}

export const OPEN_ROW = `relative ${ROW} transition-colors hover:bg-white/[0.03]`;
