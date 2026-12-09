"""Synthetic derivation and immutable-pack regression; not real landmark geometry."""
import json
from pathlib import Path
import sqlite3
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
sys.path.insert(0, str(ROOT / 'tests'))
from test_source_road_works import _create_synthetic_catalog_and_models
from build_source_city_polish import build_index, stage_polish, point_in_ring, ring_inside, source_surface_areas, surface_kind
from build_nakuru_models import stage_viewer_assets
from partition_osm_cells import file_digest


class CityPolishTests(unittest.TestCase):
    def fixture(self, tmp):
        catalog, receipt, directory = _create_synthetic_catalog_and_models(tmp)
        c = sqlite3.connect(catalog)
        refs = [1, 10, 12, 2, 1]
        profiles = [123414928, 1553682723, 123414930, 1396270912]
        for ident in profiles + [77397161, 239073971, 1577485374]:
            c.execute('INSERT INTO ways VALUES (?,?,?)', (ident, json.dumps(refs), json.dumps({'height': '103', 'min_height': '10'})))
        for ident, ring, tags in [(900, refs, {'junction': 'roundabout', 'highway': 'residential'}),
                                  (901, refs[:-1], {'junction': 'roundabout', 'highway': 'residential'}),
                                  (902, refs, {'junction': 'roundabout', 'highway': 'residential', 'bridge': 'yes'})]:
            c.execute('INSERT INTO ways VALUES (?,?,?)', (ident, json.dumps(ring), json.dumps(tags)))
        # A smaller closed cycle for the supported roundabout branch (metres).
        for n, (lat, lon) in zip([7001,7002,7003,7004], [(-1.2859,36.8171),(-1.2859,36.8173),(-1.2857,36.8173),(-1.2857,36.8171)]):
            c.execute('INSERT INTO nodes VALUES (?,?,?,?,?,?,?,?)', (n,lat,lon,'{}',0,0,0,0))
        c.execute('UPDATE ways SET refs=? WHERE id=900', (json.dumps([7001,7002,7003,7004,7001]),))
        for ident, members, tags in [
            (21279654, [{'type': 'way', 'ref': str(i), 'role': 'part'} for i in profiles] + [{'type': 'way', 'ref': '1577485374', 'role': 'outline'}], {'wikidata': 'Q3272625', 'name': 'Synthetic KICC'}),
            (3224460, [{'type': 'way', 'ref': '77397161', 'role': 'outer'}, {'type': 'way', 'ref': '239073971', 'role': 'inner'}], {'wikidata': 'Q110579137', 'name': 'Synthetic Parliament', 'building:levels': '4'}),
        ]:
            c.execute('INSERT INTO relations VALUES (?,?,?)', (ident,json.dumps(members),json.dumps(tags)))
        meta = json.loads(c.execute("SELECT value FROM metadata WHERE key='catalog'").fetchone()[0])
        for key, table in [('node','nodes'),('way','ways'),('relation','relations')]:
            meta['source']['counts'][key] = c.execute('SELECT COUNT(*) FROM ' + table).fetchone()[0]
        c.execute("UPDATE metadata SET value=? WHERE key='catalog'", (json.dumps(meta),))
        c.commit(); c.close()
        receipt['expectedCounts'] = meta['source']['counts']
        receipt['validation']['diskCatalog']['catalogFile'] = file_digest(catalog)
        receipt['sourcePreview'] = {'manifestFile': file_digest(directory / 'index.json')}
        return catalog, receipt, directory

    def test_derivation_staging_is_deterministic_and_source_pack_is_immutable(self):
        with tempfile.TemporaryDirectory() as td:
            catalog, receipt, directory = self.fixture(Path(td))
            paths = [catalog,directory/'index.json',directory/'tiles/x0_y0.json']
            before = {p:file_digest(p) for p in paths}
            data = stage_polish(catalog,receipt,directory)
            self.assertEqual(data,build_index(catalog,receipt,directory))
            self.assertEqual(len(data['landmarks']),5)
            parliament = next(b for b in data['landmarks'] if b['sourceId']=='relation/3224460')
            self.assertEqual(len(parliament['holes']),1)
            self.assertEqual(parliament['heightM'],12.8)
            self.assertEqual([r['sourceId'] for r in data['roundabouts']],['way/900'])
            self.assertEqual(data['roundabouts'][0]['nodeIds'],[7001,7002,7003,7004,7001])
            assets=stage_viewer_assets(directory)
            script=(directory/assets['script']).read_text()
            self.assertIn(assets['cityPolish'],script)
            self.assertIn(assets['source_city_polish'],script)
            self.assertIn(assets['source_cbd_landmarks'],(directory/assets['source_city_polish']).read_text())
            self.assertEqual({p:file_digest(p) for p in paths},before)

    def test_identity_and_receipt_drift_fail_closed(self):
        with tempfile.TemporaryDirectory() as td:
            catalog,receipt,directory=self.fixture(Path(td))
            with self.assertRaises(ValueError):
                build_index(catalog,{**receipt,'commit':'stale'},directory)
            c=sqlite3.connect(catalog)
            c.execute("UPDATE relations SET tags='{}' WHERE id=21279654")
            c.commit();c.close()
            receipt['validation']['diskCatalog']['catalogFile']=file_digest(catalog)
            with self.assertRaisesRegex(ValueError,'KICC identity'):
                build_index(catalog,receipt,directory)

    def corridor_fixture(self, tmp):
        catalog, receipt, directory = self.fixture(tmp)
        c = sqlite3.connect(catalog)
        outer = [7001,7002,7003,7004,7001]
        for n, (lat, lon) in zip([7101,7102,7103,7104], [(-1.28587,36.81713),(-1.28587,36.81727),(-1.28573,36.81727),(-1.28573,36.81713)]):
            c.execute('INSERT INTO nodes VALUES (?,?,?,?,?,?,?,?)', (n,lat,lon,'{}',0,0,0,0))
        inner = [7101,7102,7103,7104,7101]
        def insert_way(ident, refs, tags):
            c.execute('INSERT INTO ways VALUES (?,?,?)', (ident,json.dumps(refs),json.dumps(tags)))
        insert_way(1589749372, outer, {'building':'office','name':'Parkside Towers'})
        insert_way(1548466202, outer, {'building:part':'yes','building:levels':'3'})
        insert_way(1548466192, inner, {'building:part':'yes','building:levels':'11'})
        ole = [1549028609,1378264234,1378264232,150473477,1228202050]
        for ident in ole:
            tags = {'building:part':'yes','building:levels':'12' if ident==1228202050 else '5'} if ident in [1228202050,150473477] else {'building':'hotel' if ident==1549028609 else 'yes'}
            insert_way(ident, inner, tags)
        insert_way(895826899, outer, {'name':'Sameer Business Park','landuse':'commercial'})
        for ident in [895824926,895824927,895826183,895826184,895826185]:
            insert_way(ident, inner, {'building':'yes','building:levels':'4','height':'12'})
        for ident, tags, members in [
            (21209370,{'type':'building','name':'Parkside Towers'},[{'type':'way','ref':str(i),'role':role} for i,role in [(1589749372,'outline'),(1548466202,'part'),(1548466192,'part')]]),
            (19000643,{'type':'multipolygon','name':'Emara Ole-Sereni'},[{'type':'way','ref':str(i),'role':'outer'} for i in ole]),
        ]:
            c.execute('INSERT INTO relations VALUES (?,?,?)', (ident,json.dumps(members),json.dumps(tags)))
        meta = json.loads(c.execute("SELECT value FROM metadata WHERE key='catalog'").fetchone()[0])
        for key, table in [('node','nodes'),('way','ways'),('relation','relations')]:
            meta['source']['counts'][key] = c.execute('SELECT COUNT(*) FROM '+table).fetchone()[0]
        c.execute("UPDATE metadata SET value=? WHERE key='catalog'", (json.dumps(meta),))
        c.commit();c.close()
        receipt['expectedCounts'] = meta['source']['counts']
        receipt['validation']['diskCatalog']['catalogFile'] = file_digest(catalog)
        return catalog, receipt, directory

    def test_corridor_source_parts_and_compound_are_deterministic_not_parcel_masses(self):
        with tempfile.TemporaryDirectory() as td:
            catalog, receipt, directory = self.corridor_fixture(Path(td))
            paths = [catalog,directory/'index.json',directory/'tiles/x0_y0.json']
            before = {p:file_digest(p) for p in paths}
            data = stage_polish(catalog,receipt,directory)
            self.assertEqual(data,build_index(catalog,receipt,directory))
            self.assertEqual(len(data['landmarks']),12)
            by_id = {b['sourceId']:b for b in data['landmarks']}
            self.assertNotIn('way/1589749372',by_id)
            self.assertNotIn('way/895826899',by_id)
            tower = by_id['way/1548466192']
            self.assertEqual(tower['heightM'],35.2)
            self.assertEqual(tower['minHeightM'],0)
            self.assertAlmostEqual(tower['occludedBelowM'],9.6)
            self.assertEqual(by_id['way/1228202050']['heightM'],38.400000000000006)
            self.assertEqual(by_id['way/150473477']['heightM'],16)
            self.assertEqual(by_id['way/1549028609']['heightStatus'],'inferred-default-9.6m')
            view = data['views'][0]
            self.assertEqual(view['sourceId'],'way/895826899')
            self.assertEqual(len(view['memberSourceIds']),5)
            self.assertEqual(view['positionStatus'],'mean-of-source-boundary-vertices-camera-only')
            assets = stage_viewer_assets(directory)
            self.assertIn(assets['source_corridor_landmarks'],(directory/assets['source_city_polish']).read_text())
            self.assertEqual({p:file_digest(p) for p in paths},before)

    def test_corridor_changed_members_or_escaped_parcel_fail_closed(self):
        for drift in ['members','tags','outside']:
            with self.subTest(drift=drift), tempfile.TemporaryDirectory() as td:
                catalog, receipt, directory = self.corridor_fixture(Path(td))
                c = sqlite3.connect(catalog)
                if drift=='members':
                    c.execute("UPDATE relations SET members='[]' WHERE id=21209370")
                elif drift=='tags':
                    c.execute("UPDATE ways SET tags='{}' WHERE id=1228202050")
                else:
                    c.execute('UPDATE nodes SET lon=36.818 WHERE id=7101')
                c.commit();c.close()
                receipt['validation']['diskCatalog']['catalogFile'] = file_digest(catalog)
                with self.assertRaisesRegex(ValueError,'corridor|Sameer'):
                    build_index(catalog,receipt,directory)

    def test_ring_containment_rejects_concave_shortcut(self):
        outer = [[0,0],[10,0],[10,10],[6,10],[6,3],[4,3],[4,10],[0,10]]
        self.assertTrue(point_in_ring([0,0],outer))
        self.assertTrue(point_in_ring([1,9],outer))
        self.assertFalse(point_in_ring([5,8],outer))
        # All vertices are inside, but a segment crosses the notch.
        self.assertFalse(ring_inside([[1,8],[9,8],[5,1]],outer))
        self.assertTrue(ring_inside([[1,1],[9,1],[5,2]],outer))

    def thika_fixture(self, tmp):
        catalog, receipt, directory = self.fixture(tmp)
        c = sqlite3.connect(catalog)
        outer = [7001,7002,7003,7004,7001]
        for n, (lat, lon) in zip([7201,7202,7203,7204], [(-1.28587,36.81713),(-1.28587,36.81727),(-1.28573,36.81727),(-1.28573,36.81713)]):
            c.execute('INSERT INTO nodes VALUES (?,?,?,?,?,?,?,?)', (n,lat,lon,'{}',0,0,0,0))
        for ident, refs, tags in [
            (24709575,outer,{'name':'Kasarani Stadium','leisure':'stadium'}),
            (176241786,[7201,7202,7203,7204,7201],{}),
            (1212822215,outer,{'name':'Garden City Mall','shop':'mall','wikidata':'Q121113882'}),
        ]:
            c.execute('INSERT INTO ways VALUES (?,?,?)', (ident,json.dumps(refs),json.dumps(tags)))
        c.execute('INSERT INTO relations VALUES (?,?,?)', (2353087,json.dumps([{'type':'way','ref':'24709575','role':'outer'},{'type':'way','ref':'176241786','role':'inner'}]),json.dumps({'building':'stadium','type':'multipolygon'})))
        c.execute('INSERT INTO nodes VALUES (?,?,?,?,?,?,?,?)', (473447881,-1.2858,36.8172,json.dumps({'name':'Safari Park Hotel','tourism':'hotel'}),0,0,0,0))
        meta = json.loads(c.execute("SELECT value FROM metadata WHERE key='catalog'").fetchone()[0])
        for key, table in [('node','nodes'),('way','ways'),('relation','relations')]:
            meta['source']['counts'][key] = c.execute('SELECT COUNT(*) FROM '+table).fetchone()[0]
        c.execute("UPDATE metadata SET value=? WHERE key='catalog'", (json.dumps(meta),))
        c.commit();c.close()
        receipt['expectedCounts'] = meta['source']['counts']
        receipt['validation']['diskCatalog']['catalogFile'] = file_digest(catalog)
        return catalog, receipt, directory

    def test_thika_stadium_opening_and_source_only_references(self):
        with tempfile.TemporaryDirectory() as td:
            catalog, receipt, directory = self.thika_fixture(Path(td))
            paths = [catalog,directory/'index.json',directory/'tiles/x0_y0.json']
            before = {p:file_digest(p) for p in paths}
            data = stage_polish(catalog,receipt,directory)
            self.assertEqual(data,build_index(catalog,receipt,directory))
            self.assertEqual(len(data['landmarks']),6)
            stadium = next(b for b in data['landmarks'] if b['profile']=='kasarani')
            self.assertEqual(stadium['heightM'],9.6)
            self.assertEqual(stadium['heightStatus'],'inferred-default-9.6m')
            self.assertEqual(len(stadium['holes']),1)
            self.assertEqual(stadium['outerSourceId'],'way/24709575')
            self.assertEqual(stadium['innerSourceId'],'way/176241786')
            self.assertEqual({v['sourceId'] for v in data['views']},{'way/1212822215','node/473447881'})
            for view in data['views']:
                self.assertTrue(view['cameraOnly'])
                self.assertEqual(view['heightM'],0)
                self.assertNotIn('footprint',view)
                self.assertIn('Camera reference only',view['description'])
            self.assertEqual({p:file_digest(p) for p in paths},before)

    def test_thika_member_identity_and_inner_escape_fail_closed(self):
        for drift in ['members','inner','garden','hotel']:
            with self.subTest(drift=drift), tempfile.TemporaryDirectory() as td:
                catalog, receipt, directory = self.thika_fixture(Path(td))
                c = sqlite3.connect(catalog)
                if drift=='members':c.execute("UPDATE relations SET members='[]' WHERE id=2353087")
                elif drift=='inner':c.execute('UPDATE nodes SET lon=36.819 WHERE id=7201')
                elif drift=='garden':c.execute("UPDATE ways SET tags='{}' WHERE id=1212822215")
                else:c.execute("UPDATE nodes SET tags='{}' WHERE id=473447881")
                c.commit();c.close()
                receipt['validation']['diskCatalog']['catalogFile'] = file_digest(catalog)
                with self.assertRaisesRegex(ValueError,'Kasarani|Garden City|Safari Park'):
                    build_index(catalog,receipt,directory)

    def test_surface_classification_never_assumes_landuse_is_asphalt(self):
        self.assertEqual(surface_kind({'landuse':'residential','surface':'asphalt'}),'residential')
        self.assertEqual(surface_kind({'amenity':'parking'}),'parking-unknown')
        self.assertEqual(surface_kind({'amenity':'parking','surface':'asphalt'}),'asphalt')
        self.assertEqual(surface_kind({'highway':'pedestrian','area':'yes','surface':'paving_stones'}),'pavers')
        for t in [{'landuse':'forest'},{'amenity':'parking','surface':'grass'},{'amenity':'parking','parking':'underground'},{'amenity':'parking','bridge':'yes'}]:
            self.assertIsNone(surface_kind(t))

    def test_surface_area_derivation_retains_nodes_defers_relations_and_invalid_rings(self):
        from import_osm_world import LocalFrame
        with tempfile.TemporaryDirectory() as td:
            catalog, receipt, directory = self.fixture(Path(td))
            c = sqlite3.connect(catalog)
            refs = [7001,7002,7003,7004,7001]
            rows = [(8001,refs,{'landuse':'commercial'}),(8002,refs,{'amenity':'parking','surface':'asphalt'}),
                    (8003,refs[:-1],{'landuse':'residential'}),(8004,refs,{'landuse':'industrial'}),
                    (8005,[7001,7003,7002,7004,7001],{'amenity':'parking'}),
                    (8006,refs,{'amenity':'parking','parking':'underground'}),
                    (8007,refs,{'amenity':'parking'}),(8008,refs,{'amenity':'parking','covered':'yes'})]
            for ident, ring, tags in rows:
                c.execute('INSERT INTO ways VALUES (?,?,?)',(ident,json.dumps(ring),json.dumps(tags)))
            c.execute('INSERT INTO relations VALUES (?,?,?)',(8004,json.dumps([{'type':'way','ref':'8004','role':'outer'}]),json.dumps({'type':'multipolygon'})))
            frame = LocalFrame(-1.286,36.817)
            data, skipped = source_surface_areas(c,frame)
            self.assertEqual([r['sourceId'] for r in data],['way/8001','way/8002','way/8007'])
            self.assertEqual([r['surfaceKind'] for r in data],['commercial','asphalt','parking-unknown'])
            expected = [list(frame.project(*c.execute('SELECT lat,lon FROM nodes WHERE id=?',(n,)).fetchone())) for n in refs[:-1]]
            self.assertEqual(data[0]['points'],expected)
            self.assertEqual(skipped['relation-member-needs-hole-assembly'],1)
            self.assertEqual(skipped['invalid-or-out-of-range-ring'],1)
            self.assertEqual(skipped['not-bounded-closed-way'],1)
            self.assertEqual(skipped['unsupported-or-elevated-surface'],2)
            self.assertEqual((data,skipped),source_surface_areas(c,frame))
            c.close()


if __name__ == '__main__':
    unittest.main()
