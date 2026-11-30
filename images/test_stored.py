import subprocess

import pytest

from r2 import ListingUnreadable
from stored import stored_files, stored_of

ICON = "img_general_pitem_2-004.webp"
FACE = "img_sd_hski_face-00.webp"


def test_a_file_is_stored_when_both_its_master_and_its_public_copy_are_listed():
    public = {"img/w48/img_general_pitem_2-004.webp", "img/w112/img_sd_hski_face-00.webp"}
    masters = {ICON}
    assert stored_of([ICON, FACE], public, masters) == {ICON}


def test_a_master_without_its_public_copy_is_not_stored():
    assert stored_of([ICON], set(), {ICON}) == set()


def test_keys_of_files_nobody_asked_about_change_nothing():
    assert stored_of([ICON], {"img/w48/img_general_pitem_2-004.webp", "img/w48/other.webp"}, {ICON, "other.webp"}) == {ICON}


def test_stored_files_lists_the_public_images_and_every_master_once_each():
    asked = []

    def list_keys(bucket, prefix=""):
        asked.append((bucket, prefix))
        return {"img/w48/img_general_pitem_2-004.webp"} if bucket == "gkms-library" else {ICON}

    assert stored_files([ICON, FACE], list_keys) == {ICON}
    assert sorted(asked) == [("gkms-library", "img/"), ("gkms-library-masters", "")]


def test_a_listing_that_fails_stops_the_run_instead_of_reading_as_nothing_stored():
    def list_keys(bucket, prefix=""):
        raise subprocess.CalledProcessError(1, ["bun", "src/r2-object.ts", "list", bucket, prefix])

    with pytest.raises(SystemExit, match="could not list the buckets"):
        stored_files([ICON], list_keys)


def test_an_unreadable_listing_stops_the_run_too():
    def list_keys(bucket, prefix=""):
        raise ListingUnreadable("the listing is not whole JSON (10 characters)")

    with pytest.raises(SystemExit, match="not whole JSON"):
        stored_files([ICON], list_keys)
