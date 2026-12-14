# Control room: analyst guide

The control room (`#/review`) is where analysts review what the agents produce before management sees it as approved.
The management pages (Harbor, Watch, Analytics) only read the result.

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
| **Live site** | Everything: approve, reject, request changes, **Run now**, fresh agent runs, **Collect** (the Evidence Analyst's run: collect, then tag; also every Monday 09:00 Taipei) and the **H2 inbox**, after **Sign in to review** with **your own password**. The room reads live data; the management pages update about two minutes after a change. |
| **The review Mac** (`npm run review-mode` + `npm run dev`) | The fallback, with the team PIN, on the files in the working copy. **Load inbox** (manual records) runs only here for now. |

Ask the team for your password (Peter sets it with the API's set-password command). Five wrong tries lock your name for five minutes.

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

Yes, on the live site once the review API is running (`backend/README.md`). The agents run on the server through
Hermes with OpenRouter models (free models first, a cheap paid model as fallback). The Evidence Analyst also runs by
itself every Monday at 09:00 Taipei time. The full loop (request changes → agent revision → re-review) has been tested
with a stand-in agent; the first real run with the OpenRouter models is the one to watch.

## 5. Keyboard

With the queue focused: `↑`/`↓` (or `j`/`k`) move, `Enter` opens the item, `Esc` goes back to the list,
`a` approve, `c` request changes, `r` reject, `m` My work, `/` filter. `?` shows every shortcut.
After a decision the next item that needs you is selected.

## 6. Runs and the H2 inbox

- **Runs:** start a fresh agent check for all draft items of one kind, and see the job history with logs.
- **Inbox H2:** the collected rows waiting for a person. Keep or Drop each row, add a note, then save.
- **Add a record** (Inbox, live site): one event you checked yourself (date, actor, what happened, source name, link and tier). It is staged under your name and checked in H2 like any other row. Fill in all three tags and it appears in the list at once; leave them empty and the Evidence Analyst tags it on its next run. A record already staged, verified or rejected (same link, date and actor) is refused.
  Unsaved choices survive reloads; scripts are blocked until you save or discard. **Apply** (Peter only) shows what it
  will write before it writes the verified records.

## 7. When something is wrong

| You see | What it means | Do this |
|---|---|---|
| "Review server not reachable" (Mac) | The local server stopped | Start `npm run review-mode`; the room reconnects by itself |
| "The review service is not answering" (live) | The review API is down | Wait and retry; ask the team to check the server (`/api/health`) |
| "Too many attempts" | Five wrong passwords for your name | Wait five minutes |
| "Password rejected" / "PIN rejected" | Wrong password (live) or team PIN (Mac) | Re-enter it; ask Peter to reset your password |
| "Not available on the hosted service yet" | Load inbox (manual records) still runs on the Mac | Run it on the Mac |
| "Halted" | The model provider reported a limit | Decisions still work; agent runs resume after about 15 minutes |
| "Read-only" on your machine | You opened the built site, not `npm run dev` | Use `npm run dev` |
| The code no longer works | The access code was changed | Ask the team for the new code |

## 8. Where decisions are kept

- `data_staging/decisions_log.csv`: the full log **with notes**. It stays on the machine that runs the review server and is
  **not** in git.
- `public/data/decisions.json`: the history **without notes**. The live service adds to it with each decision; the Mac
  merges its own log into it. Commit it with the rest of `public/data` after a Mac session.
- Reject reasons and change-request notes stay on the item itself (management sees a reject reason in Detail mode).
