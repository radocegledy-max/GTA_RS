// Serialize the procedural web materials losslessly for the Blender exporter.
import { garageDoors } from '../src/engine/garageDoors.js';
import fs from 'node:fs';
const path='public/textures/steel';
fs.mkdirSync(path,{recursive:true});
garageDoors().forEach(({map},i)=>{
  const {data,width,height}=map.image;
  const file=Buffer.alloc(18+width*height*3);
  file[2]=2;
  file.writeUInt16LE(width,12);
  file.writeUInt16LE(height,14);
  file[16]=24;
  for(let offset=0,j=18;offset<data.length;offset+=4){
    file[j++]=data[offset+2];
    file[j++]=data[offset+1];
    file[j++]=data[offset];
  }
  fs.writeFileSync(path+'/gateSteel'+i+'.tga',file);
});
