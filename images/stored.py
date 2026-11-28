"""Asks the library's public address which images it already serves. The only module here that
asks it.

What is stored is asked of the public address, one HEAD per file, several at a time, each with a
query string unique to the run: the address's cache remembers a 404 for three minutes after a file
is uploaded, and a query string gets the fresh answer (docs/plans/EXECPLAN_LIBRARY_ALONE.md, L21;
docs/adr/0003, addendum of 2026-11-10). Only 200 and 404 are answers: any other status raises, so a
server error is never read as "missing" and answered with uploads.

A question the address did not answer is asked again: a 429, a 5xx, a timeout or a connection
closed without a response, after each of `RETRY_WAITS`, then the last failure is raised (#35). Any
other status raises at once.
"""

from __future__ import annotations

import http.client
import re
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Callable, Iterable, Sequence

from renditions import public_key

DEFAULT_BASE_URL = "https://gkms-library.tia.run"
USER_AGENT = "gkms-library-images/0.1"

# Seconds to wait before the second and the third question about one file. Of the thousands of HEADs
# a run sends, the address sometimes leaves one unanswered, and that one stopped the whole run: a
# connection closed without a response (run 45492372070, 2026-11-24) and a 429 (run 46137381036,
# 2026-11-28).
RETRY_WAITS: tuple[float, ...] = (5.0, 20.0)
# The longest a `Retry-After` header may stretch one wait.
MAX_WAIT = 60.0


def head_url(base_url: str, file_name: str, run: str) -> str:
    return f"{base_url.rstrip('/')}/{public_key(file_name)}?run={run}"


def unanswered(e: BaseException) -> bool:
    """True for a failure worth asking again: a 429, a 5xx, or no HTTP answer at all."""
    if isinstance(e, urllib.error.HTTPError):
        return e.code == 429 or 500 <= e.code < 600
    return isinstance(e, (urllib.error.URLError, ConnectionError, TimeoutError, http.client.HTTPException))


def wait_after(e: BaseException, wait: float) -> float:
    """`wait`, or the failure's `Retry-After` in seconds when that is longer, at most `MAX_WAIT`."""
    retry_after = e.headers.get("Retry-After") if isinstance(e, urllib.error.HTTPError) and e.headers is not None else None
    if retry_after is not None and re.fullmatch(r"[0-9]+", retry_after.strip()):
        return min(max(wait, float(retry_after)), MAX_WAIT)
    return wait


def served_by(
    base_url: str,
    run: str,
    urlopen: Callable[..., Any] = urllib.request.urlopen,
    sleep: Callable[[float], None] = time.sleep,
    waits: Sequence[float] = RETRY_WAITS,
) -> Callable[[str], bool]:
    """`exists(file_name)`: True on 200, False on 404, asked of the file's public copy, and asked
    again after each of `waits` while the address does not answer."""

    def ask(file_name: str) -> bool:
        req = urllib.request.Request(head_url(base_url, file_name, run), method="HEAD", headers={"User-Agent": USER_AGENT})
        try:
            with urlopen(req, timeout=20) as res:
                if res.status != 200:
                    raise RuntimeError(f"{file_name}: HTTP {res.status} from {base_url}")
                return True
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return False
            raise

    def exists(file_name: str) -> bool:
        for wait in waits:
            try:
                return ask(file_name)
            except (OSError, http.client.HTTPException) as e:
                if not unanswered(e):
                    raise
                seconds = wait_after(e, wait)
                print(f"HEAD {file_name}: {e!r}; asking again in {seconds:g} s", file=sys.stderr)
                sleep(seconds)
        return ask(file_name)

    return exists


def ask_all(file_names: Iterable[str], exists: Callable[[str], bool], jobs: int = 16) -> set[str]:
    """The file names for which `exists` says yes, asked `jobs` at a time. The first error stops it."""
    names = sorted(set(file_names))
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        answers = list(pool.map(exists, names))
    return {name for name, yes in zip(names, answers) if yes}
