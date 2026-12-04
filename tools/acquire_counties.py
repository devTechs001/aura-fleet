#!/usr/bin/env python3
"""Acquire pinned OSM county data, offline unless --fetch is explicit.

Never execute upstream code. Verify ALL selected tar members before replacing
ANY local inputs. Paths in the versioned manifest are constrained to JSON files.
"""
import argparse
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import tarfile
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'data/sources/kenya_counties_mirror.json'
RAW = ROOT / 'data/raw/counties'


def safe_name(name):
    p = PurePosixPath(name)
    if p.is_absolute() or '..' in p.parts or '\\' in name or p.suffix != '.json':
        raise ValueError('Unsafe manifest path')
    return name


def verified(raw=RAW, manifest=MANIFEST):
    spec = json.loads(Path(manifest).read_text())
    for name, meta in spec['files'].items():
        data = (Path(raw) / safe_name(name)).read_bytes()
        if len(data) != meta['size'] or hashlib.sha256(data).hexdigest() != meta['sha256']:
            raise ValueError(f'County source pin mismatch: {name}')
    return spec


def promote_archive(archive, raw=RAW, manifest=MANIFEST):
    spec = json.loads(Path(manifest).read_text())
    staged = {}
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
        for name, meta in spec['files'].items():
            safe_name(name)
            if meta['size'] > 16 * 1024 * 1024:
                raise ValueError('Member over size budget')
            member = tar.getmember(spec['innerDir'] + '/' + name)
            if not member.isfile() or member.size != meta['size']:
                raise ValueError(f'Invalid archive member: {name}')
            data = tar.extractfile(member).read()
            if hashlib.sha256(data).hexdigest() != meta['sha256']:
                raise ValueError(f'County source pin mismatch: {name}')
            staged[name] = data
    for name, data in staged.items():
        target = Path(raw) / name
        target.parent.mkdir(parents=True, exist_ok=True)
        tmp = target.with_suffix('.json.tmp')
        tmp.write_bytes(data)
        tmp.replace(target)
    return verified(raw, manifest)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--fetch', action='store_true')
    ap.add_argument('--raw', type=Path, default=RAW)
    args = ap.parse_args()
    try:
        if args.fetch:
            spec = json.loads(MANIFEST.read_text())
            req = urllib.request.Request(spec['tarballUrl'], headers={'User-Agent': 'AuraFleet-data-tools'})
            with urllib.request.urlopen(req, timeout=120) as response:
                archive = response.read(32 * 1024 * 1024 + 1)
            if len(archive) > 32 * 1024 * 1024:
                raise ValueError('Archive over size budget')
            spec = promote_archive(archive, args.raw)
        else:
            spec = verified(args.raw)
        print(f"Verified {len(spec['files'])} pinned county inputs ({spec['commit']})")
    except (OSError, ValueError, KeyError, tarfile.TarError) as exc:
        ap.exit(2, f'County acquisition failed: {exc}\n')


if __name__ == '__main__':
    main()
