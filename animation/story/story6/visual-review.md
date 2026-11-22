# 第6話の図と数学の確認

## 締めのあいさつの音声

候補は `animation/output/.story6-muted-signoff/story6.mp4`。カット44ではピヨの「6話ぜんぶ見てくれて、ありがとう！」に続き、6分50.250秒から6分54.333秒まで「次回も、ほとんど確実に見てね！」を字幕だけで表示する。締めの声だけを元のミックスから引き、音楽には元の音量変化を使った。

直前の「ありがとう！」の音声は旧版と波形が一致した。締めの区間の音楽は独立に計算した伴奏と照合した。映像9,996フレームと字幕は、旧版とストリームのヘッダー、パケット、時刻まで一致した。消音後の完成版は416.5秒、発話54件、字幕84件。

同じ候補を通常速度で「消音映像」「音声のみ」「映像と音声」の三通りで最後まで自動再生した。各回132か所を採取し、再生エラーは0件、ブラウザーの表示落ちは各1フレーム。音声は波形と再生中の計測で確認し、人による全編の通し試聴は未実施。配布先 `animation/output/story6.mp4` と候補の SHA-256 は `3b59ea0304614904e243c1eb43074f964605aa2eced512e797128b80da439848` で一致した。

## 導入と黒板のシミュレーション

候補は `animation/output/.story6-percolation-06/story6.mp4`。カット8は本編の0分42.708秒から1分44.708秒まで。ミミが説明する一本の橋について、残れば歩けること、消えると海になって渡れないことを絵と台詞で対応させた。残る確率 $p$ と消える確率 $1-p$ の読みは「文字のぴー」「いちまいなすぴー」。ピーが橋ごとの独立性を説明する。

黒板の実験は1分19.208秒から25.5秒間。$p=0.5$ から $0.6$ に上げると、残る橋は220本から276本に増える。この氷原ではまだ右岸へ渡れず、次の $p=0.7$ で初めて金色の道がつながる。

全編は416.5秒、1920×1080、24 fps。検証器で9,996フレームを復号し、字幕84件と発話55件を照合した。確率を修正する直前の版と比べ、カット8以外の43カットの映像と、全編の音声・字幕のパケットおよび時刻は一致した。完成動画の七つの黒板で480本ずつ、計3,360か所に描かれた橋の有無を独立した計算と照合した。

同じ候補を消音映像・音声のみ・映像と音声の三通りで通常速度で最後まで自動再生した。各132か所を採取し、ブラウザーの表示落ちは順に4・0・0フレーム。配布ファイル `animation/output/story6.mp4` の SHA-256 は確認済み候補と同じ `43cd9bc257042a13cfcec484f9d7b0bc363dd26fffc3a735ec3db3a8d1274e19`。音声の通し確認は自動計測で行い、人による通し試聴は未実施。

## カット44のあいさつ

候補は `animation/output/.story6-story1-style/story6.mp4`。ピヨの「6話ぜんぶ見てくれて、ありがとう！」は元の収録の最初の文を使った。文の後の無音区間で切り、第1話のピヨ（Kuon）が収録した「次回も、ほとんど確実に見てね！」をつないだ。映像内字幕と日本語字幕トラックの表示は、前の文が5分55.792秒から5分58.792秒、締めの文が5分59.083秒から6分3.167秒。完成映像で両方の字幕と最後の「おしまい」を目視し、締めの発話を日本語の音声認識でも照合した。

1920×1080、24 fps、8,768フレーム、365.333秒。カット1〜43の映像8,528フレームは、直前の配布版と圧縮パケット・時刻が一致した。カット44より前の字幕72件が一致し、音声も配布AACの15,303パケットを時刻と内容で照合した。候補の SHA-256 は `ca218df901fffb64d6f9c90c2e9603e274267379d0132b647d095df214f00147`。

同じ候補を通常速度で、消音映像・音声のみ・映像と音声の3通りで全編再生した。各回ともシーク、メディアエラー、再生停止は0件。画面表示時のコマ落ちは消音で3フレーム、音声付きで0フレーム。ファイルは全8,768フレームを正常に復号し、44カットの採取画像と終幕を目視した。検証器で焼き込みの比較画像、日本語字幕74件、台詞52件を照合し、音声相関の最小値は0.99961。音声は自動照合で確認し、人による全編の通し試聴は未実施。配布ファイル `animation/output/story6.mp4` は再生した候補と同じ SHA-256 で、67,038,672バイト。

## 第1話の画風に合わせた映像改訂版

候補は `animation/output/.story6-story1-style/story6.mp4`。第1話の完成映像から海辺の会話、タイトル、歓迎会、夕暮れを抜き出して比較した。劇パート32カットでは第1話のキャラクター原画、ポーズ間の縮尺、呼吸・口の動き、ルリの羽ばたき、字幕の紙色・文字組みを使用した。浜辺、草原、夕景は第1話と同じ背景原画を使った。救出用には元のゴローの顔を活かし、水平に寝た胴体と両岸にかける前脚・後ろ脚を描き分けた。

初回の候補では沖の岩が横に歪み、水面に縞が見えた。カット1・2・3・6・11・12・20・21は元の海岸原画を等比で使い、下半分を同じ原画の水面からつないで再描画した。救出のジャンプでは二重に透けるポーズを除き、ケロがかがむ位置とゴローの着地点を調整した。

最終候補の SHA-256 は `e4883f0f8de5183aacf7a668ad13adb7ea481aee202cb6ba211d4196a0fa569b`。1920×1080、24 fps、8,768フレーム、365.333秒、67,030,953バイト。全フレームの復号に成功し、全44カットで元の描画と比較した。採用済みの音声15,735パケット、字幕125パケット、黒板・地図12カットの映像3,422フレームは、内容と表示時刻が改訂前のMP4と一致した。焼き込み字幕74件は本文・話者・画面内の位置を照合した。6人の発話中の13フレームでは、完成映像の口元が録音に対応する口形に一致した。

同じ候補を通常速度で冒頭から終了まで、ブラウザーで消音映像・音声のみ・映像と音声の3通りで再生した。シーク、メディアエラー、再生停止はいずれも0件。映像を表示した2回の再生では表示落ちも0フレーム。消音再生から全44カットの序盤・中盤・終盤の132枚を目視し、氷の破断、子うさぎの横断、岸への引き上げ、最後の「おしまい」を確認した。音声は全編をデータ照合した。人による通し試聴は未実施。納品先 `animation/output/story6.mp4` の SHA-256 は最終候補と一致した。

## 格子と末尾事象（カット8・10）

カット8では、となり合う二つの氷を取り上げる。同じ橋が残って渡れる場合と、とけて海が見える場合を並べ、それぞれの確率を $p$ と $1-p$ で示す。たとえば $p=0.7$ なら、その一本が残る確率は7割、消える確率は3割。次に、どの橋にもこの確率を使い、一本ずつ独立に状態を決めた氷原の例を示す。残った橋を白く描き、その上を金色でたどる。

カット8の後半では縦横16点、橋が全部で480本の正方格子を使う。各辺に一様乱数 $U$ を一度ずつ割り当て、$U<p$ の橋を残す。乱数生成器は32ビットの xorshift、初期値は24795。$p$ を $0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8$ の順に切り替えると、残る本数は順に91、127、176、220、276、324、377本になる。この例で左岸から右岸への道があるのは最後の二つの配置。各配置で左岸の全点から幅優先探索し、見つかった道を金色で示す。

カット10では、灰色の窓の中の有限本の橋を変え、窓の外に伸びる金色の道を保持する。無限連結成分から有限本を消すと高々有限個の成分に分かれ、その少なくとも1個は無限である。逆に有限な成分を有限本でつないでできる成分は有限である。独立な辺の列の末尾事象なので、存在確率は0か1。

## 表と裏の経路（カット13〜15・31）

水の道はどこを通り、なぜ氷の横断と同時に成立しないのか。水の点は氷の各小正方形の中心とその上下の外側に置き、閉じた氷の辺だけを直交する青い線で横切る。氷の左右横断と水の上下横断は、平面分離により排反かつ網羅的。カット14と31の盤では赤印の橋を除くと、氷の左右横断が消え、その橋を直交する上下の水の横断が完成する。

横 $n+1$ 点、縦 $n$ 点の氷の盤と、横 $n$ 点、縦 $n+1$ 点の水の盤を使う。氷の左右端の縦辺と水の上下端の横辺は横断の有無に影響しないため、等分布を示すときは両方とも描かない。90度回転で盤が一致し、$p=1/2$ のとき氷と水の横断が同じ確率になる。両者は排反かつ網羅的なので各確率は厳密に $1/2$。白は残った橋、金は氷の横断、青は水、赤は開閉で横断を変える橋に統一する。

## 盤の大きさとしきい値（カット16・17・43）

盤の大きさを変えると、何が鋭く切りかわるのか。同じ横軸 $p$ と縦軸「氷が左右をつなぐ確率」で、3種類の盤の点とそれを結んだ線を比較する。折れ線は表示した点を読むための補助で、縦軸は有限盤での確率である。無限格子での境目はハリス＝ケステンの定理による。$p>1/2$ のとき無限連結成分がほとんど確実に存在し、$p\leq1/2$ ではほとんど確実に存在しない。

小さい盤は列ごとの連結状態を追跡し、全 $2^{25}$ 配置を開いた辺の本数別に集計した。$p=0.30,0.40,0.45$ の横断確率は順に約 $7.74\%,24.27\%,36.42\%$。中・大の盤は同じ境界条件で数値実験を行った。左岸から幅優先探索し、右岸到達を数える。辺の乱数は32ビット xorshift（左13、右17、左5）で、各確率の初期状態は $605221+7n+k$（$k=0,1,2$）。中盤は各80,000試行で $0.01\%,2.71\%,16.13\%$、大盤は各20,000試行で $0.00\%,0.00\%,1.64\%$。図の数値は丸め、$p=1/2$ は厳密に50%、残りの3点には双対性 $P_{1-p}=1-P_p$ を用いた。

## 救出の例（カット19〜31）

橋が次々に消えるとき、出発点から浜に続く道がどう変わるのか。同じ格子と同じ橋の値を使い、$p$ を下げながら白い橋を消す。金色の線はその時点の道を、青い線は切れた橋の間を進む水の道を示す。この氷原の展開は、救出場面のために選んだ例である。無限格子の境目は、有限の盤や個々の氷原の消失時点を定めない。ピボタルとは、その辺の開閉だけで注目する横断の成否が変わること。カット31でゴローが橋になった位置と赤印を対応させる。

氷原は横24点、縦16点の盤を使用した。上記と同じ乱数生成器の初期状態を53392とすると、カット19で読み上げる「右、右、上、左」で始まる氷の経路が得られる。$p=0.52$ でもその経路は存在する。右岸の直前の辺（$x=22$ から $23$、$y=6$、0始まり）を閉じると左右横断が消える。その辺に割り当てた値は約 $0.49661$。$p=0.49$ で水の上下横断を幅優先探索で照合した。

## 収録と映像の確認

台本44カットと発話51件の原文・話者・ひらがな読みを照合した。カット14と31の開閉、カット19と22の案内経路、カット23の水の経路を格子の辺から計算した。救出の盤では $p$ を0から1まで0.005ずつ動かし、氷の左右横断と水の上下横断のうち常に一方だけが成立することを確認した。

ElevenLabs版の候補は `animation/output/.story6-eleven-final/story6.mp4`。各場面を新しい収録の実測尺に合わせて演出し、字幕と数式を1920×1080の画面に直接描画する。回想に登場する6枚は、第1話の歓迎会とダーツ、第2話のコイン、第3話の霧の池、第4話の里、第5話の氷原から採った。7つ目は第6話の救出場面を再演する。

発話51件に個別の音源60本を使用した。ピーは ElevenCreative の Sarah と Eleven v4、ピヨ・ゴロー・ルリは Poe 経由の ElevenLabs v3、ミミ・ケロは ElevenLabs Turbo v2.5 で収録した。子うさぎは3声、カット40の合唱は6声を重ねた。読み、話者と収録元は `animation/voice/story6_eleven/` にある2つの収録記録から照合できる。カット16の「氷原」は「ひょうげん」と読む。

カット24〜30では、氷と岸の縁を共通の座標に置いた。ゴローが水平に橋になる姿勢、ケロとゴローが手をつなぐ姿勢、毛布と湯飲みを別の作画にした。子うさぎ5匹とピヨが1匹ずつ跳ぶ軌道と着地はフレームごとに描画する。劇伴は場面ごとに編曲し、氷の割れる音、着水音、回想の主題再現、カット39の間を組み込んだ。

## 映像改訂前のElevenLabs版の照合

納品先は `animation/output/story6.mp4`。候補ファイルと納品ファイルの SHA-256 は `cf786cb542c8dadd74cdce795c273f768067123581554d17031e878bc9f63f80` で一致した。H.264、1920×1080、24 fps、8,768フレーム、365.333秒。ファイルサイズは67,289,109バイト。

MP4を全フレーム復号し、各カットのフレーム数をタイムラインと照合した。映像は全44カットで描画元と比較した。74件の日本語字幕は開始・終了時刻、話者、文字列を照合した。台詞51件のうち、元のミックスと圧縮音声の相関係数の最小値は0.99961だった。AAC音声の実測は −17.6 LUFS、−3.5 dBTP。

数字の聞き取りを点検し、カット18・22・32のミミを同じ River で再収録した。カット23はケロの語尾、カット26はゴローの呼びかけを再収録した。カット3では氷の破断後にピヨの声が入り、カット29では着水音の後にケロが呼ぶように同期を調整した。

同一の候補を通常速度で冒頭から365.333秒の末尾まで3回再生した。消音映像、音声のみ、映像と音声の各再生とも、途中のシーク、メディアエラー、再生停止は0件。ブラウザーが表示時に落としたフレームは消音再生で22、同時再生で8。ファイルの全8,768フレームは別途、エラーなく復号できた。

消音再生から全44カットにつき3枚ずつ、計132枚を採取して目視した。カット3の破断と直後の反応、24〜30の橋、着水、救出、終幕までの画面を点検した。6人の登場人物の発話中の13フレームでは、閉口状態より録音に連動した口形の方が完成映像と一致した。全編の聞き取りには端末内の日本語音声認識と波形照合を使った。人による全編の通し試聴は未実施。

## 映像改訂前の背景素材

背景の生成には組み込みの ImageGen を使った。使用した画像と生成指示は次のとおり。

- [春の海峡](art/spring-sound.jpg)　Use case: illustration-story. Make a full-bleed wide 16:9 hand-painted background plate for a theatrical Japanese children's animation, 2048x1152 landscape. A clear spring morning at the edge of a northern Japanese island, looking out across a melting blue glacial sound. Wide horizontal composition, horizon exactly 31 percent down the frame. A distant asymmetrical row of jagged snow-blue peaks, a pale coral-gold sunrise glowing from the upper right, lavender shadows and turquoise glints. Feathered luminous wisps of high clouds. A few tiny distant ice floes just under the horizon, roughly rectangular, white on top with cyan sides. The entire near and middle foreground is uninterrupted dark teal seawater with broad painterly strokes, sparse slender horizontal highlights, quiet tonal values that let animated animals and foreground floes read separately. Organic dry-brush gouache and watercolor painted animation background, considered atmospheric perspective with fine environment detail at horizon. Slightly dreamlike but geographically credible. No foreground land, no large foreground ice floes, no animals, no birds, no people or manmade objects, no text, no logos or borders. A single finished illustration, not an art sheet.
- [氷原の俯瞰](art/ice-field.jpg)　Use case: illustration-story. Single wide 16:9 full-bleed handpainted cinematic animation establishing shot for a Japanese storybook film. A bird's-eye oblique air view looking over the northern edge of a small island in early spring. Turquoise deep seawater and hundreds of fragmented, roughly square rhombus-shaped white ice floes with translucent turquoise vertical sides. They form a loose rectilinear quilt of floating islands with narrow white ice necks intermittently linking adjacent floes. Occasional broken necks reveal open-water passages. A narrow warm sand and grassy island shore sweeps around the far top right corner; intricate ice and water details in lower left foreground and middle distance, long peach backlight dancing along the natural ice and sea, cast shadows in soft blue. Upper left distance melts into airy atmospheric mist, greatly receding scale. Low-contrast clear luminous powder blue, ultramarine, creamy gold. Use finely observed watercolor and opaque gouache with controlled brushwork and the quiet warmth of a hand-painted theatrical Japanese animated film. It is morning with an inviting but fragile-feeling world. High angle, not a map or god-view straight down, fluid organic edges, keep the grid visually recognizable in central area. No captions, lettering, border, figures, animals, roads, houses, boats, or collage. No graphic overlay.
- [星空の丘](art/star-hill.jpg)　Use case: illustration-story. One finished hand painted widescreen Japanese animated movie background for the last tender scene of a children's adventure. A grassy island headland at night in spring. Low camera over a tranquil level grassy hilltop. The standing surface for little animated characters is a gentle dark desaturated blue-green grass shelf across the whole lower quarter, line of horizon at 66 percent of image height. Beyond it a moonlit distant inlet with a few pale reflections and very distant points of warm light, silhouettes of weathered hills. Indigo skies take the upper two thirds. A broad barely visible diagonal arc of the milky way, naturally varying star brightness, faint turquoise and lilac atmosphere over the horizon. Branches from a wind-sculpted tree frame the extreme upper left only, with an area of open quiet sky and good contrast through the middle for the characters' heads. Graceful sparse wildflower or grass silhouettes at bottom corners, warm tiny fireflies here and there. Painterly watercolor gouache and fine brushwork, handmade animation cel background, restful, wonder and affection, night is luminous rather than pitch black. No animals, humans, text, moon disc, UI, graphic overlay, or borders. 16:9 horizontal cinematic composition, full bleed.
