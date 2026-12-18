"""Compare all available passes above the florist with the emitted church mesh."""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np

root = Path(sys.argv[1])
check = Path(__file__).with_name('reformed_front64_test.mjs')
results = []
for path in sorted(root.glob('*/t_-5_-1.npz'),key=lambda f:int(f.parent.name)):
    if not (path.parent/'done').is_file():
        continue
    with np.load(path,allow_pickle=False) as t:
        x,y,z = t['p'].T
        r,g,b = t['rgb'].T
        k = (x>=-372)&(x<=-352)&(z>=-40)&(z<=-25)&(y>8)
        k &= ~((g>1.08*r)&(g>1.10*b))
        if k.any():
            results.append((int(path.parent.name),t['p'][k].tolist()))
subprocess.run(['node',str(check),'--independent'],input=json.dumps(results),text=True,check=True)
