#!/usr/bin/env python3
"""Audit retained Nairobi upload grade-deferred ways. Camera evidence only, no bridge geometry."""
import argparse
import json
from pathlib import Path
from build_nakuru_road_review import build_review

ROOT = Path(__file__).resolve().parents[1]


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--catalog', type=Path, default=ROOT/'data/generated/nairobi_upload_source.sqlite')
    p.add_argument('--receipt', type=Path, default=ROOT/'data/sources/nairobi_upload.json')
    p.add_argument('--output', type=Path, default=ROOT/'data/sources/nairobi_road_review.json')
    p.add_argument('--check', action='store_true')
    a = p.parse_args()
    data = build_review(a.catalog, json.loads(a.receipt.read_text()), city='nairobi')
    if a.check:
        if json.loads(a.output.read_text()) != data:
            raise ValueError('Nairobi road review differs from pinned source')
    else:
        a.output.parent.mkdir(parents=True, exist_ok=True)
        a.output.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({'verified': True, **data['counts'], 'geometryAdded': False}))


if __name__ == '__main__':
    main()
