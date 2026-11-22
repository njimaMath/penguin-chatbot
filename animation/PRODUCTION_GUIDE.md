# How to make 第1話「ランダムってなんですか？」

This is the production guide for the Japanese episode in which Piyo arrives on Random Island and asks how to cut a pancake at random. Python builds the soundtrack and timeline. Playwright drives a Chromium browser that draws the pictures on a Canvas. FFmpeg combines the pictures and sound into `animation/output/story1.mp4`. All 66 selected voice recordings are in the repository, so you can rebuild the film offline once the tools are installed. [Finished film](output/story1.mp4) · [Storyboard](story/story1/story1.txt)

[Rebuild the film](#rebuild-the-film-from-the-saved-performances) · [Direct the cast](#direct-the-six-characters) · [Record a new take](#record-and-adopt-one-pickup) · [Animate a shot](#animate-the-cast-and-the-mathematics) · [Verify and publish](#verify-and-publish)

## Rebuild the film from the saved performances

Run the following blocks in PowerShell from the repository root, the folder that contains `animation/`. The commands use Python 3.11 or later and an installed Google Chrome. For the closest visual match, use Windows with the same Japanese fonts. The stage uses UD Digi Kyokasho N-R for display text, Yu Mincho for serif lettering and Meiryo for subtitles, with fallbacks defined in the renderer. [Dependencies](browser/requirements.txt) · [Stage and fonts](browser/stage.js)

```powershell
# First-time setup
python -m venv animation/browser/.venv
$filmPython = '.\animation\browser\.venv\Scripts\python.exe'
& $filmPython -m pip install -r animation/browser/requirements.txt
```

```powershell
# Set the variable again when opening a new PowerShell window
$filmPython = '.\animation\browser\.venv\Scripts\python.exe'
& $filmPython animation/browser/audio.py --voice-set poe-mixed
& $filmPython animation/browser/render.py --channel chrome --jobs 4
& $filmPython animation/browser/render.py --channel chrome --contact
& $filmPython animation/browser/verify.py
```

On a machine without Chrome, run `& $filmPython -m playwright install chromium` and omit `--channel chrome` from both render commands. The Python requirements include NumPy for mixing, Pillow for image checks and imageio-ffmpeg for the FFmpeg executable. If four simultaneous renders use too much memory, use `--jobs 2`.

The candidate movie, soundtrack, subtitles and checks are now in `animation/output/.story1-build/`. Open the MP4 in that folder for all three review playbacks. Once the candidate passes, publish and open the release with the following commands. The preview server stays in the foreground until you press Ctrl+C. [Review every episode before publishing](AGENTS.md#review-every-episode-before-publishing) · [Local playback](http://127.0.0.1:8765/story1.mp4)

```powershell
& $filmPython animation/browser/verify.py --publish
& $filmPython animation/browser/preview.py
```

| If you are changing… | Start here |
| --- | --- |
| Only the picture, such as a character's size | Copy the published `episode.json`, `soundtrack.wav` and `story1.srt` into the build folder. Run both render commands, verify, review and publish. This preserves the exact dialogue timing. |
| A performance, pause, caption or music cue | Make the edit in the source, run `audio.py`, then run both render commands. A longer reply can move the start of every later cut. |
| A line's wording | Update the storyboard, reviewed Japanese reading and voice manifest together. Record and adopt the changed performance before building the sound. See “When the words change” below. |

## Direct the six characters

Keep the Japanese dialogue in the episode script. The series notes suggest characteristic endings for future writing. In this episode, Pii actually says 「……それ、可測？」, and Piyo's last line is 「次回も、ほとんど確実に見てね！」. Deliver those lines as written. The height column below measures the opaque silhouette of the neutral front pose on the common character sheet, including ears or antenna. [Series notes](story/story_setting.txt) · [Episode dialogue](story/story1/story1.txt) · [Model sheet](characters/character.png)

| Character and asset ID | Voice | Standing height | How to direct the performance |
| --- | --- | ---: | --- |
| ピヨ Piyo · `chick` | Kuon · Poe v3 | 98 px | Use a high, chirpy register. Piyo is curious and quick to echo an unfamiliar word. Tilt the head for 「ランダムって、なに？」. Let the confidence drain away when Piyo blames the pancake argument on the question. The dart hand trembles before the throw. At sunset, 「ほとんど、確実に……」 is a quiet discovery. |
| ピー Pii · `penguin` | Sarah · Eleven v4 | 181 px | Calm, androgynous and dryly funny. Use an unhurried pace and gentle falling cadence. Leave room for the joke about needing six episodes. Slide in on the belly, stop and rise. Deliver 「……それ、可測？」 as an aside. In shot 48 a single wing opens slightly and folds back. The restraint gives the following 「ピー？」 its meaning. |
| ミミ Mimi · `rabbit` | River · Poe Turbo v2.5 | 143 px | Polite and precise. Measure the pancake with a ruler and explain the radius carefully. The apology is softer. Wrapping Ruri's slice in a leaf shows the same attention to detail as the measuring scene. |
| ケロ Kero · `frog` | Bill · Poe Turbo v2.5 | 118 px | Relaxed, fond of edges and economical with words. Let the printed 「ケロ」 endings land clearly. Choosing points on the rim fits the character. Give 「まだ投げてないケロ」 a dry beat after Goro's victory claim. |
| ルリ Ruri · `blue_bird` | Hope · Poe v3 | 101 px | Give her bright, high greetings from above. Read 新入り as one word, しんいり. Swoop toward Piyo, settle on the sand, then circle above the picnic. In shot 47 the voice carries from the sky as the bird recedes. |
| ゴロー Goro · `bear` | James · Poe v3 | 106 px | Use a warm, slightly weathered middle-aged voice with wide gestures and a broad teddy-bear silhouette. Throw the arms open on 「期待値は無限大だ！」. Make the later concession 「……文句なしだ」 small and sincere. Save the exuberance for the honey preview. |

## Make Japanese dialogue sound natural

The release uses Poe's ElevenLabs v3 for the 33 lines spoken by Piyo, Goro and Ruri, the original Poe ElevenLabs Turbo v2.5 recordings for Mimi and Kero's 18 lines, and Eleven v4 for Pii's 15 lines. To find a recording, look up its ID in the published `episode.json` and follow `shots[].lines[].source` relative to `animation/`. For example, `05_01_chick` is shot 5, its first utterance, spoken by Piyo. The mixer validates source checksums and matches the approved preset and reading for the manifest-based v3 and v4 takes. [Piyo and Goro's recordings](voice/story1_poe_v3/manifest.json) · [Ruri's recordings](voice/story1_poe_v3_ruri/manifest.json) · [Pii's recordings](voice/story1_v4/manifest.json) · [Published timeline](output/episode.json)

For Piyo's line `05_01_chick`, the same question has three forms. [Reading dictionary](voice/episode1_readings.json) · [Recording manifest](voice/story1_poe_v3/manifest.json)

| Where the line is used | Exact text | Why it is written that way |
| --- | --- | --- |
| On-screen subtitle | `ねえ、「ランダム」って、なに？` | The audience sees the unfamiliar word in quotation marks. |
| Reviewed reading | `ねえ、らんだむって、なに？` | The kana fix the pronunciation. The recorder checks the delivery text against this reading. |
| Delivery input | `[curious, lightly chirpy] ねえ、ランダムって、なに？` | The actor gets a light, chirpy direction and the places to pause. |

Put brief delivery directions inside audio tags and select the preset independently. Start from the reviewed hiragana. Keep any alternate spellings consistent with the approved pronunciation.

| What appears on screen | What the voice should say |
| --- | --- |
| ピー / 可測 / 測度 | ぴー / かそく / そくど |
| 120° / 1/3 / 1/2 / 1/4 | ひゃくにじゅうど / さんぶんのいち / にぶんのいち / よんぶんのいち |
| Ω / 𝓕 / P | おめが / えふ / ぴー |

Listen for the pause before a consonant in words such as 「いってん」 and for the short cutoff in an excited 「わあっ」. The project has line-specific decisions about how to elicit them from the synthesizer. Keep Piyo's high register and each character's recorded speaking speed. Adjust punctuation, response time and level for the scene. [Pronunciation review](voice/episode1_sokuon_review.json) · [Poe v3 recordings](voice/story1_poe_v3/manifest.json)

### Record and adopt one pickup

1. Find the line ID and copy its approved hiragana. Use Poe `ElevenLabs-v3` with the cast preset for Piyo, Goro or Ruri, and Poe `ElevenLabs-v2.5-Turbo` for a new Mimi or Kero line. For Pii, use the ElevenCreative MCP from ElevenLabs and select Sarah (`EXAVITQu4vr4xnSDxMaL`) and `eleven_v4`. Use a short audio tag where the model supports it. [Pii recording instructions](voice/README.md#ピーの追加収録)
2. Listen in isolation and next to the preceding line. Check names, word endings, and mathematical readings. For a very short reply, record surrounding Japanese with the same voice, then cut the reply at pauses so consonants and breaths survive.
3. Save the accepted recording at its generated speed and pitch. Piyo and Goro's files go in `voice/story1_poe_v3/`, Ruri's go in `voice/story1_poe_v3_ruri/`, and Pii's WAVs go in `voice/story1_v4/`. Update the corresponding manifest with the adopted take's SHA-256. Keep `reading` equal to the approved hiragana. For Pii, also retain the exact voice ID and submitted prompt. Mimi and Kero use the legacy sources under `voice/story1_approved/` and `voice/story1_pickups/`. If their lines need editing, follow the source path and checksum in `episode.json` and update the relevant legacy voice record and checksum together.
4. Run `audio.py --voice-set poe-mixed`, the picture and contact-sheet renders, and the verifier. To reproduce earlier voice mixes, use `--voice-set poe-v3`, `--voice-set v4`, or `--voice-set legacy`.

### When the words change

Update the shot in `story/story1/story1.txt`, the matching `display_text` and `speech_text` in `voice/episode1_readings.json`, and the corresponding entry in `production/voice_manifest.json`. Keep the speaker, ID and line order aligned. Review the changed words and readings, then check that the manifest's `source` points to the storyboard you reviewed and refresh `source_sha256` and `readings_sha256` from the saved files. These hashes cover the exact file bytes, including line endings. `Get-FileHash -Algorithm SHA256` computes the values in PowerShell. Store lowercase hex to match the Python comparison. [Story](story/story1/story1.txt) · [Voice manifest](production/voice_manifest.json)

Record the new reading and update its audio and entry in the corresponding model's manifest. If a rewrite makes a line substantially longer, listen to the complete take, measure its duration and update the production manifest entry's `duration_seconds`. The mixer uses the duration to flag unexpectedly long recordings. For structural changes, the current renderer expects shots 1 through 51 and the verifier expects 66 spoken entries across the six roles. [Mixer](browser/audio.py) · [Verifier](browser/verify.py)

## Edit timing, music and subtitles

Build the sound first. `audio.py` measures the selected recordings and rounds each cut up to a whole video frame. The storyboard duration is a minimum. A long mathematical explanation can extend a cut. The resulting `episode.json` supplies the picture, mouth movement and captions with one timeline. [Dialogue edit](browser/audio.py)

- Adjust `ENTRANCE` for the delay between a cut and the first voice, and `REPLY` for the space between speakers. In shot 4, Piyo's subdued 「……ほんとだ」 lands after the weather gag. In shot 49 the pause before Pii's reply carries the scene.
- Adjust `TARGET` for scene loudness. The usual dialogue target is −18.6 LUFS, with quiet asides at −22 LUFS or softer. In shot 21, the three actors enter one frame apart and sit left, center and right in the stereo mix. Each gets an individual mouth envelope and the audience sees one shared caption.
- The mixer trims service padding while leaving room around breath and final consonants. It measures loudness and peak level, applies gain and short edge fades, and derives mouth opening from each frame's audio energy. The accompanying score uses wood-key, plucked-string and bell sounds. The mixer lowers the background during speech. Listen through the hit and silence in shot 36, and the quiet wing motion in shot 48. [Music, effects and mouth envelopes](production/make_soundtrack.py)
- Keep captions in the script's Japanese spelling, including the mathematical symbols. Long lines are split into pages near clause boundaries. The mixer looks for a nearby dip in speech energy to time a page change. The same cue text and times feed the visible captions and the SRT sidecar. Check the break at normal playback speed, especially across a fraction or a character name.

## Animate the cast and the mathematics

Edit `browser/stage.js` for acting, camera placement, backgrounds and captions. Edit `browser/diagrams.js` for the pancake constructions, target, probability panels and props. `render.py` calls `drawFrame` with a shot number, local time in seconds, duration, caption and per-character mouth values. Derive movement from that time, so seeking to any frame reproduces the same pose. Use local progress for a landing or a fade and seconds for repeated beats such as breathing. Keep the painted coast, meadow and dusk plates with the character art when moving the project. [Stage](browser/stage.js) · [Diagram code](browser/diagrams.js) · [Background paintings](production/art/)

### Place two characters on the same ground

Use `groundActor(role, x, footY, pose)` for a grounded group, and choose one magnification for the shot in `groundZoom`. Anchor each sprite at its feet. At the foreground reference footline, $y=570$, one source pixel has the same screen size for everyone. For a different foot position, the renderer multiplies that scale by $(y-h)/(570-h)$, where $h$ is the horizon of the painted background. A higher foot position therefore places the whole character farther away. Use the flight path and landing depth separately for Ruri, so rising into the sky does not by itself make her small. [Staging code](browser/stage.js) · [Character sheet](characters/character.png)

Shot 12 is the quickest size check. Beside each other, Goro and Piyo should have a neutral height ratio of about $106/98$, or 1.08. Goro reads as bigger through shoulder width and gesture. In shot 22, use a lean to bring attention to whoever is speaking. In shot 33, leave all three spectators' faces visible behind Piyo and keep the dart's path to the target clear.

Use the neutral front pose to set magnification and apply it to every pose of the same character. Piyo's throwing sprite includes a detached expression mark above the head. Scaling that whole image to the old bounding-box height makes the body shrink at the throw. Pii's slide can interpolate from the low drawing to the upright one while the feet stay anchored. For a one-wing twitch, move the wing on the existing silhouette. Check both sides of the pose change during playback. [Pose assets](characters/) · [Stage animation](browser/stage.js)

The front, three-quarter front and reverse three-quarter drawings have distinct face anchors for speech. Ruri's flight drawing has its own beak and wing treatment. When adding a speaking pose, check the beak or mouth against the art at full resolution and through a quiet syllable. In an overlapping line, use the speaking character's own envelope.

### Draw what is random

In shots 18–20 the pancake and inscribed equilateral triangle give the audience one length to compare against. Change the sampling rule in each cut. The chord is longer than a triangle side when its midpoint is closer than half the radius to the center. [Three animated constructions](browser/diagrams.js)

| Shot | What to show moving | What to verify in the finished picture and sound |
| --- | --- | --- |
| 18 · Kero | Fix one endpoint on the circumference. Move the other around the rim. | The favorable opposite arc is $120^\circ$ out of $360^\circ$. The answer is $1/3$, spoken さんぶんのいち. |
| 19 · Mimi | Move a point uniformly along one radius. Draw the chord perpendicular to the radius there. | The favorable part is the inner half of the radius. The answer is $1/2$, spoken にぶんのいち. |
| 20 · Goro | Choose the midpoint uniformly by area in the disk. Draw the chord through it. | The favorable disk has radius $r/2$ and occupies $1/4$ of the full area. The voice says よんぶんのいち. |

In shot 36 hold the monochrome frame on the center hit. In shot 38, a midpoint exactly at the center leaves the diameter's direction undetermined. In shot 39, the visible dots illustrate point locations and the explanation distinguishes a countable sum from the uncountably many points in the disk. In shot 41, three diameters spaced $60^\circ$ apart make six equal servings. Check the endpoints, highlights and labels again on the encoded movie.

Review shots 18–20 in sequence with sound. At each spoken fraction, check which object moves, which region is highlighted, and what is sampled uniformly. The same triangle side sets the threshold throughout. The inner half of a radius in shot 19 and the inner quarter of the disk’s area in shot 20 must remain distinguishable in the narration, subtitle and drawing.

## Verify and publish

The current release is 1280 × 720 at 24 fps, with 8,724 frames, 51 shots, 66 performances and 79 caption cues. It runs 6 min 03.50 s. Video is H.264 Main Level 3.1, 8-bit 4:2:0, with fast-start MP4 playback. Audio is AAC stereo at a requested 144 kb/s, encoded from the 44.1 kHz stereo WAV. The published mix measured −19.0 LUFS integrated and −2.2 dBTP true peak. [Release measurements](output/story1.validation.json) · [Encoding settings](browser/render.py)

1. Run the normal render for the MP4 and the `--contact` render for 51 fresh browser reference PNGs. The latter samples the midpoint of the first caption, or the shot midpoint for a silent cut. Run `verify.py` to decode the movie from start to finish, check frame count, compare captions and timings, and compare each encoded line against the WAV. With the reference PNGs present it also compares one decoded picture from each shot against the browser.
2. Inspect the five `contact-*.jpg` sheets, then play the staged MP4 through the ending three times as specified in the series instructions. During the muted pass, watch the pose changes in shots 6 and 35 and the intentional freeze in 36. During the listening pass, check whether all three voices are audible in shot 21. With picture and sound together, check each chord construction as its probability is spoken in shots 18–20. Record the outcome of each pass and any fixes against the shot or line. [Episode review instructions](AGENTS.md#review-every-episode-before-publishing)
3. Run `verify.py --publish` after review. It installs `story1.mp4`, `story1.srt`, `soundtrack.wav`, `episode.json` and `story1.validation.json` in `animation/output/`. Its staging directory inherits the output folder's Windows permissions so the desktop user can open the files. Open the released file or preview link in your normal browser and seek to a later scene before clearing the working build. Keep the adopted MP3s, context edits, original art and script for future rebuilds.

| If you encounter… | What to check |
| --- | --- |
| A browser executable error | Install Chromium with the same virtual environment that runs Playwright, or use the installed Chrome channel on both render passes. |
| A reading or recording checksum error | Check which file and line ID are named. Verify the script and dictionary against the manifest and compare the checksum of the accepted WAV with its recording entry. |
| An old-looking frame after a browser or font change | Use a fresh build directory. Cut-cache keys include the renderer, visual sources, fps and shot-local timing. Installed font, browser and encoder versions are outside the key. For a custom directory, use `audio.py --staging PATH`, then `render.py --build PATH` and `verify.py --build PATH`, including `--build PATH` on the contact and publish passes. |
| The video opens in the build environment but fails on the desktop | Use the publisher to install it under the output folder's access permissions. Use `preview.py` for loopback playback and seeking. If its port is busy, run `preview.py --port 8766` and open the address it prints. |
