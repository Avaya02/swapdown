"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { countText, useApp, type Example, type ExamplePage, type Job, type Split } from "@/lib/app";
import { AnswerCard, TextCard } from "./Answer";
import { BackLink, Card, Empty, Loaded, PageTitle, Pager, Tabs } from "./parts";
import { useJob } from "./Shell";
import { Cell, Head, OPEN_ROW, OpenCell, Table } from "./Table";

export function TrainingData() {
  const job = useJob();
  const openId = useSearchParams().get("open");
  // Kept here, so going back from an example returns to the same list.
  const [view, setView] = useState<{ split: Split; page: number }>({ split: "train", page: 0 });
  if (openId) return <OpenExample id={openId} />;
  return (
    <>
      <PageTitle title="Training data">
        Checked examples a small model learns from: what it reads, and the answer it should give. No exam question is among them.
      </PageTitle>
      {job && job.train_examples > 0 ? (
        <Examples job={job} view={view} onView={setView} />
      ) : (
        <Empty title="No training examples yet">They appear here once a model is trained for this job.</Empty>
      )}
    </>
  );
}

const SPLITS: Record<Split, { title: string; note: string }> = {
  train: { title: "Examples to learn from", note: "The model trains on these." },
  validation: { title: "Examples kept aside", note: "Never trained on. During training they show whether the model learns the job or only memorises." },
};

type ExamplesProps = { job: Job; view: { split: Split; page: number }; onView: (view: { split: Split; page: number }) => void };

function Examples({ job, view: { split, page }, onView }: ExamplesProps) {
  const state = useApp<ExamplePage>(`/jobs/${job.id}/examples?split=${split}&page=${page}`);
  const tabs: { id: Split; name: string }[] = [
    { id: "train", name: `To learn from (${countText(job.train_examples)})` },
    { id: "validation", name: `Kept aside (${countText(job.validation_examples)})` },
  ];
  return (
    <>
      <div className="mb-4">
        <Tabs name="Examples" tabs={tabs} open={split} onOpen={(next) => onView({ split: next, page: 0 })} />
      </div>
      <Loaded state={state} empty="No examples here">
        {(data) => (
          <>
            <Card title={SPLITS[split].title} note={SPLITS[split].note} flush>
              <Table>
                <thead>
                  <tr>
                    <Head>What it reads</Head>
                    <Head right>Example</Head>
                  </tr>
                </thead>
                <tbody>
                  {data.examples.map((row) => (
                    <tr key={row.id} className={OPEN_ROW}>
                      <OpenCell preview={row.preview} href={`/app/training-data?open=${row.id}`} />
                      <Cell right className="text-text/60">
                        {countText(row.position + 1)}
                      </Cell>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
            <Pager page={page} total={data.total} onPage={(next) => onView({ split, page: next })} />
          </>
        )}
      </Loaded>
    </>
  );
}

function OpenExample({ id }: { id: string }) {
  const state = useApp<Example>(`/examples/${id}`);
  return (
    <article>
      <BackLink href="/app/training-data">All examples</BackLink>
      <Loaded state={state} empty="This example is gone">
        {({ messages }) => {
          const said = (role: string) => messages.filter((message) => message.role === role).map((message) => message.content).join("\n\n");
          return (
            <>
              <PageTitle title="One training example">The model reads the left side and learns to give the answer on the right.</PageTitle>
              <div className="grid items-start gap-6 xl:grid-cols-2">
                <TextCard title="What it reads" text={said("user")} />
                <AnswerCard title="The answer to learn" text={said("assistant")} />
              </div>
              <div className="mt-6">
                <TextCard title="Instructions, the same for every example" text={said("system")} />
              </div>
            </>
          );
        }}
      </Loaded>
    </article>
  );
}
