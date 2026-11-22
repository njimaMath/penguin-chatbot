"""Prepare and generate a confirmed batch of character voice auditions."""

from __future__ import annotations

import argparse
import asyncio
import json
import logging
import os
from pathlib import Path
import re
import sys
import tempfile

from poe_tts import BOT_NAME, SpeechError, generate_and_save, is_mp3

BASE_DIR = Path(__file__).resolve().parent
PLAN_PATH = BASE_DIR / "character_samples.json"
OUTPUT_DIR = BASE_DIR / "output"


def load_plan() -> dict:
    plan = json.loads(PLAN_PATH.read_text(encoding="utf-8"))
    if plan["model"] != BOT_NAME:
        raise SpeechError("試聴プランのモデルとスクリプトのモデルが一致しません。")
    folders = set()
    for character in plan["characters"]:
        folder = character["folder"]
        if not re.fullmatch(r"[a-z_]+", folder) or folder in folders:
            raise SpeechError("キャラクターフォルダの指定が不正です。")
        folders.add(folder)
        voices = character["voices"]
        if not voices or len(voices) != len(set(voices)):
            raise SpeechError("音声候補が空か、重複しています。")
        for voice in voices:
            if not re.fullmatch(r"[A-Za-z ]+", voice):
                raise SpeechError("音声名の指定が不正です。")
            if not character["text"].strip() or len(f"{character['text']} --voice {voice}") > 40_000:
                raise SpeechError("読み上げ文章の長さが不正です。")
    return plan


def jobs_for(plan: dict, output_dir: Path = OUTPUT_DIR) -> list[dict]:
    return [
        {
            "name": character["name"],
            "text": character["text"],
            "voice": voice,
            "path": output_dir / character["folder"] / f"{number:02d}_{voice.replace(' ', '_')}.mp3",
        }
        for character in plan["characters"]
        for number, voice in enumerate(character["voices"], start=1)
    ]


def prepare_folders(plan: dict, output_dir: Path = OUTPUT_DIR) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)
    index = [
        "# 登場人物の声の比較サンプル",
        "",
        f"台本: {plan['source']} / モデル: {BOT_NAME}",
        "",
        "同じキャラ内では同じセリフを読み上げ、声質と日本語の発音を比較します。",
        "声・話し方の設定は候補を選ぶための目安です。読み上げ文には含めません。",
        "音声リンクは生成完了後に開けます。",
        "",
        "| キャラクター | 声の方向性 | 候補 |",
        "|---|---|---|",
    ]
    for character in plan["characters"]:
        folder = output_dir / character["folder"]
        folder.mkdir(exist_ok=True)
        with tempfile.TemporaryFile(dir=folder):
            pass
        samples = jobs_for({"characters": [character]}, output_dir)
        links = " / ".join(f"[{job['voice']}]({job['path'].name})" for job in samples)
        index_links = " / ".join(
            f"[{job['voice']}]({character['folder']}/{job['path'].name})" for job in samples
        )
        index.append(
            f"| [{character['name']}（{character['animal']}）]({character['folder']}/README.md) "
            f"| {character['direction']} | {index_links} |"
        )
        note = (
            f"# {character['name']}（{character['animal']}）\n\n"
            f"声の方向性: {character['direction']}\n\n"
            f"読み上げ: {character['text']}\n\n"
            f"候補: {links}\n\n"
            "台本のセリフを使用しています。ピーとゴローは複数のセリフをつないでいます。\n"
        )
        (folder / "README.md").write_text(note, encoding="utf-8")
        (folder / "sample_text.txt").write_text(character["text"] + "\n", encoding="utf-8")
    (output_dir / "README.md").write_text("\n".join(index) + "\n", encoding="utf-8")


def pending_jobs(jobs: list[dict]) -> list[dict]:
    pending = []
    for job in jobs:
        path = job["path"]
        if path.exists():
            with path.open("rb") as audio:
                if not is_mp3(audio.read(16)):
                    raise SpeechError("既存ファイルがMP3ではありません。生成前に保存先を確認してください。")
        else:
            pending.append(job)
    return pending


async def generate_batch(api_key: str, jobs: list[dict]) -> None:
    # Sequential calls, no automatic retries. Stop at the first failed sample.
    for number, job in enumerate(jobs, start=1):
        print(f"[{number}/{len(jobs)}] {job['name']} / {job['voice']}", flush=True)
        await generate_and_save(api_key, job["text"], job["voice"], job["path"])
        print(f"保存: {job['path']}", flush=True)


def main(argv: list[str] | None = None) -> int:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    logging.disable(logging.CRITICAL)
    parser = argparse.ArgumentParser(description="台本に沿った6体の声の比較サンプルを作ります。")
    parser.add_argument("--prepare", action="store_true", help="フォルダと試聴テキストを用意し、通信せず終了")
    args = parser.parse_args(argv)
    submitted = False
    try:
        plan = load_plan()
        prepare_folders(plan)
        jobs = jobs_for(plan)
        pending = pending_jobs(jobs)
        print(f"モデル: {BOT_NAME} / 全{len(jobs)}本 / 未生成{len(pending)}本")
        for job in pending:
            print(f"{job['name']} / {job['voice']}: {job['text']}")
        if args.prepare or not pending:
            print("API呼び出しはありません。")
            return 0
        import fastapi_poe  # noqa: F401
        import httpx  # noqa: F401

        api_key = os.environ.get("POE_API_KEY", "").strip()
        if not api_key:
            raise SpeechError("環境変数 POE_API_KEY を設定してください。")
        print(f"Poeポイントを消費する生成を最大{len(pending)}回実行します。自動再試行は行いません。")
        print("消費量はPoeの料金表示を確認してください。送信後の失敗でも消費される場合があります。")
        if input("この一括生成を実行する場合だけ yes と入力してください: ").strip().lower() != "yes":
            print("キャンセルしました。API呼び出しはありません。")
            return 0
        submitted = True
        asyncio.run(generate_batch(api_key, pending))
    except (KeyboardInterrupt, EOFError):
        print("中止しました。")
        if submitted:
            print("送信済みの生成については、Poeの利用履歴を確認してください。")
        return 130
    except ImportError:
        print("python -m pip install -r requirements.txt を実行してください。", file=sys.stderr)
        return 1
    except SpeechError as error:
        print(str(error), file=sys.stderr)
        if submitted:
            print("送信済みの生成については、Poeの利用履歴を確認してください。", file=sys.stderr)
        return 1
    except Exception:
        # Do not print SDK exceptions, credentials, response bodies or signed URLs.
        print("準備・生成・保存のいずれかに失敗しました。自動再試行は行いません。", file=sys.stderr)
        if submitted:
            print("送信済みの生成については、Poeの利用履歴を確認してください。", file=sys.stderr)
        return 1
    print("声の比較サンプルを保存しました。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
