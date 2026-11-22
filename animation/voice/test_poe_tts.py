"""Offline checks: no API key, external network or Poe points are used."""

from contextlib import redirect_stderr, redirect_stdout
import io
import json
import logging
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import AsyncMock, patch

import httpx
from fastapi_poe.client import BotError

import poe_tts


FAKE_KEY = "offline-test-key-never-send"
AUDIO_URL = "https://media.example.test/voice.mp3?signature=private"
MP3_DATA = b"ID3\x04\x00\x00\x00\x00\x00\x00offline-fixture"
REAL_ASYNC_CLIENT = httpx.AsyncClient


class CliTests(unittest.TestCase):
    def run_cli(self, argv, answer="no", error=None):
        stream = io.StringIO()
        old_logging = logging.root.manager.disable
        with (
            tempfile.TemporaryDirectory() as directory,
            patch.dict(os.environ, {"POE_API_KEY": FAKE_KEY}),
            patch("builtins.input", return_value=answer),
            patch.object(poe_tts, "generate_and_save", new_callable=AsyncMock) as generate,
            redirect_stdout(stream),
            redirect_stderr(stream),
        ):
            generate.side_effect = error
            try:
                result = poe_tts.main(["--output", str(Path(directory) / "voice.mp3"), *argv])
            finally:
                logging.disable(old_logging)
            return result, stream.getvalue(), generate

    def test_dry_run_never_generates(self):
        result, output, generate = self.run_cli(["--dry-run"])
        self.assertEqual(result, 0)
        generate.assert_not_called()
        self.assertIn("ElevenLabs-v2.5-Turbo", output)
        self.assertIn("おかえりなさい", output)
        self.assertNotIn(FAKE_KEY, output)

    def test_decline_never_generates(self):
        result, _, generate = self.run_cli([], answer="no")
        self.assertEqual(result, 0)
        generate.assert_not_called()

    def test_explicit_confirmation_generates_once(self):
        result, output, generate = self.run_cli([], answer="yes")
        self.assertEqual(result, 0)
        generate.assert_awaited_once()
        self.assertEqual(generate.call_args.args[:3], (FAKE_KEY, "おかえりなさい", "Alice"))
        self.assertNotIn(FAKE_KEY, output)

    def test_exception_never_exposes_credentials_or_retries(self):
        result, output, generate = self.run_cli([], answer="yes", error=RuntimeError(FAKE_KEY))
        self.assertEqual(result, 1)
        generate.assert_awaited_once()
        self.assertNotIn(FAKE_KEY, output)

    def test_missing_key_does_not_prompt(self):
        old_logging = logging.root.manager.disable
        with patch.dict(os.environ, {"POE_API_KEY": ""}), patch("builtins.input") as prompt:
            with redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()):
                try:
                    self.assertEqual(poe_tts.main([]), 1)
                finally:
                    logging.disable(old_logging)
            prompt.assert_not_called()

    def test_default_output_stays_in_voice_folder(self):
        self.assertEqual(poe_tts.DEFAULT_OUTPUT.parent, Path(poe_tts.__file__).parent / "output")


class HttpTests(unittest.IsolatedAsyncioTestCase):
    def client_factory(self, handler):
        def factory(*args, **kwargs):
            return REAL_ASYNC_CLIENT(*args, transport=httpx.MockTransport(handler), **kwargs)
        return factory

    async def test_file_only_sdk_response_needs_one_request(self):
        requests = []

        def handler(request):
            requests.append(request)
            body = json.loads(request.content)
            self.assertEqual(body["type"], "query")
            self.assertEqual(body["query"][0]["content"], "おかえりなさい --voice Alice")
            self.assertEqual(str(request.url), "https://api.poe.com/bot/ElevenLabs-v2.5-Turbo")
            self.assertEqual(request.headers["Authorization"], f"Bearer {FAKE_KEY}")
            attachment = {"url": AUDIO_URL, "content_type": "audio/mpeg", "name": "voice.mp3"}
            events = "event: file\ndata: " + json.dumps(attachment) + "\n\nevent: done\ndata: {}\n\n"
            return httpx.Response(200, headers={"Content-Type": "text/event-stream"}, text=events)

        with patch.object(httpx, "AsyncClient", side_effect=self.client_factory(handler)):
            url = await poe_tts.generate_audio_url(FAKE_KEY, "おかえりなさい", "Alice")
        self.assertEqual(url, AUDIO_URL)
        self.assertEqual(len(requests), 1)

    async def test_sdk_failure_never_retries_or_prints_key(self):
        requests = []

        def handler(request):
            requests.append(request)
            raise httpx.ReadTimeout(FAKE_KEY)

        captured = io.StringIO()
        with patch.object(httpx, "AsyncClient", side_effect=self.client_factory(handler)):
            with redirect_stdout(captured), redirect_stderr(captured):
                with self.assertRaises(BotError):
                    await poe_tts.generate_audio_url(FAKE_KEY, "おかえりなさい", "Alice")
        self.assertEqual(len(requests), 1)
        self.assertNotIn(FAKE_KEY, captured.getvalue())

    async def test_download_redirect_has_no_poe_credentials(self):
        requests = []

        def handler(request):
            requests.append(request)
            self.assertNotIn("authorization", request.headers)
            if len(requests) == 1:
                return httpx.Response(302, headers={"Location": "https://cdn.example.test/audio.mp3"})
            return httpx.Response(200, content=MP3_DATA, headers={"Content-Type": "audio/mpeg"})

        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "voice.mp3"
            with patch.object(httpx, "AsyncClient", side_effect=self.client_factory(handler)):
                await poe_tts.download_audio(AUDIO_URL, output)
            self.assertEqual(output.read_bytes(), MP3_DATA)
            self.assertEqual(list(Path(directory).iterdir()), [output])

    async def test_invalid_audio_is_not_saved(self):
        def handler(_request):
            return httpx.Response(200, content=b"<html>Error</html>")

        with tempfile.TemporaryDirectory() as directory:
            with patch.object(httpx, "AsyncClient", side_effect=self.client_factory(handler)):
                with self.assertRaises(poe_tts.SpeechError):
                    await poe_tts.download_audio(AUDIO_URL, Path(directory) / "voice.mp3")
            self.assertEqual(list(Path(directory).iterdir()), [])

    async def test_download_does_not_overwrite_existing_file(self):
        def handler(_request):
            return httpx.Response(200, content=MP3_DATA)

        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "voice.mp3"
            output.write_bytes(b"keep existing audio")
            with patch.object(httpx, "AsyncClient", side_effect=self.client_factory(handler)):
                with self.assertRaises(FileExistsError):
                    await poe_tts.download_audio(AUDIO_URL, output)
            self.assertEqual(output.read_bytes(), b"keep existing audio")
            self.assertEqual(list(Path(directory).iterdir()), [output])

    async def test_https_downgrade_is_rejected(self):
        requests = []

        def handler(request):
            requests.append(request)
            return httpx.Response(302, headers={"Location": "http://cdn.example.test/audio.mp3"})

        with tempfile.TemporaryDirectory() as directory:
            with patch.object(httpx, "AsyncClient", side_effect=self.client_factory(handler)):
                with self.assertRaises(poe_tts.SpeechError):
                    await poe_tts.download_audio(AUDIO_URL, Path(directory) / "voice.mp3")
        self.assertEqual(len(requests), 1)


if __name__ == "__main__":
    unittest.main()
