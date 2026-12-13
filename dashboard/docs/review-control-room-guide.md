# Control room: analyst guide

The control room (`#/review`) is where analysts review what the agents produce before management sees it as approved.
The management pages (Harbor, Watch, Analytics) only read the result.

## 1. Enter the room

1. Open `…/#/review` (locally `http://localhost:5173/#/review`, or the published site).
2. **Choose your name.** Whoever enters is the analyst: your name is attached to every decision in this browser session,
   and **My work** shows the items still waiting for your sign-off.
3. Enter the **access code** and press **Open**.

The room stays open until you close the tab or press **Lock**. To work as someone else, press **Lock** and enter again
with their name.

The access code only keeps casual visitors out; it is not security (see the README). Don't put anything in a note you
wouldn't want made public.

## 2. Two kinds of room

| Where | What you can do |
|---|---|
| **Published site** | Read only: the queue, each item, its sign-offs and the decisions history. The band says "read-only". |
| **Your machine** with the review server | Everything: decide, request changes, run agents, work the H2 inbox. |

To work locally, in `dashboard/`:

```
npm run review-mode     # terminal 1: the review server
npm run dev             # terminal 2: then open http://localhost:5173/#/review
```

Then press **Sign in to review** in the top band and enter the **team PIN**. You are already named; the PIN proves you
are on the team. Decisions you make locally reach the published site after the data is committed and pushed.

## 3. Read the room

- **Top band:** connection (connected / signed out / server down / read-only), the analyst, and the agent job running now.
- **Room tabs:** Queue, Runs, Inbox H2, History, and "N sign-offs outstanding".
- **Queue groups**, most urgent first:
  1. **Revised:** an agent changed it after a change request; review it again.
  2. **Second sign-off:** one member approved; it needs a second, different member.
  3. **First review:** no one has looked yet.
  4. **Waiting for agent:** changes were requested; the revision has not run.
  5. **Rejected** and **Approved** are kept for reference.

## 4. The review loop

```
 draft ──approve──► 1 sign-off ──approve (another member)──► approved
   │                    │
   │ request changes    │ request changes (clears sign-offs)
   ▼                    ▼
 waiting for agent ──Run now──► agent revises ──► "Revised" (back in the queue) ──► review again
   │
   └─reject──► rejected (hidden from management's Summary view, shown with your reason in Detail)
```

1. Pick an item in the queue. The inspector shows the claim in English and Chinese, the rule checks, the evidence
   (opens the source drawer) and who has signed.
2. Decide:
   - **Approve** (`a`). An item is approved only when **two different members** approve it
     (`REQUIRED_APPROVALS` in `.env`; 1 only on a night with one reviewer).
   - **Request changes** (`c`). Write what should change. This queues an agent job for that item and clears its sign-offs.
   - **Reject** (`r`). Give the reason; management sees it in Detail mode.
3. For a change request, press **Run now** on the job card in the inspector (or in **Runs**). Nothing runs by itself;
   one job at a time, up to 20 minutes. Approve is hidden while the item's revision is still waiting, so an old
   approval cannot be wiped by the revision.
4. When the job finishes, the item comes back as **Revised** with the changed fields marked, and goes through review again.

### Is it live?

Yes, locally: deciding, change requests, agent runs and re-review all work in the room with the review server running.
On the published site the room shows the results read-only. The full loop (request changes → agent revision →
re-review) has so far been tested only with a stand-in agent, not with a real Hermes run, so watch the first real one.

## 5. Keyboard

With the queue focused: `↑`/`↓` (or `j`/`k`) move, `Enter` opens the item, `Esc` goes back to the list,
`a` approve, `c` request changes, `r` reject, `m` My work, `/` filter. `?` shows every shortcut.
After a decision the next item that needs you is selected.

## 6. Runs and the H2 inbox (local only)

- **Runs:** start a fresh agent check for all draft items of one kind, and see the job history with logs.
- **Inbox H2:** the collected rows from `review.csv`. Keep or Drop each row, add a note, then save.
  Unsaved choices survive reloads; scripts are blocked until you save or discard. **Apply** (Peter only) shows what it
  will write before it writes to `public/data`.

## 7. When something is wrong

| You see | What it means | Do this |
|---|---|---|
| "Review server not reachable" | The local server stopped | Start `npm run review-mode`; the room reconnects by itself |
| "PIN rejected" | Wrong team PIN, or it changed | Re-enter the PIN |
| "Halted" | The Claude Pro limit was hit | Decisions still work; restart review mode later to run agents again |
| "Read-only" on your machine | You opened the built site, not `npm run dev` | Use `npm run dev` |
| The code no longer works | The access code was changed | Ask the team for the new code |

## 8. Where decisions are kept

- `data_staging/decisions_log.csv`: the full log **with notes**. It stays on the machine that runs the review server and is
  **not** in git.
- `public/data/decisions.json`: the same log **without notes**, rewritten after every decision. Commit it with the
  rest of `public/data` to update the published History.
