"""Publishes the site's data snapshot to GitHub: one commit of dashboard/public/data/* through the Git Data API.

The push to main runs the Pages deploy, so the management site follows the database about two minutes behind. Changes are
batched: a commit goes out PUBLISH_DELAY_S after the last change. A ref update is never forced; when someone pushed in
between (422), it starts again from the new head.
"""
import asyncio
import logging

import httpx

from . import config, store

log = logging.getLogger("publish")
API = "https://api.github.com"


class Publisher:
    def __init__(self, client=None):
        self.client = client  # tests pass a stand-in transport
        self.dirty = asyncio.Event()
        self.task = None
        self.last = {"published": None, "commit": None, "error": None}

    @property
    def enabled(self):
        return bool(config.GITHUB_TOKEN)

    def mark_dirty(self):
        self.dirty.set()

    def start(self):
        if self.enabled and not self.task:
            self.task = asyncio.create_task(self._loop())

    async def stop(self):
        if self.task:
            self.task.cancel()
            self.task = None

    async def _loop(self):
        while True:
            await self.dirty.wait()
            # Quiet period: every change during it joins this commit.
            while True:
                self.dirty.clear()
                await asyncio.sleep(config.PUBLISH_DELAY_S)
                if not self.dirty.is_set():
                    break
            try:
                await self.publish()
            except Exception as e:  # noqa: BLE001 - keep the loop alive; the next change retries
                self.last["error"] = str(e)[:300]
                log.warning("publish failed: %s", e)
                await asyncio.sleep(30)
                self.dirty.set()

    async def publish(self, message="Data snapshot from the review API"):
        files = {f"{config.GITHUB_DATA_DIR}/{name}": await store.export_file(name) for name in store.PUBLISHED_FILES}
        headers = {"Authorization": f"Bearer {config.GITHUB_TOKEN}", "Accept": "application/vnd.github+json",
                   "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "psd-review-api"}
        repo, branch = config.GITHUB_REPO, config.GITHUB_BRANCH
        async with (self.client or httpx.AsyncClient(timeout=30)) as http:
            for _ in range(3):
                ref = self._ok(await (http.get(f"{API}/repos/{repo}/git/ref/heads/{branch}", headers=headers))).json()
                head = ref["object"]["sha"]
                base_tree = self._ok(await (http.get(f"{API}/repos/{repo}/git/commits/{head}", headers=headers))).json()["tree"]["sha"]
                tree = self._ok(await (http.post(f"{API}/repos/{repo}/git/trees", headers=headers, json={
                    "base_tree": base_tree,
                    "tree": [{"path": p, "mode": "100644", "type": "blob", "content": text} for p, text in files.items()],
                }))).json()["sha"]
                if tree == base_tree:
                    self.last.update(published=store.now_iso(), error=None)
                    return None  # nothing changed
                commit = self._ok(await (http.post(f"{API}/repos/{repo}/git/commits", headers=headers, json={
                    "message": message, "tree": tree, "parents": [head]}))).json()["sha"]
                res = await http.patch(f"{API}/repos/{repo}/git/refs/heads/{branch}", headers=headers,
                                       json={"sha": commit, "force": False})
                if res.status_code == 422:  # the branch moved: rebuild on the new head
                    continue
                self._ok(res)
                self.last.update(published=store.now_iso(), commit=commit, error=None)
                return commit
        raise RuntimeError("The branch kept moving: gave up after 3 tries")

    @staticmethod
    def _ok(res):
        if res.status_code >= 400:
            raise RuntimeError(f"GitHub {res.request.method} {res.request.url.path}: {res.status_code} {res.text[:200]}")
        return res
