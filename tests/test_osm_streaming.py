"""Offline streaming-ingestion tests. No real Nakuru data is bundled."""
import gzip
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import tracemalloc
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import import_osm_world as osm

FIXTURE = ROOT / 'tests/fixtures/osm_local.osm'
ORIGIN = (-1.286389, 36.817223)


def compile_file(path, **kwargs):
    return osm.compile_world(path, ORIGIN, source_url='synthetic:streaming',
                             source_date=None, synthetic=True, **kwargs)


class OSMStreamingTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.raw = FIXTURE.read_bytes()

    def source(self, raw=None, name='input.osm'):
        path = self.root / name
        path.write_bytes(self.raw if raw is None else raw)
        return path

    def cli(self, src, out, *options):
        return subprocess.run([sys.executable, str(ROOT / 'tools/import_osm_world.py'),
                               str(src), '--origin', *map(str, ORIGIN),
                               '--source-url', 'synthetic:streaming', '--source-date', 'unknown',
                               '--synthetic', '--output', str(out), *options],
                              capture_output=True, text=True)

    def test_raw_gzip_parity_and_exact_hash_semantics(self):
        plain = self.source(name='same.osm')
        zipped = self.source(gzip.compress(self.raw, mtime=0), name='same.osm.gz')
        a, b = compile_file(plain), compile_file(zipped)
        meta = b['geo']['source']
        self.assertEqual(meta.pop('compression'), 'gzip')
        self.assertEqual(meta.pop('compressedSha256'), hashlib.sha256(zipped.read_bytes()).hexdigest())
        self.assertEqual(meta.pop('inputBytes'), zipped.stat().st_size)
        self.assertEqual(meta.pop('uncompressedBytes'), len(self.raw))
        self.assertEqual(meta['sha256'], hashlib.sha256(self.raw).hexdigest())
        self.assertEqual(a, b)
        self.assertEqual(a['geo']['source']['date'], None)
        info, nodes, ways, relations = osm.read_osm(zipped)
        self.assertEqual(info['counts'], {'node': len(nodes), 'way': len(ways), 'relation': len(relations)})

    def test_gzip_detected_without_extension_and_concatenated_members(self):
        split = len(self.raw) // 2
        data = gzip.compress(self.raw[:split]) + gzip.compress(self.raw[split:])
        path = self.source(data, name='extract.bin')
        info, *_ = osm.read_osm(path)
        self.assertEqual(info['sha256'], hashlib.sha256(self.raw).hexdigest())
        self.assertEqual(info['inputSha256'], hashlib.sha256(data).hexdigest())
        self.assertEqual(info['inputBytes'], len(data))

    def test_no_whole_file_or_tree_read_and_bounded_chunks(self):
        path = self.source(gzip.compress(self.raw), name='input.osm.gz')
        calls = []
        original = osm._InputReader.read
        def observed(reader, size):
            calls.append(size)
            self.assertGreaterEqual(size, 0)
            data = original(reader, size)
            # Gzip may request larger buffers on other Python versions; our
            # wrapper must still return at most one bounded underlying read.
            self.assertLessEqual(len(data), osm.READ_CHUNK)
            return data
        with patch.object(Path, 'read_bytes', side_effect=AssertionError('whole-file read')), \
             patch.object(osm._InputReader, 'read', observed):
            world = compile_file(path)
        self.assertTrue(calls)
        self.assertTrue(world['lanes'])

    def test_exact_limits_and_expansion_overflow(self):
        plain = self.source()
        compressed = self.source(gzip.compress(self.raw), name='input.osm.gz')
        for path in (plain, compressed):
            osm.read_osm(path, max_xml_bytes=len(self.raw), max_input_bytes=path.stat().st_size)
            with self.assertRaisesRegex(ValueError, 'decompressed byte budget'):
                osm.read_osm(path, max_xml_bytes=len(self.raw)-1)
            with self.assertRaisesRegex(ValueError, 'input.*budget'):
                osm.read_osm(path, max_input_bytes=path.stat().st_size-1)
        bomb = self.source(gzip.compress(b'<osm>' + b' ' * (osm.MIB*2) + b'</osm>'), name='bomb.osm.gz')
        with self.assertRaisesRegex(ValueError, 'decompressed byte budget'):
            osm.read_osm(bomb, max_xml_bytes=1024)
        for invalid in (0, -1, True, 1.5, osm.MAX_BYTE_BUDGET+1):
            with self.assertRaises(ValueError):
                osm.read_osm(plain, max_xml_bytes=invalid)

    def test_record_reference_tag_depth_and_element_budgets(self):
        path = self.source()
        for option in ({'max_records': 1}, {'max_references': 1}, {'max_records': 0}):
            with self.assertRaisesRegex(ValueError, 'budget'):
                osm.read_osm(path, **option)
        for key, value in (('MAX_RECORD_REFERENCES', 1), ('MAX_TAGS', 1),
                           ('MAX_XML_DEPTH', 2), ('MAX_XML_ELEMENTS', 2)):
            with self.subTest(key=key), patch.object(osm, key, value):
                with self.assertRaisesRegex(ValueError, 'budget'):
                    osm.read_osm(path)

    def test_dtd_entity_rejection_in_encodings_across_chunks(self):
        text = '<!DOCTYPE osm [<!ENTITY x "expanded">]><osm version="0.6"><note>&x;</note></osm>'
        for encoding in ('utf-8', 'utf-16', 'utf-16-le', 'utf-16-be'):
            declared = 'utf-16' if encoding.startswith('utf-16') else encoding
            raw = ('<?xml version="1.0" encoding="' + declared + '"?>' + text).encode(encoding)
            for zipped in (False, True):
                path = self.source(gzip.compress(raw) if zipped else raw,
                                   name='unsafe.osm.gz' if zipped else 'unsafe.osm')
                with self.subTest(encoding=encoding, gzip=zipped), patch.object(osm, 'READ_CHUNK', 7):
                    with self.assertRaisesRegex(ValueError, 'DTDs/entities'):
                        osm.read_osm(path)
        external = b'<!DOCTYPE osm SYSTEM "https://example.invalid/no-network"><osm/>'
        with self.assertRaisesRegex(ValueError, 'DTDs/entities'):
            osm.read_osm(self.source(external))

    def test_xml_unicode_and_builtin_escapes_preserved(self):
        raw = self.raw.replace(b'Synthetic east-west', 'Synthetic café &amp; plaza'.encode())
        a = osm.read_osm(self.source(raw))[2]
        b = osm.read_osm(self.source(gzip.compress(raw), name='unicode.osm.gz'))[2]
        self.assertEqual(a, b)
        self.assertEqual(a[100]['tags']['name'], 'Synthetic café & plaza')

    def test_duplicates_in_all_primitive_types(self):
        for raw, expected in ((b'<node id="1" lat="0" lon="0"/>', 'node'),
                              (b'<way id="1"/>', 'way'), (b'<relation id="1"/>', 'relation')):
            with self.subTest(expected=expected), self.assertRaisesRegex(ValueError, 'duplicate '+expected):
                osm.read_osm(self.source(b'<osm>'+raw+raw+b'</osm>'))

    def test_malformed_and_corrupt_inputs_fail(self):
        zipped = gzip.compress(self.raw)
        for raw, name in ((b'not gzip', 'bad.osm.gz'), (zipped[:-6], 'truncated.osm.gz'),
                          (zipped[:-8]+bytes([zipped[-8]^1])+zipped[-7:], 'crc.osm.gz'),
                          (gzip.compress(self.raw[:-10]), 'bad-xml.osm.gz'),
                          (self.raw+b'<osm/>', 'two-roots.osm'), (b'<osmChange/>', 'diff.osm'),
                          (b'\x00\x01binary PBF', 'pbf.osm')):
            with self.subTest(name=name), self.assertRaises(ValueError):
                osm.read_osm(self.source(raw, name=name))

    def test_unsorted_records_do_not_lose_node_references(self):
        raw = b'<osm><way id="3"><nd ref="1"/><nd ref="2"/><tag k="highway" v="service"/></way><node id="2" lat="-1.286" lon="36.817"/><node id="1" lat="-1.2861" lon="36.817"/></osm>'
        self.assertEqual(len(compile_file(self.source(raw))['lanes']), 2)

    def test_many_records_keep_early_way_and_late_node(self):
        path = self.root / 'many.osm.gz'
        count = 50_000
        with gzip.open(path, 'wb') as stream:
            stream.write(b'<osm><way id="7"><nd ref="1"/><nd ref="50000"/><tag k="highway" v="service"/></way>')
            for ident in range(1, count+1):
                lat = ORIGIN[0] + ident * .0000001
                stream.write(f'<node id="{ident}" lat="{lat:.8f}" lon="{ORIGIN[1]}"/>'.encode())
            stream.write(b'</osm>')
        info, nodes, ways, _ = osm.read_osm(path)
        self.assertEqual(info['counts'], {'way': 1, 'node': count})
        self.assertEqual(ways[7]['refs'], [1, count])
        self.assertEqual(len(nodes), count)
        world = compile_file(path)
        self.assertEqual(len(world['lanes']), 2)
        self.assertEqual(world['lanes'][0]['source']['nodeIds'], [1, count])

    def test_cli_unknown_date_and_atomic_output(self):
        path = self.source(gzip.compress(self.raw), name='input.osm.gz')
        out = self.root / 'world.json'
        result = self.cli(path, out)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIsNone(json.loads(out.read_text())['geo']['source']['date'])
        before = out.read_bytes()
        expanded = self.raw.replace(b'</osm>', b' ' * (2*osm.MIB) + b'</osm>')
        path.write_bytes(gzip.compress(expanded))
        result = self.cli(path, out, '--max-uncompressed-mib', '1')
        self.assertEqual(result.returncode, 2)
        self.assertIn('decompressed byte budget', result.stderr)
        self.assertEqual(out.read_bytes(), before)
        path.write_bytes(gzip.compress(self.raw)[:-4])
        result = self.cli(path, out)
        self.assertEqual(result.returncode, 2)
        self.assertEqual(out.read_bytes(), before)
        self.assertFalse(list(self.root.glob('.*.tmp')))
        for option in ('0', '1025', '-1'):
            result = self.cli(path, out, '--max-uncompressed-mib', option)
            self.assertEqual(result.returncode, 2)
            self.assertEqual(out.read_bytes(), before)

    def test_write_failure_preserves_old_output_and_cleans_temp(self):
        out = self.root / 'world.json'
        out.write_text('previous world')
        # Nonfinite value after a valid prefix simulates late serialization failure.
        with self.assertRaises(ValueError):
            osm.write_world({'valid': [1, 2], 'bad': float('nan')}, out)
        self.assertEqual(out.read_text(), 'previous world')
        self.assertEqual(sorted(p.name for p in self.root.iterdir()), ['world.json'])
        with patch.object(osm.os, 'replace', side_effect=OSError('disk error')):
            with self.assertRaises(OSError):
                osm.write_world({'valid': True}, out)
        self.assertEqual(out.read_text(), 'previous world')
        self.assertEqual(sorted(p.name for p in self.root.iterdir()), ['world.json'])

    def test_cli_refuses_overwriting_source(self):
        path = self.source()
        result = self.cli(path, path)
        self.assertEqual(result.returncode, 2)
        self.assertEqual(path.read_bytes(), self.raw)

    def test_over_206mb_plain_and_gzip_without_document_sized_memory(self):
        # 208 MiB of XML padding tests byte/decompression scalability, NOT a claim
        # about real Nakuru record counts or the full compiler's peak RSS.
        plain = self.root / 'large.osm'
        zipped = self.root / 'large.osm.gz'
        digest = hashlib.sha256()
        with plain.open('wb') as a, gzip.open(zipped, 'wb', compresslevel=1) as b:
            def emit(block):
                a.write(block);b.write(block);digest.update(block)
            emit(self.raw.replace(b'</osm>', b''))
            for _ in range(208):
                emit(b' ' * osm.MIB)
            emit(b'</osm>')
        self.assertGreater(plain.stat().st_size, 206 * osm.MIB)
        peaks = []
        for path in (plain, zipped):
            tracemalloc.start()
            try:
                world = compile_file(path)
                _, peak = tracemalloc.get_traced_memory()
            finally:
                tracemalloc.stop()
            peaks.append(peak)
            self.assertLess(peak, 16 * osm.MIB, 'XML padding must not be buffered as a document')
            self.assertEqual(world['geo']['source']['sha256'], digest.hexdigest())
            self.assertEqual(world['lanes'], compile_file(FIXTURE)['lanes'])
        output = self.root / 'large-world.json'
        result = self.cli(zipped, output)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(output.read_text())['geo']['source']['sha256'], digest.hexdigest())
        print(f'Large XML/gzip regression:208+ MiB each; traced Python peaks {peaks} bytes; CLI PASS. Synthetic padding, not real city capacity.')


if __name__ == '__main__':
    unittest.main()
