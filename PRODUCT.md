# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Developers who run LLM agents and pay a big hosted model for one narrow, repetitive job. They want to know whether something cheaper can do that job as well, and how to switch without breaking production. They are the only audience of the public pages.

The hosted app (v4, running only on Avaya's Mac so far) is for the same people, invited and signed in, working with their own calls.

## Product Purpose

Swapdown finds the job worth moving off a big model, tests cheaper models on it, trains one when none is good enough, and switches traffic over safely. Today it is an open-source Python kit with a public demo. A hosted app, by invitation, is the next version.

Success means a team gets a clear answer for each job (switch now, train one, or stay) that it can check for itself, and wrong answers never reach its users.

## Positioning

We don't sell training. We keep the small model as good as the big one, and prove it every time it changes.

Training once is easy. The product is the upkeep: tests made from real calls, failures caught as they happen, and a gate that turns away a weaker version.

## Operating Context

- The kit: log calls, find the job (`scan`), label with an open teacher model, check, train, test, serve through a router, retrain when it fails.
- The public site: a landing page and a read-only console, fed by the demo API.
- The hosted app will receive copies of a customer's calls. It never sits between their app and their model.

## Capabilities and Constraints

- One built job: Indian GST invoices, all synthetic. Any page that shows one must say so. The second job, public contracts, is next.
- Text only. Not planned: PDFs or images, open sign-up, billing.
- Visitors can't spend money: pasted text runs only the student and the checker.
- Never train on Gemini outputs, or on any answer whose terms forbid it.
- Never show a button for something that doesn't exist yet.

## Brand Commitments

- Name: Swapdown.
- License: Apache-2.0. Credit Agnost AI (YC S26) as the inspiration.
- Voice: plain and factual, with few numbers on the page. Losses are reported as plainly as wins.

## Evidence on Hand

- Real data: a 4B model trained on a live product's answers went from 54.0% to 86.8% on 173 cases it had never seen. The big model doing that job today scores 87.1%, so the two are level. Source: `web/src/lib/training-run.json`. The product is not named.
- Synthetic invoices, report card `20261223-031741`, 150 unseen invoices: the 2B student gets 99.3% fully right, level with Gemini 3.1 Flash-Lite at 99.3%. Before training it got 60.0%.
- A 1,000-request replay in shadow mode: 98.5% of answers matched Gemini on every field, 1.3% were rejected by the checker, and it cost $1.06.
- The router, the gate and the retraining loop were tested only on synthetic invoices.
- Absent, never to be fabricated: customers, testimonials, usage counts, pricing, an open hosted service, and a comparison of cheap models until `compare` has run.

## Product Principles

1. Prove, don't claim: show the model doing the job, and take every number from a saved result.
2. Report losses as plainly as wins. "Stay with your big model" is a good answer when it is true.
3. The checker, not hope, decides when the small model answers.
4. Never spend anyone's money by surprise.
5. A customer's data belongs to them, and is used only for their own model.
