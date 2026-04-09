from __future__ import annotations

import threading
from concurrent.futures import Future, ThreadPoolExecutor
from typing import Callable


class InProcessJobRunner:
    """
    MVP background runner: uses a thread pool in the API process.
    In production replace with Redis queue + workers.
    """

    def __init__(self, max_workers: int = 4):
        self._executor = ThreadPoolExecutor(max_workers=max_workers)
        self._lock = threading.Lock()
        self._futures: dict[str, Future] = {}

    def submit(self, *, run_id: str, fn: Callable[[], None]) -> None:
        with self._lock:
            if run_id in self._futures and not self._futures[run_id].done():
                # idempotent: already running
                return
            self._futures[run_id] = self._executor.submit(fn)
