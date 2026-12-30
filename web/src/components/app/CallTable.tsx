import { shortDate } from "@/lib/format";
import type { CallSummary } from "@/lib/app";
import { Cell, Head, OPEN_ROW, OpenCell, Table } from "./Table";

export function CallTable({ calls }: { calls: CallSummary[] }) {
  return (
    <Table>
      <thead>
        <tr>
          <Head>Call</Head>
          <Head className="hidden sm:table-cell">Model</Head>
          <Head className="hidden lg:table-cell">Job</Head>
          <Head right>Date</Head>
        </tr>
      </thead>
      <tbody>
        {calls.map((call) => (
          <tr key={call.id} className={OPEN_ROW}>
            <OpenCell preview={call.preview} href={`/app/calls?open=${call.id}`} />
            <Cell className="hidden text-text/75 sm:table-cell">{call.model}</Cell>
            <Cell className="hidden text-text/75 lg:table-cell">{call.job_name ?? "Not named"}</Cell>
            <Cell className="text-text/60" right>
              {shortDate(call.called_at)}
            </Cell>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
