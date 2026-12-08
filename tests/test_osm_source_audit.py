"""Source inventories are not claims of complete polygons or runtime readiness."""
import gzip
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'tools'))
from audit_osm_source import audit

XML = b'''<osm version="0.6"><bounds minlat="0" minlon="36" maxlat=".1" maxlon="36.1"/>
<node id="1" lat="0" lon="36"/><node id="2" lat=".4" lon="36"/>
<way id="10"><nd ref="1"/><nd ref="2"/><tag k="highway" v="service"/></way>
<relation id="20"><member type="way" ref="999" role="outer"/><tag k="type" v="multipolygon"/></relation>
</osm>'''


class SourceAuditTests(unittest.TestCase):
    def test_full_inventory_radius_and_incomplete_polygons_explicit(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)/'map.osm'
            p.write_bytes(XML)
            result = audit(p, (0, 36))
            self.assertEqual(result['provenance']['counts'], {'node': 2, 'way': 1, 'relation': 1})
            self.assertEqual(result['declaredBboxWsen'], [36, 0, 36.1, .1])
            self.assertEqual(result['observedNodeBboxWsen'], [36, 0, 36, .4])
            self.assertEqual(result['nodesBeyond30km'], 1)
            self.assertEqual(result['sourceEdges'], 1)
            self.assertEqual(result['missingWayNodeReferences'], 0)
            self.assertEqual(result['unresolvedMembersByRelationType'], {'multipolygon': 1})
            self.assertFalse(result['navigationReady'])
            self.assertFalse(result['constructionReady'])
            self.assertIsNone(result['snapshotDate'])
            gz = Path(tmp)/'map.osm.gz'
            gz.write_bytes(gzip.compress(XML))
            zipped = audit(gz, (0, 36))
            self.assertEqual(result['provenance']['sha256'], zipped['provenance']['sha256'])
            self.assertEqual(result['sourceEdges'], zipped['sourceEdges'])

    def test_missing_way_nodes_not_hidden_by_successful_parse(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)/'map.osm'
            p.write_bytes(XML.replace(b'<nd ref="2"/>', b'<nd ref="999"/>'))
            self.assertEqual(audit(p, (0, 36))['missingWayNodeReferences'], 1)

    def test_cli_never_replaces_input(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)/'map.osm'
            p.write_bytes(XML)
            result = subprocess.run([sys.executable, str(ROOT/'tools/audit_osm_source.py'),
                                     str(p), '--origin', '0', '36', '--output', str(p)],
                                    capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual(p.read_bytes(), XML)


if __name__ == '__main__':
    unittest.main()
