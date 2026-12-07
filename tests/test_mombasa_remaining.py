"""Batch32 synthetic audit contracts; no fixture establishes real-world access."""
import copy
import hashlib
import json
import math
from collections import Counter
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_mombasa_remaining import access_evidence, compile_remaining, markdown
from import_osm_world import LocalFrame
import test_mombasa_neighborhoods as fixtures


def read(name):
    return json.loads((ROOT / 'data/sources' / ('mombasa_' + name + '.json')).read_text())


class MombasaRemainingTests(unittest.TestCase):
    def setUp(self):
        fixture = fixtures.MombasaNeighborhoodTests()
        fixture.setUp()
        self.elements, self.local, self.source = fixture.elements, fixture.local, fixture.source
        self.previous = [read('construction'), read('island'), self.local,
                         fixture.connections, fixture.plan]
        self.plan = read('remaining')
        next_node = 100000
        next_index = 0
        existing = {e['id'] for e in self.elements if e['type'] == 'way'}

        def add(ident, kind):
            nonlocal next_node, next_index
            ns = [next_node, next_node + 1]
            self.elements.extend([{'type': 'node', 'id': n, 'lat': -4.06 + next_index * .000002,
                                   'lon': 39.66 + j * .0001} for j, n in enumerate(ns)])
            self.elements.append({'type': 'way', 'id': ident, 'nodes': ns,
                                  'tags': {'highway': kind}})
            next_node += 2
            next_index += 1
        for previous, kind in zip(self.previous, ['secondary', 'tertiary', 'residential', 'footway', 'residential']):
            for ident in previous['roadIds'] + previous.get('walkingIds', []):
                if ident not in existing:
                    add(ident, kind)
                    existing.add(ident)
        for i, ident in enumerate(self.plan['roadIds']):
            add(ident, ['service', 'trunk_link', 'secondary_link', 'tertiary_link'][i % 4])

    def way(self, index=0):
        return next(e for e in self.elements if e['type'] == 'way' and e['id'] == self.plan['roadIds'][index])

    def raw(self):
        raw = json.dumps({'elements': self.elements}).encode()
        sha = hashlib.sha256(raw).hexdigest()
        for p in [self.plan, self.local] + self.previous:
            p['sourceSha256'] = sha
        self.source['sha256'] = sha
        self.plan['expectedHighwayCounts'] = dict(Counter(
            e['tags']['highway'] for e in self.elements if e['type'] == 'way' and e.get('tags', {}).get('highway')))
        return raw

    def compile(self):
        return compile_remaining(self.raw(), self.plan, self.source, self.local, self.previous)

    def test_partition_geometry_lengths_tags_and_no_input_mutation(self):
        raw = self.raw()
        inputs = [self.elements, self.plan, self.local, self.source, self.previous]
        before = copy.deepcopy(inputs)
        audit = compile_remaining(raw, self.plan, self.source, self.local, self.previous)
        self.assertEqual(inputs, before)
        self.assertEqual(audit, compile_remaining(raw, self.plan, self.source, self.local, self.previous))
        self.assertEqual(audit['summary']['earlierSelectedWays'], 851)
        self.assertEqual(audit['summary']['remainingWays'], 320)
        self.assertEqual(audit['summary']['rawHighwayWays'], 1171)
        self.assertEqual(len({r['sourceId'] for r in audit['coverage']}), 1171)
        frame = LocalFrame(-4.055, 39.668)
        nodes = {e['id']: e for e in self.elements if e['type'] == 'node'}
        for r in audit['roads']:
            original = next(e for e in self.elements if e['type'] == 'way' and r['sourceId'] == 'way/' + str(e['id']))
            self.assertEqual(r['tags'], original['tags'])
            self.assertEqual(r['nodeIds'], original['nodes'])
            self.assertEqual(r['sourceGeometry'], [[nodes[n]['lon'], nodes[n]['lat']] for n in original['nodes']])
            self.assertEqual(r['points'], [list(frame.project(nodes[n]['lat'], nodes[n]['lon'])) for n in original['nodes']])
            self.assertEqual(r['lengthM'], sum(math.dist(a, b) for a, b in zip(r['points'], r['points'][1:])))
            self.assertEqual(r['displayShiftM'], 0)
            self.assertEqual(r['status'], 'reference-only-source-audit')
            for key in ('pavement', 'publicAccessVerified', 'navigationReady', 'collision'):
                self.assertIs(r[key], False)
        audit['roads'][0]['tags']['name'] = 'OUTPUT MUTATION'
        self.assertEqual(inputs, before)

    def test_access_never_approved_and_no_precedence_or_conditional_resolution(self):
        cases = [({}, 'no-access-tags'), ({'access': 'yes'}, 'positive-tags-unverified'),
                 ({'motorcar': 'yes', 'access': 'private'}, 'restrictive-tags-unverified'),
                 ({'bicycle': 'no', 'foot': 'yes'}, 'restrictive-tags-unverified'),
                 ({'access': 'permissive'}, 'positive-tags-unverified'),
                 ({'access': 'permit'}, 'restrictive-tags-unverified'),
                 ({'vehicle:forward': 'customers'}, 'restrictive-tags-unverified'),
                 ({'access:conditional': 'yes @ (Mo-Fr)', 'access': 'private'}, 'conditional-tags-unresolved'),
                 ({'hgv:backward:conditional': 'no @ (weight>5)'}, 'conditional-tags-unresolved'),
                 ({'motor_vehicle': 'unknown-value'}, 'other-tags-unresolved'),
                 ({'access': 'yes; private'}, 'restrictive-tags-unverified'),
                 ({'access': ''}, 'other-tags-unresolved')]
        for tags, status in cases:
            with self.subTest(tags=tags):
                out = access_evidence(tags)
                self.assertEqual(out['tags'], tags)
                self.assertEqual(out['status'], status)
                self.assertIs(out['publicAccessVerified'], False)
        self.way()['tags'].update(access='yes', **{'motorcar:conditional': 'no @ (Mo-Fr)',
                                    'layer': '-1', 'railway': 'dismantled', 'width': 'not measured'})
        r = self.compile()['roads'][0]
        self.assertIn('source-grade-tags-unresolved', r['reviewFlags'])
        self.assertIn('railway-metadata-not-operation-evidence', r['reviewFlags'])
        self.assertTrue(r['accessEvidence']['hasConditionalTag'])
        self.assertIs(r['pavement'], False)
        self.assertEqual(r['tags']['width'], 'not measured')  # Never interpreted as a usable cross-section.

    def test_exact_node_context_not_proximity_and_closed_source_never_filled(self):
        prior = next(e for e in self.elements if e['type'] == 'way' and e['id'] == self.previous[0]['roadIds'][0])
        prior['tags']['bridge'] = 'yes'
        first, second = self.way(0), self.way(1)
        first['nodes'][0] = prior['nodes'][0]
        node_a = next(e for e in self.elements if e['type'] == 'node' and e['id'] == prior['nodes'][0])
        node_b = next(e for e in self.elements if e['type'] == 'node' and e['id'] == second['nodes'][0])
        node_b.update(lat=node_a['lat'], lon=node_a['lon'])  # Same coordinates, distinct source identity.
        first['nodes'].append(first['nodes'][0])
        a, b = self.compile()['roads'][:2]
        self.assertEqual(a['gradeContextSourceIds'], ['way/' + str(prior['id'])])
        self.assertEqual(b['gradeContextSourceIds'], [])
        self.assertEqual(len(a['sharedSourceNodes']), 1)  # Repeated closing node counted once.
        self.assertIn('source-closed-way-not-an-inferred-island', a['reviewFlags'])
        self.assertEqual(a['nodeIds'], first['nodes'])
        self.assertIs(a['pavement'], False)
        self.assertEqual(b['sharedSourceNodes'], [])

    def test_missing_extra_duplicate_reordered_and_wrong_historical_selection(self):
        changes = [lambda: self.plan['roadIds'].pop(),
                   lambda: self.plan['roadIds'].append(self.plan['roadIds'][0]),
                   lambda: self.plan['roadIds'].reverse(),
                   lambda: self.previous[0]['roadIds'].pop(),
                   lambda: self.previous[0]['roadIds'].append(self.previous[0]['roadIds'][0]),
                   lambda: self.previous.reverse(),
                   lambda: self.previous[0]['roadIds'].append(self.plan['roadIds'][0]),
                   lambda: self.previous[0].update(originLatLon=[-1.3, 36.8]),
                   lambda: self.previous[0].update(city='nairobi'),
                   lambda: self.plan.update(expectedEarlierWayCount=850),
                   lambda: self.way()['tags'].update(highway='unclassified')]
        for change in changes:
            with self.subTest(change=changes.index(change)):
                self.setUp()
                change()
                with self.assertRaises(ValueError):
                    self.compile()

    def test_source_integrity_and_policy_fail_closed(self):
        for change in [lambda: self.elements.pop(0),
                       lambda: self.elements.append(copy.deepcopy(self.elements[0])),
                       lambda: self.elements[0].update(lat=-1.3064),
                       lambda: self.way()['tags'].update(access=123),
                       lambda: self.plan.update(pavement=True),
                       lambda: self.plan.update(publicAccessVerified=True),
                       lambda: self.plan.update(navigationReady=True),
                       lambda: self.plan.update(schemaVersion=True),
                       lambda: self.plan.update(originLatLon=[-1.3, 36.8]),
                       lambda: self.plan['sectorCuts'].update(eastM=[-500, 0])]:
            self.setUp()
            change()
            with self.assertRaises(ValueError):
                self.compile()
        self.setUp()
        raw = self.raw()
        with self.assertRaises(ValueError):
            compile_remaining(raw + b' ', self.plan, self.source, self.local, self.previous)
        self.plan['expectedHighwayCounts']['service'] += 1
        with self.assertRaises(ValueError):
            compile_remaining(raw, self.plan, self.source, self.local, self.previous)
        self.raw()
        self.previous[0]['sourceSha256'] = 'not-the-source'
        with self.assertRaises(ValueError):
            compile_remaining(raw, self.plan, self.source, self.local, self.previous)

    def test_markdown_raw_tag_markup_is_not_interpreted(self):
        self.way()['tags']['name'] = '<script>bad</script>|fake\nrow`![image](https://example.invalid/a)'
        audit = self.compile()
        text = markdown(audit)
        self.assertNotIn('<script>', text)
        self.assertIn('&lt;script&gt;', text)
        self.assertIn('&#124;fake row&#96;', text)
        self.assertNotIn('![image]', text)
        self.assertIn('&#33;&#91;image&#93;', text)
        self.assertEqual(sum(line.startswith('| way/') for line in text.splitlines()), 320)
        self.assertIn('REFERENCE ONLY', text)

    def test_optional_pinned_raw_exact_reproduction_and_existing_runtime_accounting(self):
        path = ROOT / 'data/raw/mombasa-mirror.json'
        if not path.exists():
            self.skipTest('Pinned raw acquired separately; all synthetic contracts still run')
        raw = path.read_bytes()
        previous = [read(name) for name in ('construction', 'island', 'local', 'connections', 'neighborhoods')]
        audit = compile_remaining(raw, read('remaining'), read('mirror'), read('local'), previous)
        self.assertEqual(audit['summary']['remainingClasses'], {
            'service': 276, 'trunk_link': 16, 'secondary_link': 15, 'tertiary_link': 13})
        self.assertEqual(audit['summary']['byClass']['service']['accessStatus'], {
            'no-access-tags': 255, 'restrictive-tags-unverified': 21})
        self.assertAlmostEqual(audit['summary']['lengthM'], 31651.28364744309, places=7)
        records = {e['id']: e for e in json.loads(raw)['elements'] if e['type'] == 'way'}
        for r in audit['roads']:
            original = records[int(r['sourceId'][4:])]
            self.assertEqual(r['nodeIds'], original['nodes'])
            self.assertEqual(r['tags'], original['tags'])
        world_path = ROOT / 'data/generated/mombasa_source_draft.json'
        if world_path.exists():
            world = json.loads(world_path.read_text())
            runtime_ids = {l['source']['wayId'] for l in world['lanes']}
            self.assertEqual(len(runtime_ids), 1119)
            missing = [e for e in records.values() if 'highway' in e.get('tags', {}) and e['id'] not in runtime_ids]
            self.assertEqual(Counter((e['tags']['highway'], e['tags'].get('access')) for e in missing),
                             Counter({('service', 'private'): 16, ('path', None): 16,
                                      ('footway', None): 16, ('steps', None): 2, ('pedestrian', None): 2}))
            # Existing runtime inclusion is observed, not endorsed as legal/current access.
            self.assertEqual(sum(int(r['sourceId'][4:]) in runtime_ids for r in audit['roads']), 304)


if __name__ == '__main__':
    unittest.main()
