"""Build a small, read-only aggregate of the latest recorded local experiments."""
import json
from pathlib import Path
BASE=Path(__file__).resolve().parents[1]
def get(n): return json.loads((BASE/'research/results'/(n+'.json')).read_text())
b,a=get('before'),get('after')
assert b['checks'].keys()==a['checks'].keys() and all(a['checks'].values())
data=get('metrics')
info={'tests':{key:{k:v for k,v in case.items() if k in ['n','ml','rule']} for key,case in data['tests'].items()},
      'labels':data['labels'],'before':sum(b['checks'].values()),'after':sum(a['checks'].values()),
      'timing':get('latency'),'edge':get('edge')}
for item in info['tests'].values():
    for key in ['ml','rule']: del item[key]['metrics']
(BASE/'dist/study.js').write_text("'use strict';\nconst study="+json.dumps(info,separators=(',',':'))+";\n")
