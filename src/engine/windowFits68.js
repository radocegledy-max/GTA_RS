// v68: windows of wallInfill.js and wallOpenings55.js stand where the plan
// of the building ran when their lists were written. Where the wall is
// drawn elsewhere today (a recessed ground floor, a hand-built front, an
// open shed) they hung in the air in front of the facade and past its end.
// window-fits68.json has one entry per such window, measured against the
// drawn faces by scripts/nalezy68/fit.mjs: a number moves the window that
// many metres along the wall normal onto the plain wall behind or in front
// of it, null leaves it out (no wall there, or the wall ends under it).
import fits from '../data/window-fits68.json' with {type:'json'};

export const fit68=(kind,id,wall,cell)=>globalThis.__noFits68?undefined:fits[kind]?.[id]?.[wall+'_'+cell];
