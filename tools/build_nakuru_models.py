#!/usr/bin/env python3
"""Compile inspect-only 3D massing from verified source cells, NOT routing worlds."""
import argparse
from collections import Counter
from copy import deepcopy
import hashlib
import json
import math
from pathlib import Path
import re
import shutil
import tempfile
import os

from import_osm_world import LocalFrame, building_from_feature
from partition_osm_cells import RADIUS_M, _pinned_source, file_digest, verify_pack

ROOT = Path(__file__).resolve().parents[1]
CITY_PROFILES = {
    'nakuru': {'id': 'nakuru', 'name': 'Nakuru',
               'views': [{'label': 'CBD view', 'latLon': [-0.2831, 36.0699]},
                         {'label': 'South view', 'latLon': [-0.3031, 36.08]}]},
    'eldoret': {'id': 'eldoret', 'name': 'Eldoret',
                'views': [{'label': 'Central view', 'latLon': [0.5143, 35.2698]},
                          {'label': 'South view', 'latLon': [0.4943, 35.2698]}]},
    'kisumu': {'id': 'kisumu', 'name': 'Kisumu',
               'views': [{'label': 'Central view', 'latLon': [-0.1022, 34.7617]},
                         {'label': 'Frame origin', 'latLon': [-0.0917, 34.768]}]},
}


def stage_viewer_assets(stage):
    """Content-address application modules so old city tabs cannot mix builds.

    Keep the unversioned aliases for old links; new HTML never imports them.
    Geometry/index digests remain unchanged by this presentation-only staging.
    """
    stage = Path(stage)
    material = ROOT/'tools/source_city_materials.mjs'
    material_name = f"source_city_materials.{file_digest(material)['sha256'][:20]}.mjs"
    shutil.copyfile(material, stage/material_name)
    script = (ROOT/'tools/nakuru_models.js').read_text(encoding='utf-8')
    if script.count("'./source_city_materials.mjs'") != 1:
        raise ValueError('viewer material import must be versioned exactly once')
    script = script.replace("'./source_city_materials.mjs'", f"'./{material_name}'")
    appearance = ROOT/'tools/city_appearance.js'
    appearance_name = f"city_appearance.{file_digest(appearance)['sha256'][:20]}.js"
    shutil.copyfile(appearance, stage/appearance_name)
    if script.count("'./city_appearance.js'") != 1:
        raise ValueError('viewer appearance import must be versioned exactly once')
    script = script.replace("'./city_appearance.js'", f"'./{appearance_name}'")
    furniture_asset = ROOT/'tools/source_road_furniture.mjs'
    furniture_module = None
    if furniture_asset.is_file() and "'./source_road_furniture.mjs'" in script:
        furniture_module = f"source_road_furniture.{file_digest(furniture_asset)['sha256'][:20]}.mjs"
        shutil.copyfile(furniture_asset, stage/furniture_module)
        shutil.copyfile(furniture_asset, stage/furniture_asset.name)
        script = script.replace("'./source_road_furniture.mjs'", f"'./{furniture_module}'")
    details = ROOT/'tools/source_map_details.mjs'
    detail_script = details.read_text(encoding='utf-8')
    if detail_script.count("'./source_city_materials.mjs'") != 1:
        raise ValueError('details material import must be versioned exactly once')
    detail_script = detail_script.replace("'./source_city_materials.mjs'", f"'./{material_name}'")
    if furniture_module:
        detail_script = detail_script.replace("'./source_road_furniture.mjs'", f"'./{furniture_module}'")
    details_name = f"source_map_details.{hashlib.sha256(detail_script.encode('utf-8')).hexdigest()[:20]}.mjs"
    (stage/details_name).write_text(detail_script, encoding='utf-8')
    if script.count("'./source_map_details.mjs'") != 1:
        raise ValueError('viewer details import must be versioned exactly once')
    script = script.replace("'./source_map_details.mjs'", f"'./{details_name}'")
    extras = {}
    if furniture_module:
        extras['source_road_furniture'] = furniture_module
    # The polish module owns a small independent CBD renderer. Version the
    # rewritten dependency bytes too, not just its entry import in the viewer.
    polish_dependencies = {}
    for dep in ('source_cbd_landmarks', 'source_corridor_landmarks', 'source_thika_landmarks', 'source_city_surface'):
        asset = ROOT/'tools'/(dep+'.mjs')
        versioned = f"{dep}.{file_digest(asset)['sha256'][:20]}.mjs"
        shutil.copyfile(asset, stage/versioned)
        shutil.copyfile(asset, stage/asset.name)
        extras[dep] = versioned
        polish_dependencies[dep] = versioned
    for name, suffix in [('source_city_polish', '.mjs'), ('source_atmosphere', '.mjs'), ('source_waterways', '.mjs'), ('source_road_construction', '.mjs'), ('source_landscape', '.mjs'), ('source_city_views', '.mjs')]:
        asset = ROOT/'tools'/(name+suffix)
        versioned = f"{name}.{file_digest(asset)['sha256'][:20]}{suffix}"
        if script.count(f"'./{name}{suffix}'") != 1:
            raise ValueError(f'{name} import must be versioned exactly once')
        if name == 'source_city_polish':
            module = asset.read_text(encoding='utf-8')
            for dep, url in polish_dependencies.items():
                module = module.replace(f"'./{dep}.mjs'", f"'./{url}'")
            versioned = f"{name}.{hashlib.sha256(module.encode('utf-8')).hexdigest()[:20]}{suffix}"
            (stage/versioned).write_text(module, encoding='utf-8')
        else:
            shutil.copyfile(asset, stage/versioned)
        shutil.copyfile(asset, stage/(name+suffix))
        script = script.replace(f"'./{name}{suffix}'", f"'./{versioned}'")
        extras[name] = versioned
    road_works_asset = ROOT/'tools/source_road_works.mjs'
    if road_works_asset.is_file() and "'./source_road_works.mjs'" in script:
        if script.count("'./source_road_works.mjs'") != 1:
            raise ValueError('source_road_works import must be versioned exactly once')
        rw_script = road_works_asset.read_text(encoding='utf-8')
        rw_script = rw_script.replace("'./source_city_materials.mjs'", f"'./{material_name}'")
        rw_script = rw_script.replace("'./source_city_views.mjs'", f"'./{extras['source_city_views']}'")
        rw_script = rw_script.replace("'./source_waterways.mjs'", f"'./{extras['source_waterways']}'")
        rw_name = f"source_road_works.{hashlib.sha256(rw_script.encode('utf-8')).hexdigest()[:20]}.mjs"
        (stage/rw_name).write_text(rw_script, encoding='utf-8')
        script = script.replace("'./source_road_works.mjs'", f"'./{rw_name}'")
        extras['source_road_works'] = rw_name
    evidence = ROOT/'data/sources/nairobi_authority_evidence.json'
    evidence_name = f"nairobi_authority_evidence.{file_digest(evidence)['sha256'][:20]}.json"
    if script.count("'./nairobi_authority_evidence.json'") != 1:
        raise ValueError('authority evidence URL must be versioned exactly once')
    shutil.copyfile(evidence, stage/evidence_name)
    script = script.replace("'./nairobi_authority_evidence.json'", f"'./{evidence_name}'")
    extras['authorityEvidence'] = evidence_name
    for city_id, source_name in (('nairobi', 'nairobi_road_construction_index.json'), ('kisumu', 'kisumu_road_construction_index.json')):
        construction = ROOT/'data/sources'/source_name
        if not construction.is_file():
            if city_id == 'nairobi':
                raise FileNotFoundError(construction)
            continue
        construction_name = f"{source_name[:-5]}.{file_digest(construction)['sha256'][:20]}.json"
        if script.count(f"'./{source_name}'") != 1:
            raise ValueError(f'{source_name} URL must be versioned exactly once')
        shutil.copyfile(construction, stage/construction_name)
        shutil.copyfile(construction, stage/source_name)
        script = script.replace(f"'./{source_name}'", f"'./{construction_name}'")
        extras['constructionReview' if city_id == 'nairobi' else f'{city_id}ConstructionReview'] = construction_name
    for city_id in ('nairobi', 'nakuru', 'eldoret', 'kisumu', 'kakamega', 'mombasa'):
        grade_review = ROOT/f'data/sources/{city_id}_road_review.json'
        if grade_review.is_file():
            grade_name = f"{city_id}_road_review.{file_digest(grade_review)['sha256'][:20]}.json"
            if script.count(f"'./{city_id}_road_review.json'") != 1:
                raise ValueError(f'{city_id}_road_review.json URL must be versioned exactly once')
            shutil.copyfile(grade_review, stage/grade_name)
            shutil.copyfile(grade_review, stage/f'{city_id}_road_review.json')
            script = script.replace(f"'./{city_id}_road_review.json'", f"'./{grade_name}'")
            extras[city_id+'RoadReview'] = grade_name
    if (stage/'index.json').is_file():
        from build_source_road_index import stage_index
        road_index_name = stage_index(stage)
        script = script.replace("'./source_road_index.json'", f"'./{road_index_name}'")
        extras['roadIndex'] = road_index_name
    landscape = stage/'landscape_features.json'
    if landscape.is_file():
        landscape_name = f"landscape_features.{file_digest(landscape)['sha256'][:20]}.json"
        shutil.copyfile(landscape, stage/landscape_name)
        script = script.replace("'./landscape_features.json'", f"'./{landscape_name}'")
        extras['landscape'] = landscape_name
    furnishings = stage/'source_furnishings.json'
    if furnishings.is_file():
        furnishings_name = f"source_furnishings.{file_digest(furnishings)['sha256'][:20]}.json"
        shutil.copyfile(furnishings, stage/furnishings_name)
        script = script.replace("'./source_furnishings.json'", f"'./{furnishings_name}'")
        extras['furnishings'] = furnishings_name
    road_works = stage/'source_road_works.json'
    if road_works.is_file():
        road_works_name = f"source_road_works.{file_digest(road_works)['sha256'][:20]}.json"
        shutil.copyfile(road_works, stage/road_works_name)
        script = script.replace("'./source_road_works.json'", f"'./{road_works_name}'")
        extras['roadWorks'] = road_works_name
    road_furniture = stage/'source_road_furniture.json'
    if road_furniture.is_file():
        name = f"source_road_furniture.{file_digest(road_furniture)['sha256'][:20]}.json"
        shutil.copyfile(road_furniture, stage/name)
        script = script.replace("'./source_road_furniture.json'", f"'./{name}'")
        extras['roadFurniture'] = name
    polish = stage/'source_city_polish.json'
    if polish.is_file():
        name = f"source_city_polish.{file_digest(polish)['sha256'][:20]}.json"
        shutil.copyfile(polish, stage/name)
        script = script.replace("'./source_city_polish.json'", f"'./{name}'")
        extras['cityPolish'] = name
    # Hash the final module bytes, including its dependency URL.
    script_name = f"source_city_models.{hashlib.sha256(script.encode('utf-8')).hexdigest()[:20]}.js"
    (stage/script_name).write_text(script, encoding='utf-8')
    page = (ROOT/'tools/nakuru_models.html').read_text(encoding='utf-8')
    if page.count('src="./nakuru_models.js"') != 1:
        raise ValueError('viewer entry module must be versioned exactly once')
    page = page.replace('src="./nakuru_models.js"', f'src="./{script_name}"')
    (stage/'index.html').write_text(page, encoding='utf-8')
    for name in ('nakuru_models.js', 'source_city_materials.mjs', 'city_appearance.js', 'source_map_details.mjs'):
        shutil.copyfile(ROOT/'tools'/name, stage/name)
    return {'script': script_name, 'materials': material_name, 'appearance': appearance_name, 'details': details_name, **extras}


def building_model(way, nodes, relation_members, frame):
    """Use one whole simple source ring, never a cell fragment or relation outer."""
    if way['id'] in relation_members:
        return None, 'relation-member-needs-polygon-assembly'
    points = [list(frame.project(nodes[n]['lat'], nodes[n]['lon'])) for n in way['refs']]
    if any(math.hypot(*p) > RADIUS_M for p in points):
        return None, 'whole-ring-exceeds-local-radius'
    result = building_from_feature({'id': f"way/{way['id']}", 'tags': way['tags'], 'points': points})
    return (result, None) if result else (None, 'open-invalid-or-elevated-ring')


def road_style(tags):
    """Widths/surface appearance are explicitly visualization estimates if absent."""
    match = re.fullmatch(r'\s*(\d+(?:\.\d+)?)\s*(?:m)?\s*', tags.get('width', ''))
    width = float(match[1]) if match else None
    if width is not None and .5 <= width <= 60:
        status = 'source-width-tag-unverified'
    else:
        highway = tags.get('highway', '')
        width = (1.8 if highway in {'path', 'footway', 'steps', 'cycleway'} else
                 4 if highway in {'service', 'track'} else
                 10 if highway in {'trunk', 'primary', 'motorway'} else 6)
        status = 'inferred-visual-width'
    return {'widthM': width, 'widthStatus': status, 'highway': tags.get('highway'),
            'surface': tags.get('surface', 'unknown'), 'name': tags.get('name', '')}


def build(pack, output, three_dir, *, expected_receipt=None, city='nakuru'):
    if city not in CITY_PROFILES:
        raise ValueError('unsupported source city')
    profile = deepcopy(CITY_PROFILES[city])
    pack, output, three_dir = Path(pack), Path(output), Path(three_dir)
    if output.exists() or output.is_symlink():
        raise ValueError('output exists; choose a new directory')
    # No renderer promotion of a pack that has not conserved the source.
    verification = verify_pack(pack)
    index = json.loads((pack/'index.json').read_text())
    if index.get('sourceReceipt') is not None and index['sourceReceipt'].get('id') != f'{city}-bbbike-xml':
        raise ValueError('pack source receipt city mismatch')
    if expected_receipt is not None:
        if expected_receipt.get('id') != f'{city}-bbbike-xml':
            raise ValueError('source receipt city mismatch')
        _pinned_source(index['source'], expected_receipt)
        if index['sourceFrameOriginLatLon'] != expected_receipt['originLatLon']:
            raise ValueError('source frame does not match city receipt')
    package = json.loads((three_dir/'package.json').read_text())
    if package.get('name') != 'three' or package.get('version') != '0.180.0':
        raise ValueError('Three.js 0.180.0 required for reproducible viewer')
    if index['cellSizeM'] != 1000:
        raise ValueError('3D study requires 1000 m source cells for bounded visible detail')
    def catalog(name):
        return {v['id']: v for v in map(json.loads, (pack/name).read_text().splitlines())}
    nodes = catalog('source-nodes.jsonl')
    ways = catalog('source-ways.jsonl')
    relations = catalog('source-relations.jsonl')
    relation_members = {int(m['ref']) for r in relations.values()
                        if r['tags'].get('type') in {'multipolygon', 'building'}
                        for m in r['members'] if m['type'] == 'way'}
    source_frame = LocalFrame(*index['sourceFrameOriginLatLon'])
    tiles = {}
    for c in index['cells']:
        data = json.loads((pack/c['file']).read_text())
        tiles[c['id']] = {'id': c['id'], 'originLatLon': c['originLatLon'],
                          'grid': data['sourceFrameGridIndex'], 'buildings': [], 'roads': []}
    rejected, heights, road_status = Counter(), Counter(), Counter()
    omissions = []
    relation_deferrals = Counter()
    # Relations remain whole in the source pack. Never fill incomplete lakes or
    # independently extrude courtyard rings as standalone solids.
    for relation in relations.values():
        kind = relation['tags'].get('type')
        if kind not in {'multipolygon', 'building'}:
            continue
        missing = sum(int(m['ref']) not in {'node': nodes, 'way': ways, 'relation': relations}[m['type']]
                      for m in relation['members'])
        relation_deferrals[kind] += 1
        omissions.append({'sourceId': f"relation/{relation['id']}", 'relationType': kind,
                          'missingMemberOccurrences': missing,
                          'reason': 'relation-polygon-assembly-not-implemented'})
    for ident, way in sorted(ways.items()):
        tags, refs = way['tags'], way['refs']
        if tags.get('building', 'no') == 'no':
            continue
        if not refs:
            rejected['empty-ring'] += 1
            omissions.append({'sourceId': f'way/{ident}', 'reason': 'empty-ring'})
            continue
        # Whole building ownership at its first source node; never cut a ring.
        point = source_frame.project(nodes[refs[0]]['lat'], nodes[refs[0]]['lon'])
        key = tuple(math.floor(p/1000) for p in point)
        tile = tiles[f'x{key[0]}_y{key[1]}']
        model, reason = building_model(way, nodes, relation_members, LocalFrame(*tile['originLatLon']))
        if model is None:
            rejected[reason] += 1
            omissions.append({'sourceId': f'way/{ident}', 'reason': reason})
        else:
            tile['buildings'].append(model)
            heights[model['heightStatus']] += 1
    for c in index['cells']:
        tile = tiles[c['id']]
        data = json.loads((pack/c['file']).read_text())
        for f in data['wayFragments']:
            tags = ways[f['wayId']]['tags']
            if not tags.get('highway'):
                continue
            # Never draw unknown grade separation as an invented ground junction.
            if (tags.get('bridge', 'no') != 'no' or tags.get('tunnel', 'no') != 'no'
                    or tags.get('layer', '0') not in {'0', ''}):
                omissions.append({'sourceId': f"way/{f['wayId']}",
                                  'startNodeIndex': f['startNodeIndex'],
                                  'reason': 'road-grade-separation-unresolved'})
                road_status['grade-separated-fragments-not-rendered'] += 1
                continue
            tile['roads'].append({'sourceId': f"way/{f['wayId']}",
                                  'startNodeIndex': f['startNodeIndex'],
                                  'endNodeIndex': f['endNodeIndex'],
                                  'nodeIds': f['nodeIds'], 'points': f['pointsM'], **road_style(tags)})
            road_status['rendered-fragments'] += 1
    output.parent.mkdir(parents=True, exist_ok=True)
    stage = Path(tempfile.mkdtemp(prefix=f'.{output.name}.', dir=output.parent))
    try:
        (stage/'tiles').mkdir()
        summaries = []
        for ident, tile in sorted(tiles.items()):
            if not tile['buildings'] and not tile['roads']:
                continue
            name = f'tiles/{ident}.json'
            (stage/name).write_text(json.dumps(tile, separators=(',', ':'), allow_nan=False))
            summaries.append({'id': ident, 'file': name, 'grid': tile['grid'],
                              'originLatLon': tile['originLatLon'],
                              'buildings': len(tile['buildings']), 'roadFragments': len(tile['roads']),
                              **file_digest(stage/name)})
        manifest = {'schemaVersion': 1, 'kind': ('nakuru-source-3d-massing-study' if city == 'nakuru'
                                                        else 'source-city-3d-massing-study'),
                    'city': profile,
                    'sourceFrameOriginLatLon': index['sourceFrameOriginLatLon'],
                    'sourceReceipt': index['sourceReceipt'], 'cellPackIndex': file_digest(pack/'index.json'),
                    'cellVerification': verification, 'tiles': summaries,
                    'buildingModels': sum(heights.values()), 'heightStatuses': dict(heights),
                    'buildingOmissions': dict(rejected), 'roadRendering': dict(road_status),
                    'relationDeferrals': dict(relation_deferrals),
                    'navigationReady': False, 'constructionReady': False,
                    'limitations': ['Whole simple rings only; relation/invalid/elevated buildings logged, not invented.',
                                    'Flat visual ground, generic flat roofs/facades, no terrain or surveyed materials.',
                                    'Estimated widths/unknown surfaces are visualization only; no legal routing.',
                                    'Unresolved grade-separated road fragments remain in the verified source pack.',
                                    'Only nearby tiles loaded for viewing; all compiled tiles remain on disk.']}
        (stage/'index.json').write_text(json.dumps(manifest, indent=2)+'\n')
        (stage/'omissions.json').write_text(json.dumps(omissions, separators=(',', ':'))+'\n')
        stage_viewer_assets(stage)
        (stage/'vendor').mkdir()
        for src, dest in [('build/three.module.js', 'three.module.js'),
                          ('build/three.core.js', 'three.core.js'),
                          ('examples/jsm/controls/OrbitControls.js', 'OrbitControls.js'),
                          ('LICENSE', 'THREE-LICENSE.txt')]:
            shutil.copyfile(three_dir/src, stage/'vendor'/dest)
        if output.exists() or output.is_symlink():
            raise ValueError('output appeared during build; existing output retained')
        os.rename(stage, output)
        return manifest
    finally:
        if stage.exists():
            shutil.rmtree(stage)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--city', choices=sorted(CITY_PROFILES), default='nakuru')
    parser.add_argument('--pack', type=Path)
    parser.add_argument('--output', type=Path)
    parser.add_argument('--three-dir', type=Path, default=ROOT/'.cache/nakuru-3d/node_modules/three')
    args = parser.parse_args()
    receipt = json.loads((ROOT/f'data/sources/{args.city}_bbbike.json').read_text())
    pack = args.pack or ROOT/f'data/generated/{args.city}_model_cells'
    output = args.output or ROOT/f'data/generated/{args.city}_models'
    manifest = build(pack, output, args.three_dir, expected_receipt=receipt, city=args.city)
    print(json.dumps({k: manifest[k] for k in ('buildingModels', 'heightStatuses', 'buildingOmissions', 'roadRendering')}, indent=2))


if __name__ == '__main__':
    main()
