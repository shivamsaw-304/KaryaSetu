# KaryaSetu System Design

## Purpose

This document describes the current task flow and payout/timer behavior implemented in the task flow. It also records the requested payment-confirmation flow as future work. Payment collection and receipt confirmation are not implemented.

## Current architecture

- The React frontend creates tasks and displays client/helper task details.
- FastAPI authenticates users, validates task requests, enforces task ownership and roles, and manages task transitions.
- MongoDB stores tasks and in-app notifications.
- Nearby matching selects eligible Helpers and creates notifications for them.
- Start and completion OTPs are generated for the Client and verified by the assigned Helper.

## Service and rate rules

The task selector uses the supplied service names and rates:

| Task category | Payout basis | Allowed rate | Default budget |
|---|---|---:|---:|
| House cleaning | Per hour | Rs. 100-150 | Rs. 100/hour |
| Cooking | Per hour | Rs. 120-180 | Rs. 120/hour |
| Gardening | Per hour | Rs. 100-150 | Rs. 100/hour |
| Loading/unloading | Per day | Rs. 600-900 | Rs. 600/day |
| General helper | Per day | Rs. 550-750 | Rs. 550/day |
| Skilled maintenance | Per hour | Rs. 150-250 | Rs. 150/hour |
| Deep cleaning | Per task | Rs. 500-1,200 | Rs. 500/task |
| Other | Per hour | Minimum Rs. 150; no category-specific maximum | Rs. 150/hour |

Selecting a category prefills the budget with its lower bound. Clients can increase the amount within that category's allowed range. `Other` has a Rs. 150 minimum and no category-specific maximum; the existing API-wide budget limit of Rs. 10,000,000 remains.

The API continues to accept the former category names for compatibility: Home cleaning, Cooking assistance, Garden maintenance, Plumbing, Electrical, and Carpentry. They map to the corresponding supplied rates (Plumbing, Electrical, and Carpentry map to Skilled maintenance).

## Current task lifecycle

1. The Client selects a service, date, clock time, and budget. The browser prefills the category's minimum/default amount and constrains it to the allowed range.
2. `POST /api/tasks` validates the category, time, and rate bounds. The backend derives the payout basis from the category, stores the rate and matching Helper IDs, and notifies matching Helpers.
3. A matching Helper accepts the open task. The task moves from `open` to `assigned`.
4. The Client generates a start OTP. When the Helper verifies it at `POST /api/tasks/{task_id}/start`, the backend records `started_at` in UTC and changes the status to `in_progress`. This timestamp starts the authoritative task timer.
5. The frontend shows a live elapsed-time timer and a current payout estimate while the task is in progress. The browser timer is display-only; the backend does not accept a duration or amount from the browser.
6. The Client generates a completion OTP. When the Helper verifies it at `POST /api/tasks/{task_id}/complete`, the backend records `completed_at`, computes elapsed time from stored timestamps using the task's payout basis, and changes the status to `completed`.

The server calculates billable units as follows:

```text
duration_seconds = ceil(completed_at - started_at)
hourly units = max(1, ceil(duration_seconds / 3600))
daily units = max(1, ceil(duration_seconds / (8 * 3600)))
per-task units = 1
total_payout = payout_rate * billable_units
```

The server stores and returns `started_at`, `completed_at`, `duration_seconds`, `billable_units`, and `total_payout`. Hourly and daily tasks also store their corresponding `billable_hours` or `billable_days`. Both Client and Helper can view the timer, rate per unit, live estimate, and final payout on task details. Helper notifications show the payout rate and unit rather than presenting it as a fixed total.

## Task data model additions

New task documents include:

| Field | Meaning |
|---|---|
| `payout_basis` | `hourly`, `daily`, or `per_task`, derived from the selected category |
| `payout_rate` | Client-selected INR amount per hour, day, or task, validated against the category's limits |
| `budget` | Retained for existing task-list/API compatibility; for new tasks it equals `payout_rate` |
| `started_at` | UTC timestamp recorded only when the start OTP is accepted |
| `completed_at` | UTC timestamp recorded only when the completion OTP is accepted |
| `duration_seconds` | Server-calculated elapsed duration |
| `billable_units` | Number of billable hours/days, or one fixed task unit |
| `billable_hours` / `billable_days` | Basis-specific billable units for hourly/daily tasks |
| `total_payout` | Server-calculated final amount in INR |

Legacy task documents without payout fields retain their existing budget behavior. They are not assigned a calculated hourly payout automatically.

## Payment flow: future work

No payment gateway, payment status, pay button, or Helper receipt-confirmation endpoint exists yet. The requested future UI and state flow is:

1. After completion OTP verification, show the server-calculated final payout to both parties and show the Client a payment panel.
2. When the Client initiates/reports payment, keep the payment panel visible and show that Helper receipt confirmation is pending.
3. Notify the assigned Helper and provide an authenticated action to confirm receipt.
4. Keep the Client's payment panel/status visible until the assigned Helper confirms receipt; then show payment as confirmed and remove the pending action.

Before implementing payment, choose the payment method/provider. A Client's manual “paid” report must not be treated as proof of settlement. With a gateway, payment state should be confirmed from authenticated provider callbacks/webhooks, use idempotency keys, and remain separate from the task's `completed` status. Helper confirmation must be limited to the Helper assigned to that task.

## Payout-basis behavior

- Hourly: round up to each started hour, with at least one billable hour.
- Daily: charge for each started 8-hour block.
- Per task: charge the agreed fixed amount; retain the timer for duration records without multiplying the amount.

The service's payout basis and rate are stored on the task at creation, so later catalog changes do not alter an existing task's agreed rate.
