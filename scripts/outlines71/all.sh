R=/tmp/claude-0/s/895844480482/scratchpad/ag/obrysy;O=$R.out;cd $O;set -e
python3 build71.py;python3 roofs71.py;python3 select71.py;python3 shells71.py
node $R/scripts/outlines71/rast71.mjs $R $O/top2.f32 $O/m3.json $O/per3.json $O/ex3.json|head -3
