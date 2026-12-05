"""Pinned Airtel-area alignments with explicitly artistic road construction; never infer local joins."""
import copy
from urllib.parse import urlparse
from build_nairobi_approaches import compile_approaches


def compile_airtel_routes(plan, raw, source):
    if plan.get('schemaVersion') != 1:
        raise ValueError('Invalid Airtel trace schema')
    research = plan.get('research', [])
    if not 1 <= len(research) <= 8 or len({r.get('id') for r in research}) != len(research):
        raise ValueError('Invalid bounded research register')
    for r in research:
        url = urlparse(r.get('url', ''))
        if url.scheme != 'https' or not url.netloc or not isinstance(r.get('status'), str) or len(r['status']) < 20:
            raise ValueError('Missing route evidence or precision')
    result = compile_approaches(raw, plan, source, max_features=24,
                                bounds=(36.79, 36.88, -1.35, -1.30))
    # The mirror has no nodes/layers here: never promote the lines to an interchange.
    for r in result['approaches']:
        r['displayStatus'] = 'retained source alignment; constructed display cross-section is artistic; source grade, width and connectivity unknown'
    result.update(research=copy.deepcopy(research), rendering='source-alignments-with-artistic-road-surfaces',
                  connectionPolicy='none-no-inferred-joins', internalCompoundRoads=None,
                  displayAssumptions={'primaryWidthM': 6, 'southernBypassWidthM': 7, 'groundTopM': .12,
                                      'shoulderM': .5, 'edgePaintM': .10,
                                      'status': 'Artistic cross-sections only; source width, grade, lanes and connectivity unknown'})
    return result
