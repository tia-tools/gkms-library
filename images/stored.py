"""Which images are already stored. The only module here that asks.

Both buckets are listed through R2's S3 API (`r2.list_keys`): the public one under `img/`, and every
master. That is about eight requests a run, where one HEAD per image to the public address was about
6,000, and the address answered some of those with a 429 or not at all (#35). A listing reads the
bucket itself, not the address's cache, so the cache's memory of a 404 does not matter here
(docs/plans/EXECPLAN_LIBRARY_ALONE.md, L39, which replaces L21's HEADs).

A file counts as stored only when both its master and its public copy are listed, so a master that
is missing is put back even though its public copy is served. A listing that fails raises: it is
never read as "nothing stored", which would send every image to be extracted and uploaded again.
Listing needs the key pair in R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY; Wrangler cannot list.
"""

from __future__ import annotations

import subprocess
from typing import Callable, Iterable

from r2 import ListingUnreadable
from r2 import list_keys as r2_list_keys
from renditions import public_key
from uploads import MASTERS_BUCKET, PUBLIC_BUCKET

PUBLIC_PREFIX = "img/"


def stored_of(file_names: Iterable[str], public_keys: set[str], master_keys: set[str]) -> set[str]:
    """The file names whose public copy and master are both among the listed keys."""
    return {name for name in file_names if public_key(name) in public_keys and name in master_keys}


def stored_files(file_names: Iterable[str], list_keys: Callable[..., set[str]] = r2_list_keys) -> set[str]:
    """The file names stored in both buckets, from one listing of each. A failed listing exits the
    command with one line; `src/r2-object.ts` has already printed why."""
    try:
        return stored_of(file_names, list_keys(PUBLIC_BUCKET, PUBLIC_PREFIX), list_keys(MASTERS_BUCKET, ""))
    except subprocess.CalledProcessError as e:
        raise SystemExit(f"could not list the buckets ({' '.join(map(str, e.cmd[2:]))}: exit {e.returncode}); the reason is printed above") from None
    except ListingUnreadable as e:
        raise SystemExit(f"could not list the buckets: {e}") from None
