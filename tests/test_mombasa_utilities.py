"""Synthetic offline utility-source tests; no real geometry/data acquisition."""
import copy
import hashlib
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from build_mombasa_utilities import compile_utilities, evidence_hash, POLES

ROOT = Path(__file__).resolve().parents[1]


def fixture():
    plan = json.loads((ROOT / 'data/sources/mombasa_utilities.json').read_text())
    elements = [{'type': 'node', 'id': n, 'lat': -4.06 - i * .0001, 'lon': 39.665,
                 'tags': {'man_made': 'utility_pole'}, 'user': 'synthetic-editor-not-retained'} for i, n in enumerate(POLES)]
    guards = [{'sourceId': 'way/' + str(i + 1), 'tags': {'highway': 'residential'}} for i in range(1155)]
    guards += [{'sourceId': 'way/' + str(i), 'tags': {'highway': 'service', 'access': 'private'}} for i in plan['privateGuardIds']]
    local = {'id': 'mombasa-local-28', 'sourceSha256': None, 'roadGuards': guards,
             'waterGuards': [{'sourceId': 'synthetic-water-1'}, {'sourceId': 'synthetic-water-2'}],
             'frame': {'referenceLat': -4.055, 'referenceLon': 39.668}}
    return elements, plan, local


def compile_fixture(elements, plan, local):
    raw = json.dumps({'elements': elements}).encode()
    sha = hashlib.sha256(raw).hexdigest()
    plan = {**plan, 'sourceSha256': sha}; local = {**local, 'sourceSha256': sha}
    return compile_utilities(raw, plan, {'sha256': sha}, local)


class UtilitySourceTests(unittest.TestCase):
    def test_original_coordinates_ids_tags_and_no_editor_fields(self):
        inputs = fixture(); before = copy.deepcopy(inputs)
        p = compile_fixture(*inputs)
        self.assertEqual(inputs, before)
        self.assertEqual(p['sourceInventory'], {'utilityPoleNodes': 8, 'streetLampNodes': 0, 'drainDitchWays': 0, 'walkingWays': 0})
        self.assertEqual(p['poles'][0]['sourceGeometry'], [39.665, -4.06])
        self.assertEqual(p['poles'][0]['sourceId'], 'node/9967412187')
        self.assertFalse(any('user' in q or 'uid' in q for q in p['poles']))
        self.assertTrue(all(q['displayShiftM'] == 0 for q in p['poles']))
        self.assertEqual(p['evidenceSha256'], evidence_hash({k: v for k, v in p.items() if k != 'evidenceSha256'}))
        self.assertEqual(p, compile_fixture(*inputs))
        for key in ('newDrainGeometry', 'newWires', 'newLights', 'navigationReady', 'collision'):
            self.assertIs(p[key], False)

    def test_pin_rejection(self):
        _, plan, local = fixture()
        with self.assertRaisesRegex(ValueError, 'SHA'):
            compile_utilities(b'{}', plan, {'sha256': 'wrong'}, local)

    def test_corrupt_policy_views_and_guard_context(self):
        for mutate in [lambda p: p.update(newWires=True), lambda p: p.update(collision=True),
                       lambda p: p.update(heightM=5), lambda p: p.update(guardRadiusM=.1),
                       lambda p: p.update(originLatLon=[0, 0]), lambda p: p['poleIds'].pop(),
                       lambda p: p['privateGuardIds'].pop(), lambda p: p['views'][0].update(distanceM=float('inf')),
                       lambda p: p['views'][0].update(poleIds=[1]), lambda p: p.update(views=[])]:
            e, p, local = fixture(); mutate(p)
            with self.assertRaises(ValueError): compile_fixture(e, p, local)
        for field in ('roadGuards', 'waterGuards'):
            e, p, local = fixture(); local[field].pop()
            with self.assertRaisesRegex(ValueError, 'guard'): compile_fixture(e, p, local)

    def test_original_point_fail_closed_no_shortcut_or_shift(self):
        for mutate in [lambda e: e.pop(), lambda e: e.append(copy.deepcopy(e[0])),
                       lambda e: e[0].update(visible=False), lambda e: e[0].update(lat=float('nan')),
                       lambda e: e[0].update(lon=0), lambda e: e[0]['tags'].update(man_made='other')]:
            e, p, local = fixture(); mutate(e)
            with self.assertRaises(ValueError): compile_fixture(e, p, local)

    def test_whole_payload_hash_and_integer_float_normalization(self):
        self.assertEqual(evidence_hash({'a': 6., 'b': [.2]}), evidence_hash({'b': [.2], 'a': 6}))
        p = compile_fixture(*fixture()); h = p.pop('evidenceSha256')
        for key in ('poles', 'roadGuards', 'waterGuards'):
            q = copy.deepcopy(p); q[key].pop(); self.assertNotEqual(evidence_hash(q), h)
        q = copy.deepcopy(p); q['views'][0]['distanceM'] += 1; self.assertNotEqual(evidence_hash(q), h)


if __name__ == '__main__': unittest.main()
