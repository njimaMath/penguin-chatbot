"""Offline checks for the reviewed reading sent to the paid speech endpoint."""
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import httpx

import episode1_voice as episode
import poe_tts


class ReadingTests(unittest.TestCase):
    def test_complete_episode_has_reviewed_readings_and_keeps_display_text(self):
        plan = episode.build_plan()
        entries = [entry for shot in plan['shots'] for entry in shot['entries']]
        self.assertEqual(len(plan['shots']), 51)
        self.assertEqual(len(entries), 66)
        self.assertEqual(plan['voices']['ピー']['voice'], 'Alice')
        self.assertEqual(plan['voices']['ピヨ']['voice'], 'Jessica')
        self.assertEqual(plan['voices']['ルリ']['voice'], 'Sarah')
        self.assertNotIn('シグマ', plan['voices'])
        for entry in entries:
            episode.validate_hiragana(entry['speech_text'], entry['id'])
            self.assertTrue(entry['file'].startswith(f"animation/output/voice_takes/{plan['take']}/"))
        by_id = {entry['id']: entry for entry in entries}
        self.assertEqual(by_id['49_01_chick']['text'], 'ピー？')
        self.assertEqual(by_id['49_01_chick']['speech_text'], 'ぴー？')
        self.assertIn('可測', by_id['17_01_penguin']['text'])
        self.assertIn('かそく', by_id['17_01_penguin']['speech_text'])
        self.assertIn('ひゃくにじゅうど', by_id['18_01_frog']['speech_text'])
        self.assertIn('さんぶんのいち', by_id['18_01_frog']['speech_text'])
        self.assertIn('そくど', by_id['27_01_penguin']['speech_text'])
        self.assertEqual(sum(e['character']=='chick' for e in entries),20)
        self.assertEqual(plan['selected_piyo_voice']['processing'],'none')
        self.assertEqual(plan['selected_piyo_voice']['reference_audio_sha256'],'b025d1fd823f087ebb02a7cccb70b774a4f58f921c3592b8ff6caad2a40c9db5')
        self.assertEqual(by_id['02_01_chick']['speech_text'],'らんだむ……じま？')
        self.assertNotIn('ねえねえっ',by_id['02_01_chick']['speech_text'])

    def test_unconverted_notation_is_rejected(self):
        for text in ('測度', 'ピー', '1/3', 'Ω', 'F', '𝓕', 'かくりつ0', ''):
            with self.subTest(text=text), self.assertRaises(poe_tts.SpeechError):
                episode.validate_hiragana(text, 'offline')

    def test_changed_display_text_requires_new_review(self):
        readings = {'offline': {'display_text': '確率0', 'speech_text': 'かくりつぜろ'}}
        with self.assertRaises(poe_tts.SpeechError):
            episode.speech_text('確率1', 'offline', readings)

    def test_partial_take_leaves_current_episode_available(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            released = root / 'voice_manifest.json'
            released.write_text('previous release', encoding='utf-8')
            output = root / 'new_take'
            missing = {
                'id': '02_01_chick', 'file': 'new_take/02_01_chick.mp3',
                'estimated_duration_seconds': 1.4, 'parallel_group': None,
            }
            plan = {'shots': [{'shot': 2, 'entries': [missing], 'source_duration_seconds': 4}]}
            with (
                patch.multiple(episode, ROOT=root, OUTPUT=output, WORK_MANIFEST=output / 'manifest.json', MANIFEST=released),
                patch.object(episode, 'build_plan', return_value=plan),
                patch('sys.argv', ['episode1_voice.py']),
            ):
                self.assertEqual(episode.main(), 0)
            self.assertEqual(released.read_text(encoding='utf-8'), 'previous release')
            self.assertEqual(json.loads((output / 'manifest.json').read_text(encoding='utf-8'))['status'], 'pending_audio')

    def test_approved_edit_restores_locally_after_active_copy_is_lost(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / 'sources' / '18_01_frog'
            source.mkdir(parents=True)
            audio = b'ID3' + bytes(40)
            (source / 'master.mp3').write_bytes(audio)
            sha = hashlib.sha256(audio).hexdigest()
            entry = {
                'id': '18_01_frog', 'file': '18_01_frog.mp3', 'voice': 'Bill', 'speech_text': 'けろ',
                'sha256': sha, 'edit_sha256': sha, 'performance_edit': 'sources/18_01_frog/edit.json',
            }
            plan = {'shots': [{'entries': [entry]}]}
            resume = root / 'manifest.json'
            resume.write_text(json.dumps(plan), encoding='utf-8')
            with patch.multiple(episode, ROOT=root, WORK_MANIFEST=resume):
                episode.validate_resume(plan)
            self.assertEqual((root / entry['file']).read_bytes(), audio)


class RequestTests(unittest.IsolatedAsyncioTestCase):
    async def test_changed_script_can_generate_without_an_earlier_take(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            output = root / 'new'
            source = root / 'story.txt'
            source.write_text(episode.SOURCE.read_text(encoding='utf-8-sig').replace('ろくわ？', 'ななわ？'), encoding='utf-8')
            readings = json.loads(episode.READINGS.read_text(encoding='utf-8'))
            readings['07_01_chick'] = {'display_text': 'ななわ？', 'speech_text': 'ななわ？'}
            reading_file = root / 'readings.json'
            reading_file.write_text(json.dumps(readings), encoding='utf-8')
            # Tests a real script/readings pair with an empty audio directory.
            with patch.multiple(episode, SOURCE=source, READINGS=reading_file):
                built = episode.build_plan()
            entry = next(e for s in built['shots'] for e in s['entries'] if e['id'] == '07_01_chick')
            self.assertEqual(entry['recording_decision'], 'generate')
            self.assertIn('variants', entry['file'])
            self.assertNotIn('recording_source', entry)
            single = {'shots': [{'shot': 7, 'entries': [entry], 'source_duration_seconds': 4}]}
            async def make_audio(key, text, voice, target):
                self.assertEqual((text, voice), ('ななわ？', 'Jessica'))
                # Four 128 kbps MPEG-1 Layer III frames, 44.1 kHz.
                target.write_bytes((bytes.fromhex('ff fb 90 00') + bytes(413)) * 4)
            with (
                patch.multiple(episode, ROOT=root, OUTPUT=output, WORK_MANIFEST=output / 'manifest.json'),
                patch.object(episode, 'generate_and_save', side_effect=make_audio) as send,
            ):
                episode.update_timing(single)
                episode.write_manifest(single)
                await episode.generate(single, 'mock')
                send.assert_awaited_once()
                self.assertEqual(entry['status'], 'generated')
                episode.validate_resume(single)
                # A cached version survives another selection becoming current.
                (output / 'manifest.json').write_text('{"shots":[]}', encoding='utf-8')
                episode.validate_resume(single)
                (root / entry['file']).write_bytes(b'ID3' + bytes(30))
                with self.assertRaises(poe_tts.SpeechError):
                    episode.validate_resume(single)

    async def test_piyo_only_stops_before_api_when_other_character_missing(self):
        plan=episode.build_plan()
        for shot in plan['shots']:
            for entry in shot['entries']:
                entry['status']='generated'
        other=next(e for s in plan['shots'] for e in s['entries'] if e['character']=='rabbit')
        other['status']='pending'
        with patch.object(episode,'generate_and_save') as send:
            with self.assertRaises(poe_tts.SpeechError):
                await episode.generate(plan,'offline-test-key',piyo_only=True)
            send.assert_not_called()

    async def test_sdk_receives_hiragana_body_and_separate_voice_option(self):
        plan = episode.build_plan()
        entry = next(entry for shot in plan['shots'] for entry in shot['entries'] if entry['id'] == '28_01_penguin')
        real_client = httpx.AsyncClient
        requests = []

        def handler(request):
            requests.append(request)
            content = json.loads(request.content)['query'][0]['content']
            body, voice = content.rsplit(' --voice ', 1)
            self.assertEqual(body, entry['speech_text'])
            self.assertEqual(voice, 'Alice')
            episode.validate_hiragana(body)
            attachment = {'url': 'https://audio.example.test/reviewed.mp3', 'content_type': 'audio/mpeg', 'name': 'audio.mp3'}
            events = 'event: file\ndata: ' + json.dumps(attachment) + '\n\nevent: done\ndata: {}\n\n'
            return httpx.Response(200, headers={'Content-Type': 'text/event-stream'}, text=events)

        def factory(*args, **kwargs):
            return real_client(*args, transport=httpx.MockTransport(handler), **kwargs)

        with patch.object(httpx, 'AsyncClient', side_effect=factory):
            await poe_tts.generate_audio_url('offline-test-key', entry['speech_text'], entry['voice'])
        self.assertEqual(len(requests), 1)


if __name__ == '__main__':
    unittest.main()
