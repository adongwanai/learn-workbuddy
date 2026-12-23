"""Build only the two approved local programs from pinned originals."""
import ast
from hashlib import sha256
from base64 import b64decode

UNITS = {
    's01': (b64decode('nfsnMsgIsGCTC5r1TMAQ9Ms2WEtTBD+e4s1PgqLbVcc=').hex(),
            [(94,107), (111,176), (201,279)], 'ABCDE'),
    's03': (b64decode('TknmFMk3mSo1x5gJBwKTh5r9YRVUdBsolTDqcoiAKgo=').hex(),
            [(20,26), (59,715), (749,863)], 'ABCDEF')
}


def program(out, key):
    digest, ranges, cases = UNITS[key]
    raw = (out/'.tmp/public'/key/'code.py').read_bytes()
    if sha256(raw).hexdigest() != digest:
        raise ValueError('unapproved source for ' + key)
    lines = raw.decode().splitlines(keepends=True)
    src = 'from __future__ import annotations\nimport sys, json\n'
    if key == 's01':
        src += ('from enum import Enum\nfrom dataclasses import dataclass\n'
                'from typing import Any\nfrom types import SimpleNamespace as Block\n')
    src += '\n'.join(''.join(lines[a-1:b]) for a,b in ranges)
    src += '\n' + (out/'lab/pilot'/(key+'.py')).read_text()
    modules = {'__future__','sys','json','copy','re','textwrap','collections.abc','dataclasses','typing','enum','types'}
    for n in ast.walk(ast.parse(src)):
        if ((isinstance(n, ast.Import) and any(a.name not in modules for a in n.names))
            or (isinstance(n, ast.ImportFrom) and (n.level or n.module not in modules))
            or (isinstance(n, ast.Name) and n.id in {'eval','exec','input','open','__import__','compile','globals','os','subprocess','js'})
            or (isinstance(n, ast.Attribute) and n.attr in {'system','popen','modules','__globals__'})):
            raise ValueError('unexpected capability in ' + key)
    return src.encode(), list(cases)
