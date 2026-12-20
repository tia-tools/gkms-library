import json
import subprocess
from pathlib import Path

import pytest

from r2 import R2_OBJECT, RETRY_WAITS, ListingUnreadable, get, list_keys, put


class Command:
    """Fails the first `failures` calls, then succeeds; records each command. Each failure exits with
    its attempt's number, so a test can tell which attempt's error was raised."""

    def __init__(self, failures):
        self.failures = failures
        self.commands = []

    def __call__(self, command, check):
        assert check is True
        self.commands.append(command)
        if len(self.commands) <= self.failures:
            raise subprocess.CalledProcessError(len(self.commands), command)


def put_with(command, slept):
    put("gkms-library", "img/w112/x.webp", Path("out/site/img/w112/x.webp"), "image/webp", "public, max-age=31536000, immutable", run=command, sleep=slept.append)


def test_a_put_that_succeeds_runs_the_command_once_without_waiting():
    command, slept = Command(0), []
    put_with(command, slept)
    assert slept == []
    assert command.commands == [
        ["bun", str(R2_OBJECT), "put", "gkms-library", "img/w112/x.webp", "out/site/img/w112/x.webp", "image/webp", "public, max-age=31536000, immutable"]
    ]


def test_a_transient_failure_is_tried_again_after_a_wait():
    command, slept = Command(2), []
    put_with(command, slept)
    assert len(command.commands) == 3 and len(set(map(tuple, command.commands))) == 1  # the same put each time
    assert slept == list(RETRY_WAITS)


def test_a_put_that_keeps_failing_raises_after_its_last_attempt():
    command, slept = Command(99), []
    with pytest.raises(subprocess.CalledProcessError) as raised:
        put_with(command, slept)
    assert raised.value.returncode == len(RETRY_WAITS) + 1  # the last attempt's error, not an earlier one
    assert len(command.commands) == len(RETRY_WAITS) + 1
    assert slept == list(RETRY_WAITS)


def test_get_reads_one_object_into_a_file_creating_its_directory(tmp_path):
    commands = []
    target = tmp_path / "masters" / "x.webp"
    get("gkms-library-masters", "x.webp", target, run=lambda command, check: commands.append((command, check)))
    assert commands == [(["bun", str(R2_OBJECT), "get", "gkms-library-masters", "x.webp", str(target)], True)]
    assert target.parent.is_dir()


def test_the_command_is_the_data_sides_one_way_into_a_bucket():
    assert R2_OBJECT.is_file()
    assert R2_OBJECT.read_text().find("putOnce") != -1


class Lister:
    """Answers each listing with the next of `outcomes`: an exit code, the keys printed on success as
    `r2-object.ts list` prints them, or a raw string printed as it is."""

    def __init__(self, *outcomes):
        self.outcomes = list(outcomes)
        self.commands = []

    def __call__(self, command, check, stdout, text):
        assert (check, stdout, text) == (True, subprocess.PIPE, True)
        self.commands.append(command)
        outcome = self.outcomes.pop(0)
        if isinstance(outcome, int):
            raise subprocess.CalledProcessError(outcome, command)
        stdout = outcome if isinstance(outcome, str) else json.dumps({"count": len(outcome), "keys": outcome}) + "\n"
        return subprocess.CompletedProcess(command, 0, stdout=stdout)


def test_list_keys_is_one_listing_of_the_prefix_read_from_its_json():
    lister, slept = Lister(["img/w48/a.webp", "img/w48/b.webp"]), []
    assert list_keys("gkms-library", "img/", run=lister, sleep=slept.append) == {"img/w48/a.webp", "img/w48/b.webp"}
    assert lister.commands == [["bun", str(R2_OBJECT), "list", "gkms-library", "img/"]]
    assert list_keys("gkms-library-masters", run=Lister([]), sleep=slept.append) == set()
    assert list_keys("b", run=Lister(["line\nbreak", "a"]), sleep=slept.append) == {"line\nbreak", "a"}
    assert slept == []


def test_a_failed_listing_is_tried_again_and_the_last_failure_raised():
    lister, slept = Lister(1, ["x"]), []
    assert list_keys("gkms-library", "img/", run=lister, sleep=slept.append) == {"x"}
    assert slept == [RETRY_WAITS[0]]
    lister, slept = Lister(1, 1, 7), []
    with pytest.raises(subprocess.CalledProcessError) as raised:
        list_keys("gkms-library", "img/", run=lister, sleep=slept.append)
    assert raised.value.returncode == 7
    assert slept == list(RETRY_WAITS)


def test_a_machine_that_cannot_list_or_bad_usage_is_raised_at_once():
    for code in (2, 3):
        lister, slept = Lister(code, ["x"]), []
        with pytest.raises(subprocess.CalledProcessError):
            list_keys("gkms-library", "img/", run=lister, sleep=slept.append)
        assert (len(lister.commands), slept) == (1, [])



def test_an_output_that_is_not_a_whole_listing_is_tried_again_then_raised_never_read_as_keys():
    whole = json.dumps({"count": 2, "keys": ["a", "b"]})
    for unreadable in (whole[: len(whole) // 2], json.dumps({"count": 3, "keys": ["a", "b"]}), json.dumps({"count": 1, "keys": [1]}), json.dumps(["a"]), ""):
        lister, slept = Lister(unreadable, unreadable, unreadable), []
        with pytest.raises(ListingUnreadable):
            list_keys("gkms-library", "img/", run=lister, sleep=slept.append)
        assert (len(lister.commands), slept) == (3, list(RETRY_WAITS))
    lister, slept = Lister(whole[:10], ["a"]), []
    assert list_keys("gkms-library", "img/", run=lister, sleep=slept.append) == {"a"}
