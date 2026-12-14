# Control room: analyst guide

The control room (`#/review`) is where analysts review what the agents produce before management sees it as approved.
The management pages (Harbor, Watch, Analytics) only read the result.

Inside the room, **How to use** (top of the room menu, `#/review/guide`) has the same steps for reviewers, in English and Chinese.

## 1. Enter the room

1. Open `…/#/review` (locally `http://localhost:5173/#/review`, or the published site).
2. **Choose your name** (the course professor, Shihmin Lo, chooses **ShihminLo**, a full reviewer). Whoever enters is the analyst: your name is attached to every decision in this browser session,
   and **My work** shows the items still waiting for your sign-off.
3. Enter the **access code** and press **Open**.

The room stays open until you close the tab or press **Lock**. To work as someone else, press **Lock** and enter again
with their name.

The access code only keeps casual visitors out; it is not security (see the README). Don't put anything in a note you
wouldn't want made public.

## 2. Where you can work

| Where | What you can do |
|---|---|
| **Live site** | Everything: approve, reject, request changes, **Run now**, fresh agent runs, **Collect** (the Evidence Analyst's run: collect, then tag; also every Monday 09:00 Taipei), **H2 · Data check** with **Upload a file** and **Add a record**, after **Sign in to review** with **your own password**. The room reads live data; the management pages update about two minutes after a change. |
| **The review Mac** (`npm run review-mode` + `npm run dev`) | The fallback, with the team PIN, on the files in the working copy. Not needed for any step. |

Ask the team for your password (Peter sets it with the API's set-password command). Five wrong tries lock your name for five minutes.

## 3. Read the room

- **Top band:** connection (connected / signed out / server down / read-only), the analyst, and the agent job running now.
- **Room menu** (a left rail on wide screens, a scrolling row on narrow ones; number keys 1–8 when single keys are on):
  - **This week:** the seven steps (Collect and tag → H2 → Rate → H3 → Advise → H4 → Published), each with its state (Waiting, Running, Clear, Not run yet), its count and a link; the box on top names the next step.
  - **Steps 1–6, in the order of the week:** each agent, then the review gate that checks its work: 1 **Evidence Analyst** → 2 **H2 · Data check** → 3 **Research Synthesist** → 4 **H3 · Ratings** → 5 **Business Strategist** → 6 **H4 · Publication**. A round code mark (H2, H3, H4) is a review gate; a square icon is an agent.
  - **Gate counts** are items waiting for a person (amber when above 0). **Agent marks** show a spinner while the agent runs and a clock with the number of queued jobs.
  - Gate pages: H2 (staged rows: keep, drop or fix; Peter applies), H3 (platform verdicts and rival ratings), H4 (action cards and weekly briefs). H3 and H4 need two different members per item; H4 warns while H3 still has open ratings.
  - Agent pages: what the agent reads and writes, when it runs next, which gate checks its work (with counts), then **Run now** and its jobs with logs.
  - **History:** every decision.
- **Items to sign** at the foot of the menu: items waiting in H3 and H4, split into first review and second sign-off. It links to **All sign-offs**; **All runs** is linked from This week.
- **Groups in H3 and H4**, most urgent first:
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
3. For a change request, press **Run now** on the job card in the inspector (or on the agent's page). Nothing runs by itself;
   one job at a time, up to 20 minutes. Approve is hidden while the item's revision is still waiting, so an old
   approval cannot be wiped by the revision.
4. When the job finishes, the item comes back as **Revised** with the changed fields marked, and goes through review again.

### Is it live?

Yes, on the live site once the review API is running (`backend/README.md`). The agents run on the server through
Hermes with OpenRouter models (free models first, a cheap paid model as fallback). The Evidence Analyst also runs by
itself every Monday at 09:00 Taipei time. The full loop (request changes → agent revision → re-review) has been tested
with a stand-in agent; the first real run with the OpenRouter models is the one to watch.

## 5. Keyboard

With the queue focused: `↑`/`↓` (or `j`/`k`) move, `Enter` opens the item, `Esc` goes back to the list,
`a` approve, `c` request changes, `r` reject, `m` My work, `/` filter. `?` shows every shortcut.
After a decision the next item that needs you is selected.

## 6. Agents and H2

- **Agent pages:** start a fresh check of the agent's drafts, and see its job history with logs. The Evidence Analyst's page also lists the inbox scripts.
- **H2 · Data check:** the collected rows waiting for a person. Keep or Drop each row, add a note, then save.
- **Upload a file** (H2, live site): one CSV for `data_inbox/` (MOPS, NCC, Reuters, Legislative Yuan…), checked and staged by the same loader as on the Mac.
- **Add a record** (H2, live site): one event you checked yourself (date, actor, what happened, source name, link and tier). It is staged under your name and checked in H2 like any other row. Fill in all three tags and it appears in the list at once; leave them empty and the Evidence Analyst tags it on its next run. A record already staged, verified or rejected (same link, date and actor) is refused.
  Unsaved choices survive reloads; scripts are blocked until you save or discard. **Apply** (Peter only) shows what it
  will write before it writes the verified records.

## 7. When something is wrong

| You see | What it means | Do this |
|---|---|---|
| "Review server not reachable" (Mac) | The local server stopped | Start `npm run review-mode`; the room reconnects by itself |
| "The review service is not answering" (live) | The review API is down | Wait and retry; ask the team to check the server (`/api/health`) |
| "Too many attempts" | Five wrong passwords for your name | Wait five minutes |
| "Password rejected" / "PIN rejected" | Wrong password (live) or team PIN (Mac) | Re-enter it; ask Peter to reset your password |
| "Halted" | The model provider reported a limit | Decisions still work; agent runs resume after about 15 minutes |
| "Read-only" on your machine | You opened the built site, not `npm run dev` | Use `npm run dev` |
| The code no longer works | The access code was changed | Ask the team for the new code |

## 8. Where decisions are kept

- `data_staging/decisions_log.csv`: the full log **with notes**. It stays on the machine that runs the review server and is
  **not** in git.
- `public/data/decisions.json`: the history **without notes**. The live service adds to it with each decision; the Mac
  merges its own log into it. Commit it with the rest of `public/data` after a Mac session.
- Reject reasons and change-request notes stay on the item itself (management sees a reject reason in Detail mode).
