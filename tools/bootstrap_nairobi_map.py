#!/usr/bin/env python3
"""Deterministic, checksum-verified bootstrap for the 698-tile Nairobi real-map pack.

Closes BF-1 on fresh clones / sandboxes without storing 300+ MB generated artifacts in Git:
  1. Downloads nairobi.osm.gz from pinned devTechs001/maps-data commit via codeload.github.com
     and verifies exact SHA-256 + byte size against data/sources/nairobi_upload.json.
  2. Installs Three.js 0.180.0 into .cache/natural-view if not yet cached.
  3. Builds or verifies data/generated/nairobi_upload_source.sqlite and
     data/generated/nairobi_upload_models_v1 (698 tiles + source_road_works.json +
     source_road_furniture.json + source_city_polish.json).
"""
import argparse
import hashlib
import json
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def file_digest(path: Path) -> dict:
    h = hashlib.sha256()
    size = 0
    with path.open('rb') as f:
        while chunk := f.read(1 << 20):
            h.update(chunk)
            size += len(chunk)
    return {'sha256': h.hexdigest(), 'bytes': size}


def ensure_nairobi_archive(receipt: dict, raw_path: Path) -> Path:
    expected = {'sha256': receipt['compressedSha256'], 'bytes': receipt['inputBytes']}
    if raw_path.is_file() and file_digest(raw_path) == expected:
        print(f'[bootstrap] Verified cached {raw_path.relative_to(ROOT)}', flush=True)
        return raw_path

    repo = receipt['repository']
    commit = receipt['commit']
    target_member = receipt['path']
    url = f'https://codeload.github.com/{repo}/tar.gz/{commit}'
    print(f'[bootstrap] Fetching {target_member} from {url} ...', flush=True)

    raw_path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=raw_path.parent, prefix='.nairobi-tar.', delete=False) as tmp_tar:
        tar_path = Path(tmp_tar.name)
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'AuraFleet-MapBootstrap/1.0'})
        with urllib.request.urlopen(req, timeout=180) as resp, tar_path.open('wb') as out:
            shutil.copyfileobj(resp, out, length=1 << 20)

        extracted = False
        with tarfile.open(tar_path, 'r:gz') as tf:
            for member in tf:
                if member.isfile() and (member.name == target_member or member.name.endswith('/' + target_member)):
                    src = tf.extractfile(member)
                    if src is None:
                        continue
                    with tempfile.NamedTemporaryFile(dir=raw_path.parent, prefix='.nairobi-osm.', delete=False) as tmp_out:
                        stage_path = Path(tmp_out.name)
                        shutil.copyfileobj(src, tmp_out, length=1 << 20)
                    if file_digest(stage_path) != expected:
                        stage_path.unlink(missing_ok=True)
                        raise ValueError('Downloaded nairobi.osm.gz SHA-256 mismatch against pinned receipt')
                    stage_path.replace(raw_path)
                    extracted = True
                    break
        if not extracted:
            raise FileNotFoundError(f'{target_member} not found in {url}')
    finally:
        tar_path.unlink(missing_ok=True)

    print(f'[bootstrap] Verified {raw_path.relative_to(ROOT)} ({expected["bytes"]} bytes)', flush=True)
    return raw_path


def ensure_three_0180(cache_dir: Path) -> Path:
    three_dir = cache_dir / 'node_modules/three'
    pkg_json = three_dir / 'package.json'
    if pkg_json.is_file():
        pkg = json.loads(pkg_json.read_text(encoding='utf-8'))
        if pkg.get('name') == 'three' and pkg.get('version') == '0.180.0':
            return three_dir
    npm = shutil.which('npm')
    if not npm:
        raise RuntimeError('npm is required to stage three@0.180.0 for tile builder')
    cache_dir.mkdir(parents=True, exist_ok=True)
    print('[bootstrap] Installing three@0.180.0 in .cache/natural-view ...', flush=True)
    subprocess.run(
        [npm, 'install', '--prefix', str(cache_dir), '--no-audit', '--no-fund', '--no-save', 'three@0.180.0'],
        check=True,
    )
    return three_dir


def bootstrap(*, check_only: bool = False) -> dict:
    sys.path.insert(0, str(ROOT / 'tools'))
    import build_nairobi_source_view

    receipt_path = ROOT / 'data/sources/nairobi_upload.json'
    receipt = json.loads(receipt_path.read_text(encoding='utf-8'))
    raw_path = ROOT / 'data/raw/nairobi-upload/nairobi.osm.gz'
    catalog_path = ROOT / 'data/generated/nairobi_upload_source.sqlite'
    output_dir = ROOT / 'data/generated/nairobi_upload_models_v1'
    cache_dir = ROOT / '.cache/natural-view'

    if check_only:
        if not (output_dir / 'index.json').is_file():
            raise FileNotFoundError('nairobi_upload_models_v1 is not built yet; omit --check-only to build')
        three_dir = ensure_three_0180(cache_dir)
        return build_nairobi_source_view.run(raw_path, output_dir, catalog_path, receipt_path, three_dir, check=True)

    if (output_dir / 'index.json').is_file() and catalog_path.is_file():
        print('[bootstrap] Existing pack found; verifying and restaging road-works sidecars...', flush=True)
        three_dir = ensure_three_0180(cache_dir)
        return build_nairobi_source_view.run(raw_path, output_dir, catalog_path, receipt_path, three_dir, check=True)

    ensure_nairobi_archive(receipt, raw_path)
    three_dir = ensure_three_0180(cache_dir)
    print('[bootstrap] Building verified 698-tile Nairobi real-map pack & road-works sidecars...', flush=True)
    return build_nairobi_source_view.run(raw_path, output_dir, catalog_path, receipt_path, three_dir, check=False)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check-only', action='store_true', help='Verify existing pack without downloading')
    args = parser.parse_args()
    summary = bootstrap(check_only=args.check_only)
    print(json.dumps({
        'ok': True,
        'roadWorks': summary.get('roadWorks'),
    }, indent=2))


if __name__ == '__main__':
    main()
