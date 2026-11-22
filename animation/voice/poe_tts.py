"""Generate Japanese speech with Poe's ElevenLabs-v2.5-Turbo bot."""

from __future__ import annotations

import argparse
import asyncio
from contextlib import aclosing
import logging
import os
from pathlib import Path
import sys
import tempfile
from urllib.parse import urlparse

BOT_NAME = "ElevenLabs-v2.5-Turbo"
DEFAULT_TEXT = "おかえりなさい"
DEFAULT_OUTPUT = Path(__file__).resolve().parent / "output" / "okaerinasai.mp3"
MAX_AUDIO_BYTES = 50 * 1024 * 1024


class SpeechError(Exception):
    """An error message that is safe to display without credentials or URLs."""


def quiet_sdk_error(_error: Exception, _message: str) -> None:
    # The SDK's default callback prints raw exceptions. Do not use it here.
    pass


def validate_audio_url(url: str) -> None:
    parsed = urlparse(url)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        raise SpeechError("音声のダウンロードURLが有効なHTTPS URLではありません。")


async def generate_audio_url(api_key: str, text: str, voice: str) -> str:
    import fastapi_poe as fp
    import httpx

    # Match the official get_bot_response wrapper, while controlling retries/logs.
    request = fp.QueryRequest(
        version="1.2",
        type="query",
        query=[fp.ProtocolMessage(role="user", content=f"{text} --voice {voice}")],
        user_id="",
        conversation_id="",
        message_id="",
    )
    async with httpx.AsyncClient(timeout=httpx.Timeout(180, connect=15)) as client:
        async with aclosing(fp.stream_request(
            request,
            bot_name=BOT_NAME,
            api_key=api_key,
            session=client,
            num_tries=1,
            on_error=quiet_sdk_error,
        )) as stream:
            async for partial in stream:
                attachment = partial.attachment
                if attachment is not None and attachment.content_type.lower().startswith("audio/"):
                    validate_audio_url(attachment.url)
                    # The file is ready. Close the stream without a second request.
                    return attachment.url
    raise SpeechError("音声添付を取得できませんでした。自動再生成は行いません。")


def is_mp3(header: bytes) -> bool:
    return header.startswith(b"ID3") or (
        len(header) >= 4
        and header[0] == 0xFF
        and header[1] & 0xE0 == 0xE0
        and header[1] & 0x18 != 0x08
        and header[1] & 0x06 != 0  # AAC ADTS headers have layer bits 00.
        and header[2] >> 4 != 0x0F
        and header[2] & 0x0C != 0x0C
    )


async def download_audio(url: str, output: Path) -> None:
    import httpx

    validate_audio_url(url)
    # A separate client has no Poe Authorization header, including on redirects.
    temp_path = None
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(60, connect=15)) as client:
            for _ in range(6):
                async with client.stream("GET", url) as response:
                    if response.is_redirect:
                        url = str(response.next_request.url)
                        validate_audio_url(url)
                        continue
                    response.raise_for_status()
                    with tempfile.NamedTemporaryFile(
                        dir=output.parent, prefix="poe-tts-", suffix=".part", delete=False
                    ) as audio:
                        temp_path = Path(audio.name)
                        size = 0
                        header = b""
                        async for chunk in response.aiter_bytes():
                            size += len(chunk)
                            if size > MAX_AUDIO_BYTES:
                                raise SpeechError("音声ファイルが保存上限の50 MiBを超えました。")
                            header = (header + chunk)[:16]
                            audio.write(chunk)
                    if not is_mp3(header):
                        raise SpeechError("ダウンロード結果をMP3音声として確認できませんでした。")
                    # Link atomically and refuse to overwrite an existing file.
                    os.link(temp_path, output)
                    return
            raise SpeechError("音声ダウンロードのリダイレクト回数が上限を超えました。")
    finally:
        if temp_path is not None:
            temp_path.unlink(missing_ok=True)


async def generate_and_save(api_key: str, text: str, voice: str, output: Path) -> None:
    url = await generate_audio_url(api_key, text, voice)
    await download_audio(url, output)


def main(argv: list[str] | None = None) -> int:
    # Windows pipes may default to an encoding that cannot represent Japanese.
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description="Poe経由で日本語のMP3音声を生成します。")
    parser.add_argument("--text", default=DEFAULT_TEXT, help="読み上げる文章")
    parser.add_argument("--voice", default="Alice", help="Poeボットの音声名（既定: Alice）")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT, help="保存先の.mp3ファイル")
    parser.add_argument("--dry-run", action="store_true", help="設定のみ表示し、通信しません")
    args = parser.parse_args(argv)

    # This standalone CLI never emits library debug logs, raw responses or exceptions.
    logging.disable(logging.CRITICAL)
    if not args.text.strip() or not args.voice.strip():
        parser.error("文章と音声名は空にできません。")
    if len(f"{args.text} --voice {args.voice}") > 40_000:
        parser.error("音声指定を含む入力は40,000文字以内にしてください。")
    if args.output.suffix.lower() != ".mp3":
        parser.error("保存先には.mp3拡張子を指定してください。")

    print(f"Poeボット: {BOT_NAME}")
    print(f"読み上げ: {args.text}")
    print(f"音声: {args.voice}")
    print(f"保存先: {args.output}")
    if args.dry_run:
        print("設定確認のみです。API呼び出し・ポイント消費はありません。")
        return 0

    api_key = os.environ.get("POE_API_KEY", "").strip()
    if not api_key:
        print("環境変数 POE_API_KEY を設定してください。", file=sys.stderr)
        return 1
    try:
        # Check dependencies and local output access before asking to spend points.
        import fastapi_poe  # noqa: F401
        import httpx

        if args.output.exists():
            raise SpeechError("保存先は既に存在します。--output で別のファイルを指定してください。")
        args.output.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryFile(dir=args.output.parent):
            pass
        print("この音声生成はPoeのポイントを消費します。")
        print("消費量はPoeのボット料金表示を確認してください。自動再試行は行いません。")
        answer = input("1回の生成を実行する場合だけ yes と入力してください: ")
        if answer.strip().lower() != "yes":
            print("キャンセルしました。APIは呼び出していません。")
            return 0
        asyncio.run(generate_and_save(api_key, args.text, args.voice, args.output))
    except (EOFError, KeyboardInterrupt):
        print("\n中止しました。送信後の場合はポイントを消費している可能性があります。")
        return 130
    except ImportError:
        print("python -m pip install -r requirements.txt を実行してください。", file=sys.stderr)
        return 1
    except SpeechError as error:
        print(str(error), file=sys.stderr)
        return 1
    except httpx.HTTPStatusError as error:
        print(f"HTTPエラー: {error.response.status_code}。自動再試行は行いません。", file=sys.stderr)
        return 1
    except Exception:
        # Never print repr(error): it can contain headers, signed URLs or server text.
        print("生成または保存に失敗しました。自動再試行は行いません。", file=sys.stderr)
        print("送信後の失敗ではポイント消費済みの可能性があるため、Poeの利用履歴を確認してください。", file=sys.stderr)
        return 1
    print(f"音声を保存しました: {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
