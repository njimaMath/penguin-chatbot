# Animation production instructions

## Review every episode before publishing

Before recording or animating a mathematical explanation, work out each claim from its stated assumptions. Check the meaning of each symbol, the units, and any rounding. Trace the result from its first example to the recap. For each shot, compare the storyboard, Japanese reading, subtitle and diagram. If a character makes a deliberate mistake, check where the audience sees and hears the correction.

Listen to each new or edited take on its own against the approved reading, then between the surrounding lines. Check the speaker, pronunciation of names and mathematics, clipped syllables, pauses and delivery before adopting the take.

Run the episode verifier and play the same staged MP4 from the first frame through the ending three times at normal speed.

| Playback | What to check |
| --- | --- |
| Picture with sound muted | Follow the action through cuts and pose changes. Check character scale, unintended jumps or freezes, subtitle legibility, and the order in which points, labels and formulas appear. |
| Sound with eyes off the picture | Follow each speaker and the argument by ear. Check words and numbers against the reviewed reading. Listen for missing endings, unintended overlaps, and lines masked by music or effects. |
| Picture and sound together | Match each line to the speaker’s mouth and subtitle. When a quantity or construction is named, check that the corresponding label, motion or highlight is visible at that moment. Compare the final conclusion with the setup. |

Record the candidate filename and the outcome of each playback in the review notes. For a fault, give the shot, line ID or timecode, what was wrong and the result of the recheck. Fix the source, rebuild and replay the affected sequence with its neighboring cuts. Run verification and all three playbacks on the final candidate before publishing. If a pass could not be seen or heard, record it as pending. Contact sheets and verifier reports supplement playback.

## Story 1 browser production

- Render episode one with Python and Playwright Chromium. Use the storyboard in `story/story1/story1.txt`, the original Japanese title, and the six established character designs.
- Use `production/art/` and `characters/` as the visual sources. Draw frames at explicit timeline times so a slow browser cannot drop frames.
- 同じ奥行きに並ぶ人物は `characters/character.png` の共通縮尺で描きます。前後に離れる場合は足元の位置に合わせ、ポーズや話者が変わっても体の大きさを保ちます。
- Direct the dialogue for each scene and retain the approved Japanese readings, cast, pitch and speaking rate.
- Stage new media separately. Check the complete encoded picture and sound, subtitle timing, mathematical diagrams and the ending before replacing `output/story1.mp4`. Remove obsolete episode exports only after the replacement passes.

- ペンギンのキャラクター名は「ピー」です。台本、字幕、名前表示、音声で統一してください。
- 第1話は、ピヨは甲高いKuon、ゴローは温かみのあるJames、ルリは高く明るいHopeのPoe API `ElevenLabs-v3` 音源を使います。ミミとケロは以前のRiverとBillのPoe `ElevenLabs-v2.5-Turbo` 音源を使います。ピーは中性的で落ち着いたSarahのEleven v4音源を使います。収録した音程と話速を保ってください。
- ピーの新規収録と録り直しは、ElevenLabs公式のElevenCreative MCPで行います。Sarah（`EXAVITQu4vr4xnSDxMaL`）と `eleven_v4` を指定し、落ち着いた中性的な声、ややゆっくりした話し方、穏やかに下がる語尾を保ちます。再書き出しには採用済みのテイクを使います。[ピーの収録手順](voice/README.md#ピーの追加収録)
- 日本語音声を生成するときは、送信前に読み上げ用の文章を確認してください。漢字・カタカナ・数字・英字・数式記号を、その文脈で正しいひらがなの読みにしてから送ります。
- 画面の台詞・字幕用の原文と、APIへ渡す `speech_text` を分けて保持してください。字幕を一律にひらがなへ変更する必要はありません。
- 名前、数学用語、分数、角度、数字、記号の読みを確認してください。例：「ピー」→「ぴー」、「可測」→「かそく」、「測度」→「そくど」、「1/3」→「さんぶんのいち」、「120°」→「ひゃくにじゅうど」、「Ω」→「おめが」、「F」→「えふ」、「P」→「ぴー」。句読点や長音符は自然な読みのために保持できます。
- ひらがな化した本文を点検し、意味・台詞・読みが変わっていないことを確認してから収録します。声のプリセットと演技タグは、発話する本文と分けて管理します。
- 第1話では `voice/episode1_readings.json` に発話ごとの確認済みの読みを保持します。原文を変更した場合は、この読みも更新し、古い音声を誤って再利用しないでください。
- 音声を作り直したら実測時間に合わせて字幕、口の動き、カット尺、BGM・効果音を同期し直してください。完成動画でも字幕・動き・音声を確認してください。
- 完成した動画や配布用の音声は、できるだけ小さいファイルサイズで書き出してください。圧縮設定は字幕や図の読みやすさ、台詞の聞き取りやすさ、映像と音声の同期を保てる範囲で選び、書き出したファイルで確認してください。
