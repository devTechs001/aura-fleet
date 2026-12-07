"""Self-contained corridor evidence review; never draws a gap connector."""
import json
from pathlib import Path


def write_review(report, output):
    payload = json.dumps(report, ensure_ascii=False, allow_nan=False).replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')
    template = Path(__file__).with_name('city_links.html').read_text()
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    tmp = output.with_suffix('.html.tmp')
    tmp.write_text(template.replace('AUDIT_PAYLOAD', payload))
    tmp.replace(output)
