#!/usr/bin/env python3
"""Pinned, hash-checked acquisition of the Kenya major-roads corridor source.

Offline by default. The only network use is the explicit ``--fetch`` flag, which
downloads ONE pinned repository tarball (codeload GitHub host) and verifies the
SHA-256 of each embedded file *before* promoting it into ``data/raw/``. No
upstream application code or assets are executed.

This is a CORRIDOR skeleton source (trunk/primary/motorway LineStrings), not a
city street grid or building-footprint extract. It is used by
``extract_corridors.py`` to connect city centres through documented review
towns. See ``data/sources/kenya_major_roads_mirror.json`` for provenance and
limitations.
"""
import argparse
import hashlib
import json
import tarfile
from pathlib import Path
import sys
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'data/sources/kenya_major_roads_mirror.json'
DEFAULT_RAW = ROOT / 'data/raw/major_roads'


def sha256_of(path):
    h = hashlib.sha256()
    with open(path, 'rb') as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def verify_local(raw_dir, manifest=MANIFEST):
    spec = json.loads(Path(manifest).read_text())
    results = {}
    for name, meta in spec['files'].items():
        src = Path(raw_dir) / name
        if not src.exists():
            results[name] = ('missing', None)
            continue
        actual = sha256_of(src)
        ok = actual == meta['sha256']
        results[name] = ('ok' if ok else 'mismatch', actual)
    return spec, results


def build(raw_dir, manifest=MANIFEST):
    spec = json.loads(Path(manifest).read_text())
    raw_dir = Path(raw_dir)
    raw_dir.mkdir(parents=True, exist_ok=True)
    # Download the single pinned tarball.
    tarball = raw_dir / 'angani-geo-data.tar.gz'
    req = urllib.request.Request(spec['tarballUrl'], headers={'User-Agent': 'AuraFleet-world-tools'})
    with urllib.request.urlopen(req, timeout=120) as resp:
        tarball.write_bytes(resp.read())
    inner = spec['innerDir']
    ok = True
    with tarfile.open(tarball) as tar:
        for name, meta in spec['files'].items():
            member = f'{inner}/{name}'
            if member not in tar.getnames():
                raise ValueError(f'expected member {member} absent from tarball')
            extracted = tar.extractfile(member)
            if extracted is None:
                raise ValueError(f'could not read {member}')
            data = extracted.read()
            # Verify BEFORE replacing any local input.
            if hashlib.sha256(data).hexdigest() != meta['sha256']:
                raise ValueError(f'SHA-256 mismatch for {name}; input not written')
            (raw_dir / name).write_bytes(data)
    tarball.unlink(missing_ok=True)
    spec, results = verify_local(raw_dir, manifest)
    return results


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--fetch', action='store_true', help='download the pinned tarball and verify')
    p.add_argument('--raw-dir', type=Path, default=DEFAULT_RAW)
    a = p.parse_args()
    try:
        if a.fetch:
            results = build(a.raw_dir)
        else:
            spec, results = verify_local(a.raw_dir)
        for name, (state, actual) in results.items():
            print(f'{name}: {state}' + (f' ({actual})' if actual else ''))
        if any(state != 'ok' for state, _ in results.values()):
            p.exit(2, 'major-roads source incomplete or hash mismatch; run with --fetch\n')
    except (OSError, ValueError, KeyError, TypeError) as exc:
        p.exit(2, f'Major-roads acquisition failed: {exc}\n')


if __name__ == '__main__':
    sys.exit(main())
