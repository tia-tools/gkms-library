"""Writes one object to an R2 bucket, reads one, or lists a bucket's keys. The only module here that
touches a bucket.

Each put or get is one `bun src/r2-object.ts` command, so the data side's `src/r2.ts` decides the way
in for both sides: R2's S3-compatible API with the key pair in R2_ACCESS_KEY_ID and
R2_SECRET_ACCESS_KEY (the unattended run), or else Wrangler with this machine's login. Bun is
installed with the repository, so parallel puts no longer each download Wrangler on a fresh runner,
which made them race (#23)."""

from __future__ import annotations

import json
import subprocess
import sys
import time
from pathlib import Path
from typing import Callable, Sequence

# The one command that reaches a bucket, in the data side.
R2_OBJECT = Path(__file__).resolve().parent.parent / "src" / "r2-object.ts"

# Seconds to wait before the second and the third attempt. The R2 API sometimes fails one put
# with a transient error (seen in gakumas-supportcards on 2026-10-31: `500`, code 10500 "Internal
# authentication error" after 21 good puts with the same login); a long upload must not stop on it.
RETRY_WAITS: tuple[float, ...] = (5.0, 20.0)
# `src/r2-object.ts` exit codes no retry would change: bad usage, and a machine that cannot list at
# all (no key pair, or half of one; Wrangler cannot list).
NOT_RETRIED = (2, 3)


def put(
    bucket: str,
    key: str,
    path: Path,
    content_type: str,
    cache_control: str,
    run: Callable[..., object] = subprocess.run,
    sleep: Callable[[float], None] = time.sleep,
    waits: Sequence[float] = RETRY_WAITS,
) -> None:
    """One object put (`src/r2-object.ts put`). The Cache-Control is stored with the object and comes
    back on every download.

    A failed put is tried again after each of `waits`, then the last failure is raised. Writing the
    same key from the same file is idempotent, and the call returns only once the object is
    written, so the order the callers keep (a master before its public copy) holds through
    retries."""
    command = ["bun", str(R2_OBJECT), "put", bucket, key, str(path), content_type, cache_control]
    for wait in waits:
        try:
            run(command, check=True)
            return
        except subprocess.CalledProcessError as e:
            print(f"put {key} failed (exit {e.returncode}); trying again in {wait:g} s", file=sys.stderr)
            sleep(wait)
    run(command, check=True)


def get(bucket: str, key: str, path: Path, run: Callable[..., object] = subprocess.run) -> None:
    """One object get (`src/r2-object.ts get`) into `path`. For the masters sync."""
    path.parent.mkdir(parents=True, exist_ok=True)
    run(["bun", str(R2_OBJECT), "get", bucket, key, str(path)], check=True)


class ListingUnreadable(ValueError):
    """`r2-object.ts list` exited 0 but did not print a whole listing: never read as keys."""


def read_listing(stdout: str) -> set[str]:
    """The keys of a listing as `r2-object.ts list` prints it, `{"count": N, "keys": [...]}`, when the
    count matches; anything else, such as an output cut short, raises ListingUnreadable."""
    try:
        listing = json.loads(stdout)
    except json.JSONDecodeError as e:
        raise ListingUnreadable(f"the listing is not whole JSON ({len(stdout)} characters)") from e
    keys = listing.get("keys") if isinstance(listing, dict) else None
    if not isinstance(keys, list) or not all(isinstance(k, str) for k in keys) or listing.get("count") != len(keys):
        raise ListingUnreadable("the listing's keys do not match its count")
    return set(keys)


def list_keys(
    bucket: str,
    prefix: str = "",
    run: Callable[..., subprocess.CompletedProcess[str]] = subprocess.run,
    sleep: Callable[[float], None] = time.sleep,
    waits: Sequence[float] = RETRY_WAITS,
) -> set[str]:
    """Every key under `prefix` in `bucket` (`src/r2-object.ts list`), through R2's S3 API, which
    needs the key pair. A failed or unreadable listing is tried again after each of `waits`, then the
    last failure is raised; one that no retry would change is raised at once."""
    command = ["bun", str(R2_OBJECT), "list", bucket, prefix]

    def once() -> set[str]:
        return read_listing(run(command, check=True, stdout=subprocess.PIPE, text=True).stdout)

    for wait in waits:
        try:
            return once()
        except (subprocess.CalledProcessError, ListingUnreadable) as e:
            if isinstance(e, subprocess.CalledProcessError) and e.returncode in NOT_RETRIED:
                raise
            why = f"exit {e.returncode}" if isinstance(e, subprocess.CalledProcessError) else str(e)
            print(f"list {bucket}/{prefix} failed ({why}); trying again in {wait:g} s", file=sys.stderr)
            sleep(wait)
    return once()
