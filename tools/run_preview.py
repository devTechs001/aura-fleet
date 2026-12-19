#!/usr/bin/env python3
"""Rebuild and run the preview after a clean/snapshot restore; fail visibly, never fake a city."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

ROOT=Path(__file__).resolve().parents[1]


def needs_nairobi(env):
    """Retired small Nairobi CBD draft is never needed by the active launcher."""
    if env.get('AURA_WORLD','') not in ('','nairobi','none'):
        raise ValueError('Retired world selection: omit AURA_WORLD for map-independent vehicle tools or use AURA_WORLD_FILE with a georeferenced source-city build.')
    return False


def source_inputs(root):
    manifest=json.loads((root/'data/sources/nairobi_landmarks.json').read_text())
    return [root/'data/raw/nairobi-cbd-mirror.json']+[root/'data/raw/nairobi-landmarks'/s['filename'] for s in manifest['files']]


def prepare(root=ROOT, *, offline=False, jobs=4, env=None, run=subprocess.run):
    root=Path(root);env=dict(os.environ if env is None else env)
    needs_nairobi(env)
    def command(args):
        print('[preview] '+ ' '.join(map(str,args)),flush=True)
        run(list(map(str,args)),cwd=root,env=env,check=True)
    cache=root/'.cache/preview-tools'
    cmake=shutil.which('cmake',path=env.get('PATH'))
    if not cmake:
        cached=cache/'bin/cmake'
        if not cached.exists():
            if offline:raise ValueError('CMake missing in offline mode; install CMake first.')
            command([sys.executable,'-m','pip','install','--target',cache,'cmake','ninja'])
        env['PYTHONPATH']=str(cache)+os.pathsep+env.get('PYTHONPATH','')
        env['PATH']=str(cache/'bin')+os.pathsep+env.get('PATH','')
        cmake=str(cached)
    # Always let CMake perform an incremental dependency check, including C++,
    # headers and CMakeLists changes. HTML mtime alone is not a build dependency.
    config=[cmake,'-S','.', '-B','build','-DCMAKE_BUILD_TYPE=Release']
    if not (root/'build/CMakeCache.txt').exists() and shutil.which('ninja',path=env.get('PATH')):
        config+=['-G','Ninja','-DCMAKE_MAKE_PROGRAM='+shutil.which('ninja',path=env.get('PATH'))]
    command(config)
    command([cmake,'--build','build','--target','aura_web_preview','-j',jobs])
    # UI bundle (phase B2): rebuild the Preact panels when the npm toolchain
    # is available. The committed bundle keeps the /ui-bundle.js route working
    # without node_modules (snapshot-restored sandboxes, offline boots).
    pkg=root/'package.json'
    if pkg.exists():
        npm=shutil.which('npm',path=env.get('PATH'))
        dist=root/'tools/ui/dist/ui-bundle.js'
        src=root/'tools/ui/src'
        if npm is None or offline:
            if not dist.exists():
                raise ValueError('UI bundle missing and npm unavailable; run npm ci && npm run build.')
        else:
            try:
                if not (root/'node_modules/.bin/vite').exists():
                    command([npm,'ci','--no-audit','--no-fund'])
                newest=max(p.stat().st_mtime for p in src.rglob('*') if p.is_file())
                if not dist.exists() or newest>dist.stat().st_mtime:
                    command([npm,'run','build'])
            except subprocess.CalledProcessError:
                if not dist.exists():
                    raise
                print('[preview] UI bundle rebuild failed; serving the committed bundle.',flush=True)
    return env


def prepare_cities(root=ROOT, *, offline=False, env=None, run=subprocess.run,
                   nairobi_prepared=False):
    """Restore the two pinned source drafts and publish the /cities index.

    Never silently substitute a synthetic map for missing or corrupt inputs.
    """
    root=Path(root);env=dict(os.environ if env is None else env)
    if env.get('AURA_WORLD','nairobi') not in ('','nairobi'):
        raise ValueError('Retired world selection: use Nairobi or AURA_WORLD_FILE with a current source-city build.')
    def command(args):
        print('[preview] '+ ' '.join(map(str,args)),flush=True)
        run(list(map(str,args)),cwd=root,env=env,check=True)
    if not nairobi_prepared:
        missing=any(not p.exists() for p in source_inputs(root))
        if missing and offline:
            raise ValueError('Pinned Nairobi city inputs missing in offline mode.')
        command([sys.executable,'tools/acquire_nairobi_draft.py']+(['--fetch'] if missing else []))
    missing=not (root/'data/raw/mombasa-mirror.json').exists()
    if missing and offline:
        raise ValueError('Pinned Mombasa city input missing in offline mode.')
    command([sys.executable,'tools/acquire_mombasa_draft.py']+(['--fetch'] if missing else []))
    command([sys.executable,'tools/build_city_network.py'])
    command([sys.executable,'tools/build_nairobi_roadwork.py'])
    command([sys.executable,'tools/build_nairobi_public_realm.py'])
    # Separate source study; uses two already-verified landmark inputs, never the drive graph.
    command([sys.executable,'tools/build_nairobi_south_study.py'])
    missing=any(not (root/'data/raw/major_roads'/name).exists() for name in ('roads_major.geojson','protected_areas.geojson','settlements.geojson'))
    if missing and offline:raise ValueError('Pinned approach context missing in offline mode; run preview once online.')
    command([sys.executable,'tools/build_nairobi_approaches.py']+(['--fetch'] if missing else []))
    command([sys.executable,'tools/build_nairobi_corridor.py'])
    command([sys.executable,'tools/build_nairobi_cbd_stages.py'])
    missing=not (root/'data/raw/nairobi-expansion/runways.csv').exists()
    if missing and offline:raise ValueError('Pinned JKIA runway input missing in offline mode; run preview once online.')
    command([sys.executable,'tools/build_nairobi_landscape.py']+(['--fetch'] if missing else []))
    missing=not (root/'data/raw/thika/waterways.geojson').exists()
    if missing and offline:raise ValueError('Pinned Thika waterway input missing in offline mode; run preview once online.')
    command([sys.executable,'tools/build_thika_side.py']+(['--fetch'] if missing else []))
    command([sys.executable,'tools/build_ordered_roads.py'])
    command([sys.executable,'tools/build_southern_ecosystem.py'])
    # Bind the approximate skeleton back to exact retained source edges; never
    # publish snapped joins or promote endpoint proximity to through-driving.
    command([sys.executable,'tools/extract_corridors.py','--check'])
    command([sys.executable,'tools/audit_city_links.py'])
    command([sys.executable,'tools/build_mombasa_utilities.py'])


def prepare_intercity(root=ROOT, *, offline=False, env=None, run=subprocess.run):
    """Rebuild source-only regional overlays without touching any city pack."""
    root=Path(root);env=dict(os.environ if env is None else env)
    missing=any(not (root/'data/raw/major_roads'/name).is_file() for name in ('roads_major.geojson','settlements.geojson'))
    if missing and offline:
        raise ValueError('Pinned intercity source missing in offline mode; acquire_major_roads.py --fetch first.')
    if missing:
        run([sys.executable,'tools/acquire_major_roads.py','--fetch'],cwd=root,env=env,check=True)
    # Builder verifies hashes even when all source files already exist.
    run([sys.executable,'tools/build_intercity_network.py'],cwd=root,env=env,check=True)


def prepare_source_baseline(root=ROOT, env=None):
    """Fail closed if the canonical full-upload view is absent or mismatched.

    Legacy prepare_cities() is retained for historical offline regression tools;
    the active launcher no longer regenerates guessed/partial city studies.
    """
    root=Path(root);env=dict(os.environ if env is None else env)
    receipt=json.loads((root/'data/sources/nairobi_upload.json').read_text())
    preview=receipt.get('sourcePreview',{})
    directory=Path(env.get('AURA_NAIROBI_MAP_DIR',root/'data/generated/nairobi_upload_models_v1'))
    if not directory.is_absolute():directory=root/directory
    for name,key in [('index.json','manifestFile'),('verification.json','verificationFile')]:
        path=directory/name
        if not path.is_file():raise ValueError('Full Nairobi source view missing. Build the pinned upload; see docs/NAIROBI_FULL_MAP_VIEW.md. No old-city fallback.')
        data=path.read_bytes()
        if {'sha256':hashlib.sha256(data).hexdigest(),'bytes':len(data)}!=preview.get(key):
            raise ValueError('Full Nairobi source preview receipt mismatch; reverify, do not substitute the old city.')
    model=json.loads((directory/'index.json').read_text())
    pin=model.get('sourceReceipt',{})
    if model.get('city',{}).get('id')!='nairobi' or any(pin.get(k)!=receipt.get(k) for k in ['id','commit','compressedSha256','xmlSha256']):
        raise ValueError('Canonical Nairobi source identity mismatch')
    # Re-stage only app code: never change source geometry or quietly rebuild studies.
    catalog=root/'data/generated/nairobi_upload_source.sqlite'
    if catalog.is_file():
        if not (directory/'landscape_features.json').is_file():
            from build_nakuru_landscape import stage_features
            stage_features(catalog,receipt,directory)
        if not (directory/'source_furnishings.json').is_file():
            from build_source_furnishings import stage_furnishings
            stage_furnishings(catalog,receipt,directory)
        if not (directory/'source_road_works.json').is_file():
            from build_source_road_works import stage_road_works
            stage_road_works(catalog,receipt,directory)
        if not (directory/'source_road_furniture.json').is_file():
            from build_source_road_furniture import stage_road_furniture
            stage_road_furniture(catalog,receipt,directory)
        if not (directory/'source_city_polish.json').is_file():
            from build_source_city_polish import stage_polish
            stage_polish(catalog,receipt,directory)
    from build_nakuru_models import stage_viewer_assets
    stage_viewer_assets(directory)
    env.setdefault('AURA_START_VIEW','nairobi-full')
    return env


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    starts=parser.add_mutually_exclusive_group()
    starts.add_argument('--intercity',action='store_true',help='start source-only regional 3D/map routes; no local city model pack required')
    starts.add_argument('--terminal',action='store_true',help='start the authored CBD bus-station driving sandbox; no source-map inputs required')
    parser.add_argument('--offline',action='store_true',help='never download map inputs or build tools')
    parser.add_argument('--prepare-only',action='store_true',help='verify inputs and build, without launching a server')
    parser.add_argument('--jobs',type=int,default=4)
    args=parser.parse_args(argv)
    if not 1<=args.jobs<=32:parser.error('--jobs must be 1..32')
    try:
        env=(dict(os.environ, AURA_START_VIEW="bus-station") if args.terminal else
             dict(os.environ, AURA_START_VIEW="intercity") if args.intercity else prepare_source_baseline())
        if not args.terminal:
            prepare_intercity(offline=args.offline,env=env)
        env=prepare(offline=args.offline,jobs=args.jobs,env=env)
        if not args.prepare_only:
            os.chdir(ROOT)
            os.execve(str(ROOT/'build/aura_web_preview'),['aura_web_preview'],env)
    except (OSError,ValueError,subprocess.CalledProcessError) as exc:
        print('[preview] Setup failed; server was not started: '+str(exc),file=sys.stderr)
        return 1
    return 0


if __name__=='__main__':sys.exit(main())
