// node scripts/nalezy68/plans.mjs OUT.json — plans and heights of the buildings as the game draws them (input of ground_imprint.py).
import {writeFileSync} from 'node:fs';
import {prepare} from './prep.mjs';
const {models}=prepare();
writeFileSync(process.argv[2],JSON.stringify(models.filter(b=>b.p?.length>2).map(b=>({i:b.i,p:b.p.map(q=>[+q[0].toFixed(2),+q[1].toFixed(2)]),h:+((b.h??0)+(b.surveyRidge&&b.surveyRidge>b.h?b.surveyRidge-b.h:0)).toFixed(2)}))));
console.log(models.length);
