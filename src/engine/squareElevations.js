import {historicElevation} from './historicFronts.js';
import {squareProfiles} from './squareProfiles.js';
import {squareMesh} from './squareRoofMesh.js';
import west from '../data/namestie-west.json' with {type:'json'};
import east from '../data/namestie-east.json' with {type:'json'};
import south from '../data/namestie-south.json' with {type:'json'};

// Local coordinates: X follows the footprint edge in metres; Y starts at
// b.yg + .14. Store the survey separately so saved height edits scale it.
export const elevations={...west,...east,...south};
export function applyFrontSurvey(models){
  for(const b of models){
    const fronts=b.p.map((_,i)=>elevations[b.i+'_'+i]).filter(Boolean);
    const profile=squareProfiles[b.i];
    const front=fronts[0] ?? (profile && historicElevation(b,profile.edge));
    if(!front)continue;
    b.h=front.eave;
    b.square=front;
    b.calibrated=false;
    delete b.estimate;
    delete b.surveyRidge;
    if(profile&&!b.ho?.length){
      b.squareRoof=squareMesh(b,profile);
      b.h=profile.eave;
      b.surveyRidge=Number(b.squareRoof.top.toFixed(2));
      b.rise=Number((b.surveyRidge-b.h).toFixed(2));
      // The new geometry closes at the actual wall, without a second
      // generic overhang or a phantom soffit around the low rear wings.
      b.rf={m:'hip'};
    }else if(front.ridge>front.eave+.25){
      b.rise=front.ridge-front.eave;
      if(!['hip','mansard'].includes(b.rf?.m)) b.rf={m:'hip',e:b.p};
    }else if(front.ridge){
      b.rf={m:'flat'};
      delete b.rise;
    }
  }
}
