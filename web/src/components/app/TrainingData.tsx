"use client";

import { useState } from "react";
import { countText, tidyJson, useApp, type Example, type ExamplePage, type Job, type Split } from "@/lib/app";
import { Empty, Text } from "../results/parts";
import { ListAndDetail, Loaded, PageTitle, Pager, RowList } from "./parts";
import { useJob } from "./Shell";

export function TrainingData() {
  const job = useJob();
  return (
    <>
      <PageTitle title="Training data">
        Checked examples a small model learns from: what it reads, and the answer it should give. No exam question is ever
        among them.
      </PageTitle>
      {job && job.train_examples > 0 ? <Examples job={job} /> : <Empty>No training examples for this job yet.</Empty>}
    </>
  );
}

function Examples({ job }: { job: Job }) {
  const [split, setSplit] = useState<Split>("train");
  const [page, setPage] = useState(0);
  const path = `/jobs/${job.id}/examples?split=${split}&page=${page}`;
  const state = useApp<ExamplePage>(path);
  const tabs: { split: Split; name: string }[] = [
    { split: "train", name: `To learn from (${countText(job.train_examples)})` },
    { split: "validation", name: `Kept aside (${countText(job.validation_examples)})` },
  ];
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.split}
            type="button"
            aria-pressed={tab.split === split}
            onClick={() => {
              setSplit(tab.split);
              setPage(0);
            }}
            className={`rounded-full px-4 py-2 text-[14px] transition-colors ${
              tab.split === split ? "bg-white/[0.1] text-text" : "text-text/60 hover:text-text"
            }`}
          >
            {tab.name}
          </button>
        ))}
      </div>
      <p className="mb-6 max-w-2xl text-[14px] leading-6 text-text/60">
        {split === "train"
          ? "The model trains on these."
          : "The model never trains on these. During training they show whether it is learning the job or memorising."}
      </p>
      <Loaded state={state} empty="No examples here.">
        {(data) => <ExampleList key={path} data={data} page={page} onPage={setPage} />}
      </Loaded>
    </>
  );
}

function ExampleList({ data, page, onPage }: { data: ExamplePage; page: number; onPage: (page: number) => void }) {
  const [openId, setOpenId] = useState(data.examples[0]?.id);
  if (!openId) return <Empty>No examples here.</Empty>;
  const rows = data.examples.map((row) => ({ id: row.id, preview: row.preview, note: `Example ${countText(row.position + 1)}` }));
  return (
    <ListAndDetail
      list={
        <>
          <RowList name="Examples" rows={rows} openId={openId} onOpen={setOpenId} />
          <Pager page={page} total={data.total} onPage={onPage} />
        </>
      }
    >
      <OpenExample id={openId} />
    </ListAndDetail>
  );
}

function OpenExample({ id }: { id: string }) {
  const state = useApp<Example>(`/examples/${id}`);
  return (
    <Loaded state={state} empty="This example is gone.">
      {({ messages }) => {
        const said = (role: string) => messages.filter((message) => message.role === role).map((message) => message.content).join("\n\n");
        return (
          <article className="space-y-6">
            <div className="grid gap-6 xl:grid-cols-2">
              <Text title="What it reads" text={said("user")} />
              <Text title="The answer to learn" text={tidyJson(said("assistant"))} />
            </div>
            <Text title="Instructions, the same for every example" text={said("system")} />
          </article>
        );
      }}
    </Loaded>
  );
}
