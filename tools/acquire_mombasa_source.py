#!/usr/bin/env python3
"""Stage a deterministic, hash-checked Mombasa .osm.gz archive from the pinned OSM mirror."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import struct
import tempfile
import urllib.request
import zlib

from acquire_mombasa_draft import MANIFEST as MIRROR_MANIFEST, convert_mirror
from partition_osm_cells import file_digest

ROOT = Path(__file__).resolve().parents[1]
XML_RECEIPT = ROOT / 'data/sources/mombasa_mirror_xml.json'


def deterministic_gzip_bytes(payload: bytes) -> bytes:
    """RFC 1952 + RFC 1951 stored-block gzip so compressedSha256 is zlib-version independent."""
    parts = [b'\x1f\x8b\x08\x00\x00\x00\x00\x00\x00\xff']
    if not payload:
        parts.append(b'\x01\x00\x00\xff\xff')
    else:
        step = 65535
        for offset in range(0, len(payload), step):
            chunk = payload[offset:offset + step]
            is_last = 1 if offset + step >= len(payload) else 0
            n = len(chunk)
            parts.append(bytes([is_last]) + struct.pack('<HH', n, n ^ 0xFFFF) + chunk)
    crc = zlib.crc32(payload) & 0xFFFFFFFF
    parts.append(struct.pack('<II', crc, len(payload) & 0xFFFFFFFF))
    return b''.join(parts)


def stage_archive(mirror_input: Path, archive_output: Path, *, fetch: bool = False,
                  mirror_manifest: Path = MIRROR_MANIFEST,
                  xml_receipt_path: Path = XML_RECEIPT) -> dict:
    spec = json.loads(Path(mirror_manifest).read_text())
    mirror_input = Path(mirror_input)
    archive_output = Path(archive_output)
    xml_receipt_path = Path(xml_receipt_path)
    if fetch and not mirror_input.is_file():
        req = urllib.request.Request(
            spec['apiUrl'],
            headers={'Accept': 'application/vnd.github.raw+json', 'User-Agent': 'AuraFleet-world-tools'},
        )
        with urllib.request.urlopen(req, timeout=60) as response:
            fetched = response.read(16 * 1024 * 1024 + 1)
        if hashlib.sha256(fetched).hexdigest() != spec['sha256']:
            raise ValueError('Mombasa mirror download SHA-256 mismatch; input not written')
        mirror_input.parent.mkdir(parents=True, exist_ok=True)
        mirror_input.write_bytes(fetched)
    if not mirror_input.is_file():
        raise FileNotFoundError(f'Mombasa mirror input missing: {mirror_input}')
    raw = mirror_input.read_bytes()
    if hashlib.sha256(raw).hexdigest() != spec['sha256']:
        raise ValueError('Mombasa mirror SHA-256 mismatch')

    with tempfile.TemporaryDirectory() as tmp:
        xml_path = Path(tmp) / 'mombasa.osm'
        counts = convert_mirror(raw, xml_path)
        if dict(counts) != spec['expectedCounts']:
            raise ValueError('Mombasa mirror element counts differ from pinned manifest')
        xml_bytes = xml_path.read_bytes()

    xml_sha256 = hashlib.sha256(xml_bytes).hexdigest()
    gz_bytes = deterministic_gzip_bytes(xml_bytes)
    if gzip.decompress(gz_bytes) != xml_bytes:
        raise ValueError('Deterministic gzip round-trip verification failed')
    compressed_sha256 = hashlib.sha256(gz_bytes).hexdigest()

    if xml_receipt_path.is_file():
        pinned = json.loads(xml_receipt_path.read_text())
        if (pinned.get('id') != 'mombasa-mirror-xml'
                or pinned.get('mirrorSha256') != spec['sha256']
                or pinned.get('xmlSha256') != xml_sha256
                or pinned.get('uncompressedBytes') != len(xml_bytes)
                or pinned.get('compressedSha256') != compressed_sha256
                or pinned.get('inputBytes') != len(gz_bytes)):
            raise ValueError('Mombasa XML archive differs from pinned mombasa_mirror_xml.json receipt')

    archive_output.parent.mkdir(parents=True, exist_ok=True)
    archive_output.write_bytes(gz_bytes)
    if file_digest(archive_output) != {'sha256': compressed_sha256, 'bytes': len(gz_bytes)}:
        raise ValueError('Staged Mombasa archive digest mismatch')
    return {
        'id': 'mombasa-mirror-xml',
        'archive': str(archive_output),
        'compressedSha256': compressed_sha256,
        'inputBytes': len(gz_bytes),
        'xmlSha256': xml_sha256,
        'uncompressedBytes': len(xml_bytes),
        'expectedCounts': dict(counts),
    }


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--fetch', action='store_true')
    p.add_argument('--mirror-input', type=Path, default=ROOT / 'data/raw/mombasa-mirror.json')
    p.add_argument('--output', type=Path, default=ROOT / 'data/raw/mombasa/mombasa.osm.gz')
    a = p.parse_args()
    print(json.dumps(stage_archive(a.mirror_input, a.output, fetch=a.fetch), indent=2))


if __name__ == '__main__':
    main()
