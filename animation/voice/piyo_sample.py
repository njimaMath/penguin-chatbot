"""Generate a bright Piyo audition from reviewed hiragana dialogue."""
import argparse
import asyncio
import hashlib
import json
import logging
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time

from episode1_voice import read_api_key, validate_hiragana, mp3_duration
from poe_tts import BOT_NAME, SpeechError, generate_and_save

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
PROFILE=HERE/'piyo_sample_profile.json'


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    for stream in (sys.stdout,sys.stderr):
        if hasattr(stream,'reconfigure'):stream.reconfigure(encoding='utf-8',errors='replace')
    logging.disable(logging.CRITICAL)
    parser=argparse.ArgumentParser(description='ピヨの明るい試聴サンプルを生成')
    parser.add_argument('--generate',action='store_true')
    parser.add_argument('--source',type=Path,help='保存済みのPoe原音を再処理。APIは呼ばない')
    parser.add_argument('--ffmpeg',required=True)
    args=parser.parse_args()
    try:
        profile=json.loads(PROFILE.read_text(encoding='utf-8'))
        if profile['model']!=BOT_NAME:raise SpeechError('指定ボットが一致しません。')
        validate_hiragana(profile['speech_text'],'piyo_sample')
        target=ROOT/profile['target']
        if target.resolve()!=HERE/'output/chick/01_River.mp3':raise SpeechError('サンプル保存先が不正です。')
        factor=2**(profile['pitch_semitones']/12)
        effect=None if profile.get('processing')=='none' else (f"rubberband=tempo={profile['tempo']}:pitch={factor:.9f}:formant={profile['formant']}"
                ':transients=smooth:detector=soft:pitchq=quality,highpass=f=90,lowpass=f=10000,'
                'loudnorm=I=-19:TP=-1.5:LRA=7')
        print(f"{BOT_NAME} / {profile['voice']} / pitch +{profile['pitch_semitones']:g} semitones / tempo {profile['tempo']}")
        if not args.generate and not args.source:
            print('生成・差し替えは実行していません。');return 0
        key=read_api_key() if not args.source else ''
        if not args.source and not key:raise SpeechError('POE_API_KEY が未設定です。')
        version=target.parent/'versions'/('piyo_voice_'+time.strftime('%Y%m%d_%H%M%S',time.gmtime()))
        version.mkdir(parents=True,exist_ok=False)
        previous=version/'01_River_before.mp3'
        if target.exists():shutil.copy2(target,previous)
        source=version/'poe_source.mp3'
        if args.source:shutil.copy2(args.source,source)
        else:asyncio.run(generate_and_save(key,profile['speech_text'],profile['voice'],source))
        processed=version/'piyo_sample.mp3'
        if effect is None:
            shutil.copy2(source,processed)
        else:
            command=[args.ffmpeg,'-hide_banner','-loglevel','warning','-nostdin','-y','-i',str(source),
                     '-af',effect,'-ar','44100','-ac','1','-c:a','libmp3lame','-b:a','192k',str(processed)]
            with (version/'processing.log').open('wb') as log:
                result=subprocess.run(command,stdout=log,stderr=subprocess.STDOUT)
            if result.returncode:raise SpeechError('音声調整に失敗しました。原音はversions内に保存されています。')
        duration=mp3_duration(processed)
        check=subprocess.run([args.ffmpeg,'-v','error','-nostdin','-i',str(processed),'-f','null','-'],capture_output=True)
        if check.returncode or duration<=0:raise SpeechError('調整音声を正常にデコードできませんでした。')
        report={**profile,'pitch_ratio':factor,'ffmpeg_filter':effect,'source_file':str(source.relative_to(ROOT)),
                'source_sha256':sha(source),'processed_sha256':sha(processed),'duration_seconds':duration,
                'original_file':str(previous.relative_to(ROOT)) if previous.exists() else None,
                'original_sha256':sha(previous) if previous.exists() else None,'decode_passed':True}
        staged=target.with_name('.01_River.replacing.mp3')
        shutil.copy2(processed,staged)
        for attempt in range(41):
            try:os.replace(staged,target);break
            except PermissionError:
                if attempt==40:raise
                time.sleep(.05)
        os.utime(target,None)
        preview=target.with_name('01_Piyo_bubbly.mp3')
        shutil.copy2(target,preview)
        os.utime(preview,None)
        report['preview_file']=preview.relative_to(ROOT).as_posix()
        (version/'sample_profile.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        (target.parent/'01_River.profile.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        print('UPDATED',target)
        print('DURATION',duration,'BACKUP',previous)
    except SpeechError as error:
        print(str(error),file=sys.stderr);return 1
    except Exception as error:
        print(f'処理を停止しました ({type(error).__name__})。自動再試行はしません。',file=sys.stderr);return 1
    return 0


if __name__=='__main__':raise SystemExit(main())
