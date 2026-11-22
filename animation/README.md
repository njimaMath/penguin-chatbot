# ほとんど確実に ともだち　第1話「ランダムってなんですか？」

[第1話を再生する](output/story1.mp4)　[日本語字幕](output/story1.srt)　[音声だけを再生する](output/soundtrack.wav)

全6話の配布用動画は [output/](output/) に、各話のサムネイルと投稿用の説明文は [publishing/](publishing/) にあります。

ブラウザーで再生するには、リポジトリ直下で `python animation/browser/preview.py` を起動して、同じPCで再生リンクを開きます。[ブラウザーで再生](http://127.0.0.1:8765/story1.mp4)

再生成の手順、6人の声としぐさ、同じ場面での身長比の合わせ方は、[第1話の制作ガイド（英語）](PRODUCTION_GUIDE.md)にまとめています。

卵の殻のボートでランダム島に着いたピヨを、みんながパンケーキで迎えます。同じパンケーキに「ランダムに」切り口を入れるとき、ケロ、ミミ、ゴローが選んだ三つの方法では、それぞれ違う確率が出てきます。[第1話の台本](story/story1/story1.txt)

## 映像と音声

完成版は6分03.50秒、49.10 MB（H.264 Main Level 3.1、AACステレオ）です。全51カットを1280 × 720、24 fpsで制作しました。PythonからPlaywrightでChromiumを操作し、海辺、草原、夕暮れの背景と6人の人物をCanvasに描きます。弦の図では動く点と切り口を同じ円の座標から計算します。ダーツが中心に刺さる瞬間は、台本の指示に合わせた白黒の静止画です。[舞台と人物](browser/stage.js)　[確率の図](browser/diagrams.js)　[背景原画](production/art/)

ピヨはひよこらしく甲高いKuon、ゴローは温かみのあるJames、ルリは高く明るいHopeです。この3人はPoe APIのElevenLabs v3音源を使います。ミミとケロには以前のPoe ElevenLabs v2.5 Turboの録音を使い、配役はRiverとBillです。ピーは中性的で落ち着いたSarahのEleven v4音源を使います。ルリの「新入り」は「しんいり」と続けて読みます。画面には台本の表記を出します。[読み辞書](voice/episode1_readings.json)　[ピヨとゴローの録音](voice/story1_poe_v3/manifest.json)　[ルリの録音](voice/story1_poe_v3_ruri/manifest.json)　[ピーの録音](voice/story1_v4/manifest.json)

返事の前の沈黙、小声の音量、3人で声を重ねる場面を台本に合わせて調整し、口の動き、字幕、音楽と効果音を録音の実測尺に合わせます。[音声編集](browser/audio.py)

## 再生成

リポジトリ直下でPython 3.11以降を使います。Windowsで検証したコマンドです。映像の日本語には教科書体、游明朝、メイリオなど、端末で利用できるフォントを使います。

```powershell
python -m venv animation/browser/.venv
$filmPython = 'animation/browser/.venv/Scripts/python.exe'
& $filmPython -m pip install -r animation/browser/requirements.txt
& $filmPython -m playwright install chromium
& $filmPython animation/browser/audio.py --voice-set poe-mixed
& $filmPython animation/browser/render.py
& $filmPython animation/browser/render.py --contact
& $filmPython animation/browser/verify.py
```

Chromeがインストール済みなら、`playwright install chromium` の代わりに 2つの描画コマンドに `--channel chrome` を追加できます。作業ファイルと完成候補は `output/.story1-build/` に保存します。`verify.py` は動画を最後までデコードし、各発話の音声、字幕の時刻、フレーム数を照合します。同じ場所に全51カットの確認画像を書き出します。

どの話も、完成候補のMP4を通常速度で冒頭から最後まで3回確認します。まず消音して動きと字幕を追い、次に画面から目を離して台詞と数式の読みを聴き、最後に映像と音声を一緒に再生します。第1話では、弦の確率を言う瞬間に、どこから点を選んだのかを画面で確かめます。修正した場合は前後のカットも再確認し、最終候補で3回の確認を終えてから `verify.py --publish` を実行します。[全話共通の確認手順](AGENTS.md#review-every-episode-before-publishing)　[完成版の検証記録](output/story1.validation.json)

採用済みの録音から再生成する場合はオフラインで作業できます。追加収録では、ピーにElevenLabs公式のElevenCreative MCPでSarahとEleven v4を指定します。他のキャラクターは配役に応じてPoe APIのElevenLabs v3またはElevenLabs v2.5 Turboを使います。[音声のセットアップ](voice/README.md)

## 第2話「クマのはちみつ必勝法」

[第2話を再生する](output/story2.mp4)　[日本語字幕](output/story2.srt)　[台本](story/story2/story2.txt)

58カットを第2話の原画と共通の人物素材で描き、6人の採用音声に合わせて編集します。字幕の表記と、収録で使った読みを台詞ごとに照合できます。[読みと演技](story/story2/readings.tsv)　[採用テイク](voice/story2/manifest.json)

再生成には上記と同じPython環境とChromeを使います。黒板の組版にはMathJax 3.2.2を使います。次のコマンドをリポジトリ直下で実行します。

```powershell
npm.cmd install --prefix animation/output/.story2-build/math --no-save --package-lock=false --ignore-scripts --no-audit --no-fund mathjax@3.2.2
$filmPython = 'animation/browser/.venv/Scripts/python.exe'
& $filmPython animation/story/story2/sound.py
& $filmPython animation/browser/render.py --story 2 --channel chrome
& $filmPython animation/browser/render.py --story 2 --channel chrome --contact
& $filmPython animation/browser/verify.py --story 2
```

作業フォルダーの `story2.mp4` にも全話共通の3回の確認を行います。たとえばカット51では、支払いの上限を100壺とした場合の平均賞金を $6+100/64=7.5625$ 壺と計算し直し、黒板・字幕・台詞が同じ条件で「約7.6壺」と伝えているか確かめます。3回の結果を記録し、最終候補が通ったら `verify.py --story 2 --publish` で公開します。[全話共通の確認手順](AGENTS.md#review-every-episode-before-publishing)
