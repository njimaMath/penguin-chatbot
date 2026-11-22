# Poeで「おかえりなさい」の音声を生成する

`poe_tts.py` はPoeの `ElevenLabs-v2.5-Turbo` を使い、文章「おかえりなさい」をMP3として保存します。日本語の推奨音声 `Alice` を使い、ボットの説明に記載された `--voice Alice` を送信文の末尾に付けます。

## 確認した公式仕様

2026年11月17日に以下の公式資料を確認しました。

- [PoeのElevenLabs-v2.5-Turbo](https://poe.com/ElevenLabs-v2.5-Turbo): ボット名、`--voice` による音声指定、日本語の推奨音声Alice、入力上限40,000文字。
- [PoeのAPI仕様](https://poe.com/ElevenLabs-v2.5-Turbo/api)と[PoeのPythonライブラリ](https://creator.poe.com/api-reference/client-sdks): Poe APIキーで公式ライブラリ `fastapi-poe` から呼び出せます。ElevenLabs専用のAPIキーは使いません。
- [Poeのファイル受信仕様](https://creator.poe.com/docs/server-bots/server-bots-functional-guides#receiving-files-from-a-bot-response): 返された `PartialResponse.attachment` の `url` がファイルのダウンロードURLです。
- [公式ライブラリの実装](https://github.com/poe-platform/fastapi_poe/blob/main/src/fastapi_poe/client.py): `stream_request` の `num_tries=1` で自動再試行を止め、`on_error` を差し替えて例外の生出力を防げます。
- [ElevenLabsのモデル仕様](https://elevenlabs.io/docs/overview/models): Turbo v2.5は日本語に対応しています。実際の呼び出し先にはPoeのボット名を指定します。

公式SDKの `stream_request` で `https://api.poe.com/bot/ElevenLabs-v2.5-Turbo` を呼び出します。音声添付の明示的な仕様を使うため、このスクリプトはPoeネイティブSDKを使用しています。

## 必要なもの

- Python 3.10以降
- `requirements.txt` に記載した `fastapi-poe` と `httpx`
- Poe APIキーと利用可能なPoeポイント（[キーの管理](https://poe.com/api/keys)）

以下はPowerShellでの実行例です。最初にリポジトリ直下から `animation/voice/` へ移動します。

```powershell
Set-Location animation/voice
python -m venv .venv-poe
.\.venv-poe\Scripts\python.exe -m pip install -r requirements.txt
```

APIキーは画面とコマンド履歴に残さずに入力します。`POE_API_KEY` が既に設定されていれば、この操作は不要です。

```powershell
$poeCredential = [System.Net.NetworkCredential]::new('', (Read-Host 'Poe API key' -AsSecureString))
$env:POE_API_KEY = $poeCredential.Password
Remove-Variable poeCredential
```

## 実行

通信しない設定確認:

```powershell
.\.venv-poe\Scripts\python.exe poe_tts.py --dry-run
```

音声生成:

```powershell
.\.venv-poe\Scripts\python.exe poe_tts.py
```

モデル、文章、音声、保存先、ポイント消費の案内を表示して停止します。`yes` と入力した場合だけ生成を1回実行し、音声URLからダウンロードして `output/okaerinasai.mp3` に保存します。それ以外の入力や入力終了では生成しません。正確な消費ポイントは実行前に[Poeのボット料金表示](https://poe.com/ElevenLabs-v2.5-Turbo)で確認してください。

別の文章や保存先を使う場合:

```powershell
.\.venv-poe\Scripts\python.exe poe_tts.py --text 'おやすみなさい' --output output/oyasumi.mp3
```

既定の保存先はスクリプトと同じフォルダ内の `output/okaerinasai.mp3` です。`--output` に相対パスを指定した場合は、現在の作業ディレクトリを基準にします。既存ファイルは上書きしません。再実行時は別の `--output` を指定してください。先頭バイトでMP3の基本的な形式確認を行い、途中のダウンロードファイルは削除します。別の音声形式が返った場合はエラーにします。

APIキー、応答本文、ダウンロードURL、例外の詳細はログに出しません。音声ダウンロード用のHTTPクライアントにはPoeの認証ヘッダーを渡しません。

送信後のタイムアウトやダウンロード失敗でも、生成分のポイントが消費される場合があります。再実行前にPoeの利用履歴を確認してください。自動再試行や確認を省略するオプションはありません。

使用後に、このPowerShellセッションからキーを削除できます。

```powershell
Remove-Item Env:POE_API_KEY
```

## 課金なしの検証

```powershell
.\.venv-poe\Scripts\python.exe -m unittest -v test_poe_tts
```

テストはHTTP通信をモックし、確認前の通信防止、生成回数、音声保存、エラー時のキー非表示を検証します。実際の音声生成には実行時の確認が必要です。

## 台本に沿った6体の声の比較

`character_samples.json` は `../story/story_setting.txt` の声・話し方と `../story/story2--6.txt` のセリフをもとにした試聴プランです。ピーに3候補、ほか5体に各2候補、計13本を用意します。同じキャラでは同じ文章を読み上げます。

```powershell
.\.venv-poe\Scripts\python.exe character_samples.py --prepare
```

通信せず、`output/` 内に `penguin`、`chick`、`rabbit`、`frog`、`blue_bird`、`bear` の各フォルダと試聴テキストを用意します。各フォルダの `README.md` に候補名と音声リンクがあります。

```powershell
.\.venv-poe\Scripts\python.exe character_samples.py
```

未生成の候補と回数を表示し、`yes` の確認後に順番に生成します。既存のMP3は上書きせず、失敗した場合はそこで停止します。自動再試行はしません。キーを設定する手順は単体スクリプトと同じです。

候補名は[Poeのボット説明](https://poe.com/ElevenLabs-v2.5-Turbo)に掲載された音声から選んでいます。Alice以外も比較するため、実際の日本語の発音やキャラに合う高さは試聴して選びます。声の方向性は選定用のメモで、読み上げ文に演技指示を追加していません。

### ピヨのきゃぴきゃぴしたサンプル

`output/chick/01_Piyo_bubbly.mp3` は、ひらがな入力でPoeのJessicaを使い、弾む台詞を加えて生成した試聴音声です。`output/chick/01_River.mp3` も同じ音声へ差し替えています。この試聴音声の音程・話速を加工しない設定を `piyo_sample_profile.json` に保持しています。原音・以前のサンプル・調整履歴は `output/chick/versions/`、試聴音声の詳細は `output/chick/01_River.profile.json` に保存しています。

再生成はリポジトリ直下で行います。

```powershell
$ffmpegPath = python -c "import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())"
animation/voice/.venv-poe/Scripts/python.exe animation/voice/piyo_sample.py --generate --ffmpeg $ffmpegPath
```

保存済みの `poe_source.mp3` を `--source` に指定すると、Poeへ再送せず設定を変えて保存し直せます。本文は漢字の表示原稿と、ひらがなの読みを分けて保持しています。

## 各話の台詞の試聴

どの話でも、新規収録や編集をした台詞は、まず1本ずつ確認済みの読みと照合して聴きます。分数の分母・分子、単位、「約」などの言葉、台詞の頭と語尾まで確認します。次に前後の台詞と続けて聴き、声色、間、話者の切り替わりを確かめてから採用します。ミックス後は、完成候補のMP4でも画面から目を離して全編を聴き、映像と合わせた再生で口の動き・字幕・図との同期を確認します。[全話共通の確認手順](../AGENTS.md#review-every-episode-before-publishing)

## 第1話の収録とミックス

第1話では、ピヨ、ゴロー、ルリの33台詞にPoe APIのElevenLabs v3、ミミとケロの18台詞に以前のPoe APIのElevenLabs v2.5 Turbo、ピーの15台詞にEleven v4の録音を使います。台本の漢字表記は字幕に用い、録音は確認済みのひらがなの読みをもとにします。演技タグと句読点で間や語尾を指定し、切り出した音声を台詞ごとに照合します。[読み辞書](episode1_readings.json)　[ピヨとゴローの録音](story1_poe_v3/manifest.json)　[ルリの録音](story1_poe_v3_ruri/manifest.json)　[ピーの録音](story1_v4/manifest.json)

| 登場人物 | 声 | 演技 |
| --- | --- | --- |
| ピヨ | Kuon・Poe v3 | ひよこのように甲高く、好奇心をこめて |
| ピー | Sarah・Eleven v4 | 中性的で穏やか。ゆっくりしたテンポ |
| ミミ | River・Poe Turbo v2.5 | 丁寧で親しみやすく |
| ケロ | Bill・Poe Turbo v2.5 | さっぱりした話し方と「ケロ」の語尾 |
| ルリ | Hope・Poe v3 | 高く明るい声。「新入り」は「しんいり」と続ける |
| ゴロー | James・Poe v3 | 温かみのある中年男性。勢いと控えめな語尾を使い分ける |

各録音の先頭・末尾にある余白を波形から測定し、ささやき、会話、驚きに合わせて音量を設定します。質問の後や返事の前に間を取り、同時発声する3人は少しずつ発声時刻と定位をずらします。全員の声は録音したピッチと速さのままです。台詞に合わせて字幕、口の動き、音楽、効果音を同じタイムラインで配置します。

ピヨとゴローの採用テイクは `story1_poe_v3/`、ルリは `story1_poe_v3_ruri/`、ピーは `story1_v4/` にあります。ミミとケロの録音は `story1_approved/` と `story1_pickups/` にある採用済みのテイクを使います。次のコマンドで音源、字幕、タイムラインを `animation/output/.story1-build/` に書き出します。

```powershell
python animation/browser/audio.py --voice-set poe-mixed
```

ピヨ、ゴロー、ルリを録り直す場合は、表の声をPoe APIの `ElevenLabs-v3` で指定します。ミミとケロは採用済みのPoe `ElevenLabs-v2.5-Turbo` テイクを使い、新規収録が必要な台詞には同じモデルでRiverとBillを指定します。正しい台詞を確認して採用した音声と記録を更新し、[制作ガイド](../PRODUCTION_GUIDE.md#record-and-adopt-one-pickup)の手順で音源と映像を再生成します。以前の構成を再現するには `--voice-set poe-v3`、`--voice-set v4`、または `--voice-set legacy` を指定します。

### ピーの追加収録

1. MCPクライアントからElevenLabs公式のElevenCreative MCP（`https://api.elevenlabs.io/v1/mcp-creative`）に接続し、ElevenLabsのワークスペースにOAuthでログインします。[公式の接続手順](https://elevenlabs.io/docs/eleven-creative/mcp#connect)
2. `creative_list_voices` でSarah（`EXAVITQu4vr4xnSDxMaL`）を確認し、`creative_get_model_schema` でEleven v4（`eleven_v4`）の入力項目を確認します。このSarahは2026年3月より前に作成されたアカウントで利用できる旧デフォルト音声で、ElevenLabsは2026年12月31日に提供終了と案内しています。Sarahを使えない場合は、採用済みのテイクを再利用し、新しい台詞の収録に必要な声の変更は相談します。[Sarahの提供状況](https://elevenlabs.io/docs/help-center/product/voices/my-voices/what-are-default-voices) · [Eleven v4のモデル情報](https://elevenlabs.io/docs/overview/models/)
3. `episode1_readings.json` から対象の `speech_text` を取り出し、`creative_generate_speech` でSarahとEleven v4を指定して日本語で収録します。落ち着いた中性的な声で、ピヨよりゆったりと話し、語尾を穏やかに下げます。`06_01_penguin.wav` の「いいしつもんだ。こたえるのに、ろくわかかる。」を間と声色の目安にします。[MCPの音声生成ツール](https://elevenlabs.io/docs/eleven-creative/mcp#tools) · [試聴用の採用テイク](story1_v4/06_01_penguin.wav)
4. 生成したテイクを試聴して、発音、間、語尾、前後の台詞とのつながりを確認します。採用した音声をダウンロードし、音程と話速を保ったWAVを `story1_v4/<line_id>.wav` に保存します。`story1_v4/manifest.json` に `voice`、`voice_id`、`reading`、実際に送った `prompt`、WAVの `sha256` を記録します。再書き出しでは採用済みの15台詞をオフラインで使用できます。
