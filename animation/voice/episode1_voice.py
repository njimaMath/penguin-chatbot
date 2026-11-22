"""Prepare or generate episode 1 dialogue with the designated Poe bot."""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import logging
import os
from pathlib import Path
import re
import sys
from contextlib import contextmanager

from poe_tts import BOT_NAME, SpeechError, generate_and_save, is_mp3

ROOT = Path(__file__).resolve().parents[2]
STORYBOARD = "animation/story/story1/story1.txt"
SOURCE = ROOT / STORYBOARD
MANIFEST = ROOT / "animation/production/voice_manifest.json"
READINGS = ROOT / "animation/voice/episode1_readings.json"
TAKE = "episode1_sokuon"
OUTPUT = ROOT / "animation/output/voice_takes" / TAKE
WORK_MANIFEST = OUTPUT / "manifest.json"
PREVIOUS_TAKE = OUTPUT.parent / "episode1_take02"
SOKUON_REVIEW = Path(__file__).with_name("episode1_sokuon_review.json")
PIYO_SELECTION = ROOT / "animation/voice/selected_piyo_voice.json"
VOICES = {
    "ピー": ("penguin", "Alice"),
    "ピヨ": ("chick", "Jessica"),
    "ミミ": ("rabbit", "River"),
    "ケロ": ("frog", "Bill"),
    "ルリ": ("blue_bird", "Sarah"),
    "ゴロー": ("bear", "George"),
}
SPEECH = re.compile(r'(ピヨ|ルリ|ピー|ミミ|ケロ|ゴロー|3人)(?:（([^）]*)）)?「+(.*?)」+')
NON_READING = re.compile(r'[^ぁ-ゖー、。！？!?…〜～「」『』（）()\s.,・]')


def validate_hiragana(text: str, entry_id: str = "") -> str:
    """Reject unread source notation before it can reach the paid TTS request."""
    if not re.search(r'[ぁ-ゖ]', text) or NON_READING.search(text):
        raise SpeechError(f"読み上げ文はひらがなと句読点で指定してください: {entry_id}")
    return text


def speech_text(text: str, entry_id: str, readings: dict) -> str:
    item = readings.get(entry_id)
    display = text.replace("**", "")
    if not isinstance(item, dict) or item.get("display_text") != display:
        raise SpeechError(f"台本と読み辞書が一致しません: {entry_id}")
    spoken = item.get("speech_text", "")
    if not isinstance(spoken, str):
        raise SpeechError(f"読み辞書の形式が正しくありません: {entry_id}")
    return validate_hiragana(spoken, entry_id)


def estimate_duration(text: str) -> float:
    # Japanese character counts give a scheduling estimate, never an audio duration.
    spoken = re.sub(r'[\s…、。！？!?,.「」『』ー〜"/]', "", text)
    return round(max(0.8, len(spoken) / 6.0 + text.count("。") * .18 + .25), 3)


def recording_key(entry: dict) -> str:
    """Changing the script, provider input or voice starts a separate cache file."""
    fields = (BOT_NAME, entry["voice"], entry["text"], entry["speech_text"])
    return hashlib.sha256("\0".join(fields).encode("utf-8")).hexdigest()


def choose_recording(entry: dict, review: dict) -> None:
    identifier = entry["id"]
    key = recording_key(entry)
    selection = review["recordings"].get(identifier, {})
    is_selected = selection.get("input_sha256") == key
    retake = review["lines"].get(identifier, {}).get("decision") == "retake"
    if is_selected and "source" in selection:
        suffix = Path(selection["source"]).suffix
        released_file = OUTPUT / f"{identifier}{suffix}"
        entry.update(file=released_file.relative_to(ROOT).as_posix(), recording_source=selection["source"],
                     recording_sha256=selection["audio_sha256"], recording_decision="retake",
                     recording_model=selection["model"], recording_duration_seconds=selection["duration_seconds"])
        return
    released_file = OUTPUT / f"{identifier}.mp3"
    master = OUTPUT / "sources" / identifier / "master.mp3" if retake else PREVIOUS_TAKE / f"{identifier}.mp3"
    if is_selected and (master.is_file() or released_file.is_file()):
        entry["file"] = released_file.relative_to(ROOT).as_posix()
        entry["recording_source"] = master.relative_to(ROOT).as_posix()
        entry["recording_sha256"] = selection["audio_sha256"]
        entry["recording_decision"] = "retake" if retake else "reuse"
        recipe = master.parent / "edit.json" if retake else PREVIOUS_TAKE / "sources" / identifier / "edit.json"
        if recipe.is_file():
            edit = json.loads(recipe.read_text(encoding="utf-8"))
            if edit["composite_sha256"] != selection["audio_sha256"]:
                raise SpeechError(f"編集音声と採用記録が一致しません: {identifier}")
            entry["performance_edit"] = recipe.relative_to(ROOT).as_posix()
            entry["edit_sha256"] = edit["composite_sha256"]
        return
    variant = OUTPUT / "variants" / f"{identifier}-{key}.mp3"
    entry["file"] = variant.relative_to(ROOT).as_posix()
    entry["recording_decision"] = "generate"


def mp3_duration(path: Path) -> float:
    """Sum valid MPEG Layer III frames; ignore metadata and trailing tags."""
    data = path.read_bytes()
    offset = 0
    if data.startswith(b"ID3") and len(data) >= 10:
        offset = 10 + sum((data[6 + i] & 127) << (21 - 7 * i) for i in range(4))
        if data[5] & 16:
            offset += 10
    duration = 0.0
    frames = 0
    while offset + 4 <= len(data):
        b0, b1, b2, _ = data[offset:offset + 4]
        if b0 != 255 or b1 & 224 != 224:
            offset += 1
            continue
        version = (b1 >> 3) & 3
        layer = (b1 >> 1) & 3
        bitrate_index = b2 >> 4
        rate_index = (b2 >> 2) & 3
        if version == 1 or layer != 1 or bitrate_index in (0, 15) or rate_index == 3:
            offset += 1
            continue
        mpeg1 = version == 3
        rates = (44100, 48000, 32000)
        rate = rates[rate_index] // (1 if mpeg1 else (2 if version == 2 else 4))
        bitrates = ((0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320)
                    if mpeg1 else (0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160))
        frame_length = ((144000 if mpeg1 else 72000) * bitrates[bitrate_index]) // rate + ((b2 >> 1) & 1)
        if offset + frame_length > len(data):
            break
        duration += (1152 if mpeg1 else 576) / rate
        frames += 1
        offset += frame_length
    if not frames:
        raise SpeechError("MP3の再生時間を確認できませんでした。")
    return round(duration, 3)


def build_plan() -> dict:
    source = SOURCE.read_text(encoding="utf-8-sig")
    readings = json.loads(READINGS.read_text(encoding="utf-8-sig"))
    selection = json.loads(PIYO_SELECTION.read_text(encoding="utf-8"))
    review = json.loads(SOKUON_REVIEW.read_text(encoding="utf-8"))
    reference = ROOT / selection["reference_audio_file"]
    if (selection.get("model") != BOT_NAME or selection.get("voice") != VOICES["ピヨ"][1]
            or selection.get("processing") != "none" or selection.get("pitch_semitones") != 0
            or selection.get("tempo") != 1 or not selection.get("reference_audio_sha256")
            or (reference.is_file() and hashlib.sha256(reference.read_bytes()).hexdigest() != selection["reference_audio_sha256"])):
        raise SpeechError("採用されたピヨのサンプルと声設定を確認できません。")
    shots = []
    for line in source.splitlines():
        cells = [cell.strip() for cell in line.split("|")]
        if len(cells) != 6 or not cells[1].isdigit():
            continue
        shot = int(cells[1])
        entries = []
        for match in SPEECH.finditer(cells[4]):
            speaker, direction, text = match.groups()
            speakers = ("ケロ", "ミミ", "ゴロー") if speaker == "3人" else (speaker,)
            parallel = f"shot_{shot:02d}_chorus" if len(speakers) > 1 else None
            for name in speakers:
                animal, voice = VOICES[name]
                entry_id = f"{shot:02d}_{len(entries) + 1:02d}_{animal}"
                spoken = speech_text(text, entry_id, readings)
                entry = {
                    "id": entry_id,
                    "shot": shot,
                    "speaker": name,
                    "character": animal,
                    "voice": voice,
                    "direction": direction or "",
                    "text": text.replace("**", ""),
                    "speech_text": spoken,
                    "estimated_duration_seconds": estimate_duration(spoken),
                    "parallel_group": parallel,
                }
                choose_recording(entry, review)
                entries.append(entry)
        shots.append({"shot": shot, "source_duration_seconds": int(cells[2]), "entries": entries})
    if [item["shot"] for item in shots] != list(range(1, 52)):
        raise SpeechError("台本の51カットを一意に読み取れませんでした。")
    entries = [entry for shot in shots for entry in shot["entries"]]
    if len(entries) != 66 or {entry["id"] for entry in entries} != set(readings):
        raise SpeechError("台本の66発話と読み辞書の対応が一意ではありません。")
    return {
        "version": 5,
        "take": TAKE,
        "model": BOT_NAME,
        "source": STORYBOARD,
        "source_sha256": hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
        "readings_source": "animation/voice/episode1_readings.json",
        "readings_sha256": hashlib.sha256(READINGS.read_bytes()).hexdigest(),
        "sokuon_review": SOKUON_REVIEW.relative_to(ROOT).as_posix(),
        "speech_preprocessing": "文脈を確認した手動ひらがな読み。表示原稿と完全照合し、未変換文字は送信前に拒否。",
        "voice_selection": "ピヨはユーザー採用のJessica。ルリは試聴候補のSarah。ピーはAlice、ミミはRiver、ケロはBill、ゴローはGeorge。",
        "selected_piyo_voice_source": PIYO_SELECTION.relative_to(ROOT).as_posix(),
        "selected_piyo_voice": selection,
        "voices": {name: {"character": animal, "voice": voice} for name, (animal, voice) in VOICES.items()},
        "timing_note": "実音声があればMPEGフレーム長、なければ日本語文字数による仮見積もり。自然な会話に合わせカット尺を延長。",
        "shots": shots,
    }


def update_timing(plan: dict) -> None:
    generated = 0
    count = 0
    start = 0.0
    for shot in plan["shots"]:
        offset = .35
        group_starts = {}
        group_ends = {}
        for entry in shot["entries"]:
            count += 1
            path = ROOT / entry["file"]
            if path.exists():
                duration = entry.get("recording_duration_seconds")
                entry["duration_seconds"] = duration if duration is not None else mp3_duration(path)
                entry["sha256"] = hashlib.sha256(path.read_bytes()).hexdigest()
                entry["status"] = "generated"
                generated += 1
            else:
                entry["duration_seconds"] = None
                entry["status"] = "pending"
            duration = entry["duration_seconds"] or entry["estimated_duration_seconds"]
            group = entry["parallel_group"]
            if group:
                group_starts.setdefault(group, offset)
                entry["offset_seconds"] = group_starts[group]
                group_ends[group] = max(group_ends.get(group, offset), entry["offset_seconds"] + duration)
                offset = group_ends[group] + .22
            else:
                entry["offset_seconds"] = round(offset, 3)
                offset += duration + .22
        shot["duration_seconds"] = round(max(shot["source_duration_seconds"], offset + .35), 3)
        shot["start_seconds"] = round(start, 3)
        start += shot["duration_seconds"]
        for entry in shot["entries"]:
            entry["start_seconds"] = round(shot["start_seconds"] + entry["offset_seconds"], 3)
    plan["status"] = "complete" if generated == count else "pending_audio"
    plan["generated_count"] = generated
    plan["dialogue_count"] = count
    plan["duration_seconds"] = round(start, 3)


def write_manifest(plan: dict, target: Path | None = None) -> None:
    if target is None:
        target = WORK_MANIFEST
    target.parent.mkdir(parents=True, exist_ok=True)
    temporary = target.with_suffix(".tmp")
    temporary.write_text(json.dumps(plan, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(temporary, target)


def validate_resume(plan: dict) -> None:
    previous = {}
    if WORK_MANIFEST.is_file():
        old = json.loads(WORK_MANIFEST.read_text(encoding="utf-8"))
        previous = {entry["id"]: entry for shot in old["shots"] for entry in shot["entries"]}
    for shot in plan["shots"]:
        for entry in shot["entries"]:
            path = ROOT / entry["file"]
            master = None
            expected = entry.get("recording_sha256") or entry.get("edit_sha256")
            if entry.get("recording_source"):
                master = ROOT / entry["recording_source"]
            elif entry.get("performance_edit"):
                master = (ROOT / entry["performance_edit"]).with_name("master.mp3")
            if master is not None and not path.exists():
                # All promoted performances have an exact local recovery source.
                data = master.read_bytes()
                if hashlib.sha256(data).hexdigest() != expected:
                    raise SpeechError(f"採用音声のマスターを確認できません: {entry['id']}")
                temp = path.with_suffix(".restore")
                temp.write_bytes(data)
                os.replace(temp, path)
            if not path.exists():
                continue
            old = previous.get(entry["id"])
            if old and old.get("file") != entry["file"]:
                old = None
            receipt = path.with_suffix(".sha256")
            if entry.get("recording_decision") == "generate" and receipt.is_file():
                expected = receipt.read_text(encoding="ascii").strip()
            if old is None and not expected:
                raise SpeechError(f"既存音声に確認記録がありません: {entry['id']}")
            if old and (old.get("speech_text") != entry["speech_text"] or old.get("voice") != entry["voice"] or old.get("file") != entry["file"]):
                raise SpeechError(f"既存音声と台本・声の対応を確認できません: {entry['id']}")
            data = path.read_bytes()
            if expected and hashlib.sha256(data).hexdigest() != expected:
                raise SpeechError(f"採用音声のチェックサムが一致しません: {entry['id']}")
            if path.suffix == ".wav":
                if data[:4] != b"RIFF" or data[8:12] != b"WAVE":
                    raise SpeechError(f"既存音声がWAVではありません: {entry['id']}")
            elif not is_mp3(data[:16]):
                raise SpeechError(f"既存音声がMP3ではありません: {entry['id']}")
            if old and old.get("sha256") and hashlib.sha256(data).hexdigest() != old["sha256"]:
                raise SpeechError(f"既存音声のチェックサムが一致しません: {entry['id']}")


def read_api_key() -> str:
    key = os.environ.get("POE_API_KEY", "").strip()
    if key:
        return key
    # Local dotenv is optional. Only read this one variable and never echo it.
    for envfile in (ROOT / ".env", ROOT / ".env.local", ROOT / "animation/.env", ROOT / "animation/voice/.env"):
        if envfile.is_file():
            for line in envfile.read_text(encoding="utf-8-sig").splitlines():
                match = re.match(r"\s*(?:export\s+)?POE_API_KEY\s*=\s*(.*?)\s*$", line)
                if match:
                    key = match[1].strip().strip('\"\'')
                    if key:
                        return key
    if os.name == "nt":
        import winreg
        for hive, registry_path in ((winreg.HKEY_CURRENT_USER, "Environment"),
                                    (winreg.HKEY_LOCAL_MACHINE, r"SYSTEM\CurrentControlSet\Control\Session Manager\Environment")):
            try:
                with winreg.OpenKey(hive, registry_path) as registry:
                    key = str(winreg.QueryValueEx(registry, "POE_API_KEY")[0]).strip()
                    if key:
                        return key
            except OSError:
                pass
    return ""


async def generate(plan: dict, api_key: str, piyo_only: bool = False) -> None:
    pending = [entry for shot in plan["shots"] for entry in shot["entries"] if entry["status"] == "pending"]
    if piyo_only and any(entry["character"] != "chick" for entry in pending):
        raise SpeechError("ピヨ以外の未生成音声があるため停止しました。既存音声を確認してください。")
    for number, entry in enumerate(pending, 1):
        print(f"[{number}/{len(pending)}] {entry['id']} {entry['speaker']} / {entry['voice']}", flush=True)
        path = ROOT / entry["file"]
        path.parent.mkdir(parents=True, exist_ok=True)
        validate_hiragana(entry["speech_text"], entry["id"])
        await generate_and_save(api_key, entry["speech_text"], entry["voice"], path)
        if entry.get("recording_decision") == "generate":
            receipt = path.with_suffix(".sha256")
            temporary = receipt.with_suffix(".tmp")
            temporary.write_text(hashlib.sha256(path.read_bytes()).hexdigest() + "\n", encoding="ascii")
            os.replace(temporary, receipt)
        update_timing(plan)
        write_manifest(plan)
        print(f"保存済み {entry['duration_seconds']:.3f}s", flush=True)


@contextmanager
def take_lock():
    """Release the OS lock automatically if an interrupted session exits."""
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with (OUTPUT / ".lock").open("a+b") as lock:
        lock.seek(0)
        try:
            if os.name == "nt":
                import msvcrt
                msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            raise SpeechError("同じテイクを処理しているセッションがあります。") from None
        yield


def main() -> int:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    logging.disable(logging.CRITICAL)
    parser = argparse.ArgumentParser(description="第1話の全セリフを指定のPoe botで準備・生成")
    parser.add_argument("--generate", action="store_true", help="ユーザーが依頼した全セリフの音声生成を実行")
    parser.add_argument("--piyo-only", action="store_true", help="ピヨだけを生成し、ほかの音声が不足していれば停止")
    args = parser.parse_args()
    try:
        with take_lock():
            plan = build_plan()
            validate_resume(plan)
            update_timing(plan)
            write_manifest(plan)
            print(f"{BOT_NAME} / {TAKE}: {plan['generated_count']}/{plan['dialogue_count']}本生成済み", flush=True)
            if args.generate and plan["status"] != "complete":
                key = read_api_key()
                if not key:
                    print("POE_API_KEY が未設定です。", file=sys.stderr)
                    return 2
                asyncio.run(generate(plan, key, args.piyo_only))
            if plan["status"] == "complete":
                write_manifest(plan, MANIFEST)
    except SpeechError as error:
        print(str(error), file=sys.stderr)
        return 1
    except Exception as error:
        # Never log API response bodies, credentials, URLs or raw exception text.
        print(f"生成処理が停止しました ({type(error).__name__})。自動再試行は行いません。", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
