"""Record the selected episode-one pickups using the established Poe cast."""

import argparse
import asyncio
import hashlib
import json
import logging
from pathlib import Path
import re
import sys

ANIMATION = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ANIMATION / "voice"))
from episode1_voice import read_api_key, validate_hiragana
from poe_tts import BOT_NAME, generate_and_save, is_mp3


# Only punctuation changes here. Japanese text inside stage directions would
# itself be spoken by this bot, so use phrasing and existing character voices.
PICKUPS = {
    "02_01_chick": "らんだむ……じま？",
    "04_01_chick": "……ほんとだ。",
    "05_01_chick": "ねえ、らんだむって……なに？",
    "06_01_penguin": "いいしつもんだ。こたえるのに……ろくわ、かかる。",
    "07_01_chick": "ろくわ！？",
    "09_01_rabbit": "やけましたよ〜。ぴよちゃんの、かんげいかいです！",
    "12_01_bear": "ごろーだ！ きたいちは、むげんだいだ！",
    "12_02_chick": "どういう、いみ？",
    "13_01_blue_bird": "わたしは、おそらにいるから……あとで、わけてね！",
    "13_02_rabbit": "もう……るりちゃんたら。",
    "14_01_chick": "あの、ぺんぎんさんは？",
    "14_02_rabbit": "ぴーさん。ちょっと、かわってるけど……しまでいちばん、あたまがいいんですよ。",
    "16_01_chick": "きりくちが、さんかくけいのへんよりながくなる、かくりつは？ あてたひとが、さいしょのひとくち！",
    "17_01_penguin": "……それ、かそく？",
    "17_02_chick": "かそく？",
    "20_01_bear": "ちまちまするな！ きりくちのまんなかのてんを、えんのなかから、どーんとえらぶ！ ちいさいえんにはいれば、ながい。めんせきひで、よんぶんのいちだ！",
    "21_01_frog": "どれが、ただしいの！？",
    "21_02_rabbit": "どれがただしいの！？",
    "21_03_bear": "どれが、ただしいの！？",
    "22_01_bear": "おれのが、いちばん、おおきくかんがえてる！",
    "22_02_rabbit": "わたしのが、いちばんていねいです！",
    "22_03_frog": "ぼくのが、いちばん、らくけろ。",
    "24_01_chick": "……ぼくが、へんなもんだいを、だしたから……。",
    "25_01_penguin": "さんにんとも、ただしい。まちがっているのは、もんだいのほうだ。",
    "26_01_chick": "やっぱり……ぼくのもんだいが……。",
    "26_02_penguin": "いや、いいもんだいだ。ひゃくねんいじょうまえ、べるとらんというすうがくしゃも、おなじもんだいで、せかいじゅうをこまらせた。",
    "27_01_penguin": "「らんだむに」は、ただのけいようしじゃない。どのそくどでえらぶかを、きめないと……こたえは、きまらない。",
    "29_01_chick": "きいていい、できごと？ きいちゃだめなできごと、なんてあるの？",
    "30_01_penguin": "ある。でも、そのはなしは、すうがくかにねんであおう。",
    "31_02_penguin": "えらびかたを、きめればいい。ごろーのやりかたでいこう。きりくちのまんなかを、だーつできめる。",
    "32_02_frog": "まだ、なげてないけろ。",
    "32_01_bear": "おれの、かちだな！",
    "34_02_chick": "てんは、めんせきぜろだから……ぜろ？",
    "34_03_penguin": "そうだ。だから……きらくに、なげろ。",
    "38_01_bear": "まんなかが、ちゅうしんだと……きりくちのむきが、きまらないぞ！？",
    "40_01_rabbit": "まんなかをとおるなら……どのむきにも、きれますね。",
    "41_01_frog": "みんな、おなじおおきさけろ。",
    "41_02_bear": "……もんく、なしだ。",
    "42_02_bear": "おれもだ。",
    "42_03_frog": "けろ、けろ。",
    "43_01_chick": "かくりつぜろのきせきが……いちばんこうへいなきりかたを、くれたね！",
    "44_01_rabbit": "るりちゃんのぶんは、とっておきますね。",
    "45_01_penguin": "かくりつぜろは、「おこらない」じゃない。かくりついちは、「かならず」じゃない。だから、すうがくしゃは、こういう。",
    "46_01_penguin": "ほとんど、かくじつに。",
    "46_02_chick": "ほとんど……かくじつに……。",
    "47_01_blue_bird": "みんなー！ そらからだと……ぱんけーきが、てんにみえるよ！",
    "49_01_chick": "ぴー？",
    "49_02_penguin": "なんでもない。",
    "51_01_bear": "ひっしょうほうを、みつけた！ じかい……くまの、はちみつひっしょうほう！",
    "51_02_chick": "じかいも、ほとんどかくじつに……みてね！",
}
MASTERS = ANIMATION / "voice/story1_pickups"
LEAD_INS = {"12_02_chick": "23_01_chick", "17_02_chick": "29_01_chick"}
FOLLOW_UPS = {"49_01_chick": "29_01_chick"}


def provider_text(entry):
    identifier = entry["id"]
    if identifier not in LEAD_INS and identifier not in FOLLOW_UPS:
        return PICKUPS[identifier]
    readings = json.loads((ANIMATION / "voice/episode1_readings.json").read_text(encoding="utf-8"))
    if identifier in LEAD_INS:
        lead = validate_hiragana(readings[LEAD_INS[identifier]]["speech_text"])
        return lead + "　……　" + PICKUPS[identifier]
    follow = validate_hiragana(readings[FOLLOW_UPS[identifier]]["speech_text"])
    return PICKUPS[identifier] + "　……　" + follow


def pickup_path(entry):
    text = PICKUPS[entry["id"]]
    validate_hiragana(text, entry["id"])
    if re.sub(r"[^ぁ-ゖー]", "", text) != re.sub(r"[^ぁ-ゖー]", "", entry["speech_text"]):
        raise ValueError(f"Pickup differs from the approved reading for {entry['id']}")
    variant = hashlib.sha256("\0".join([BOT_NAME, entry["voice"], provider_text(entry)]).encode()).hexdigest()[:12]
    return MASTERS / f"{entry['id']}-{variant}.mp3"


def adopt(jobs):
    """Pin the reviewed audio files so the mixer checks the exact performances."""
    target = MASTERS / "checksums.json"
    checks = json.loads(target.read_text(encoding="utf-8")) if target.exists() else {}
    for entry, path in jobs:
        data = path.read_bytes()
        if not is_mp3(data[:16]):
            raise ValueError(f"Invalid recording for {entry['id']}")
        checks[entry["id"]] = hashlib.sha256(data).hexdigest()
    temp = target.with_suffix(".tmp")
    temp.write_text(json.dumps(checks, indent=2) + "\n", encoding="utf-8")
    temp.replace(target)


async def record(jobs):
    pending = [(e, path) for e, path in jobs if not path.is_file()]
    if not pending:
        return
    key = read_api_key()
    if not key:
        raise SystemExit("POE_API_KEY is required to record missing pickups.")
    MASTERS.mkdir(parents=True, exist_ok=True)
    for entry, path in pending:
        print(f"Recording {entry['id']} / {entry['voice']}", flush=True)
        await generate_and_save(key, provider_text(entry), entry["voice"], path)
        print(f"Saved {path.name}", flush=True)


if __name__ == "__main__":
    logging.disable(logging.CRITICAL)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ids", nargs="*", help="Specific pickup IDs (default: all planned pickups)")
    parser.add_argument("--adopt", action="store_true", help="Pin the selected recordings after checking them locally")
    args = parser.parse_args()
    source = json.loads((ANIMATION / "production/voice_manifest.json").read_text(encoding="utf-8"))
    entries = {e["id"]: e for shot in source["shots"] for e in shot["entries"]}
    ids = args.ids or PICKUPS
    if set(ids) - PICKUPS.keys():
        parser.error("Every ID must be present in PICKUPS.")
    jobs = [(entries[key], pickup_path(entries[key])) for key in ids]
    if args.adopt:
        adopt(jobs)
        raise SystemExit(0)
    try:
        asyncio.run(record(jobs))
    except Exception as exc:
        # Signed attachment URLs and authorization headers must stay private.
        response = getattr(exc, "response", None)
        code = getattr(response, "status_code", None)
        raise SystemExit(f"Pickup failed ({type(exc).__name__}, HTTP {code}).") from None
