"""Offline checks for the character audition batch."""

import asyncio
from contextlib import redirect_stderr, redirect_stdout
import io
import logging
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import AsyncMock, patch

import character_samples as samples


class SampleTests(unittest.TestCase):
    def test_plan_matches_six_characters_and_thirteen_samples(self):
        plan = samples.load_plan()
        jobs = samples.jobs_for(plan)
        self.assertEqual(len(plan["characters"]), 6)
        self.assertEqual(len(jobs), 13)
        self.assertEqual(sum(job["name"] == "ピー" for job in jobs), 3)
        self.assertEqual(len({job["path"] for job in jobs}), 13)
        for character in plan["characters"]:
            self.assertEqual(len({job["text"] for job in jobs if job["name"] == character["name"]}), 1)

    def test_prepare_creates_character_folders_without_generating(self):
        plan = samples.load_plan()
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            samples.prepare_folders(plan, output)
            for character in plan["characters"]:
                folder = output / character["folder"]
                self.assertEqual((folder / "sample_text.txt").read_text(encoding="utf-8").strip(), character["text"])
                self.assertTrue((folder / "README.md").exists())
            self.assertEqual(len(samples.pending_jobs(samples.jobs_for(plan, output))), 13)

    def test_existing_mp3_is_skipped(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "voice.mp3"
            path.write_bytes(b"ID3\x04\x00\x00\x00\x00\x00\x00fixture")
            self.assertEqual(samples.pending_jobs([{"path": path}]), [])

    def test_decline_prevents_all_generation(self):
        plan = samples.load_plan()
        old_logging = logging.root.manager.disable
        with (
            patch.object(samples, "prepare_folders"),
            patch.object(samples, "pending_jobs", return_value=samples.jobs_for(plan)),
            patch.dict(os.environ, {"POE_API_KEY": "offline-only"}),
            patch("builtins.input", return_value="no"),
            patch.object(samples, "generate_batch", new_callable=AsyncMock) as generate,
            redirect_stdout(io.StringIO()),
            redirect_stderr(io.StringIO()),
        ):
            try:
                self.assertEqual(samples.main([]), 0)
                generate.assert_not_called()
            finally:
                logging.disable(old_logging)

    def test_first_failure_stops_batch_without_retry(self):
        jobs = samples.jobs_for(samples.load_plan())
        with (
            patch.object(samples, "generate_and_save", new_callable=AsyncMock) as generate,
            redirect_stdout(io.StringIO()),
        ):
            generate.side_effect = RuntimeError("offline failure")
            with self.assertRaises(RuntimeError):
                asyncio.run(samples.generate_batch("offline-only", jobs))
            generate.assert_awaited_once()


if __name__ == "__main__":
    unittest.main()
