import json,base64
from .errors import require
def parse_body(event):
    raw=event.get('body') or '{}'; raw=base64.b64decode(raw) if event.get('isBase64Encoded') else raw.encode(); require(len(raw)<=32768,'VALIDATION','Body too large');
    try: b=json.loads(raw)
    except (ValueError,UnicodeError): require(False,'VALIDATION','Invalid JSON')
    require(isinstance(b,dict),'VALIDATION','Expected JSON object'); return b
