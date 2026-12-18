"""Offline DOM smoke test for mounted billboard editing, from the project root."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import re,sys,subprocess
root=Path.cwd()
engine=root/'src/engine'
src=Path(sys.argv[1])if len(sys.argv)>1 else engine/'adstudio.js'
test="""
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
const canvas=document.createElement('canvas');
window.studio=createAdStudio({scene,camera,canvas,dem:{heightAt:()=>0},raycastRoots:[]});
"""
built=subprocess.run([str(root/'node_modules/.bin/esbuild'),'--bundle','--format=iife','--platform=browser','--target=es2022','--log-level=error'],input=src.read_text()+test,text=True,cwd=engine,capture_output=True,check=True)
base=re.sub(r'<script.*?</script>|<link[^>]*>','',(root/'index.html').read_text())
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium')
 page=br.new_page()
 page.route('**/*',lambda route:route.fulfill(body=base,content_type='text/html')if route.request.resource_type=='document'else route.fulfill(json={'slots':[]}))
 page.on('pageerror',lambda err:print('ERROR',err))
 page.goto('http://localhost/')
 page.add_script_tag(content=built.stdout)
 page.wait_for_selector('.ad-slot-item',state='attached',timeout=2000)
 results=page.evaluate("""async()=>{
  const results=[];
  const dimension=s=>[s.w,s.h,s.yOff];
  const state=id=>studio.getSlots().find(q=>q.id===id);
  for(const s of studio.getSlots().filter(q=>q.gable)){
    const id=s.id;
    const before=dimension(s);
    document.querySelector('[data-slot="'+id+'"]').click();
    const label=document.getElementById('ad-label');
    label.value+=' A';label.dispatchEvent(new Event('input'));
    const after=dimension(state(id));
    results.push({id,before,after,updated:state(id).label.endsWith(' A')});
  }
  return results;
 }""")
 for row in results:
  assert row['updated'], row
  if any(abs(x-y)>1e-6 for x,y in zip(row['before'],row['after'])):print('SHIFT',row)
 print(len(results),'labels changed')
 for id in ['rs_3158_2_3','rs_2357_9_2','rs_2774_12','amfi_west_gate']:
  values=page.evaluate("""async id=>{
   const state=()=>studio.getSlots().find(q=>q.id===id);
   const dimension=s=>[s.w,s.h,s.yOff];
   const before=dimension(state());
   document.querySelector('[data-slot="'+id+'"]').click();
   const input=document.getElementById('ad-img-file');
   const cv=document.createElement('canvas');cv.width=cv.height=128;
   const file=new File([await new Promise(r=>cv.toBlob(r))],'test.png',{type:'image/png'});
   const files=new DataTransfer();files.items.add(file);input.files=files.files;
   input.dispatchEvent(new Event('change'));
   for(let i=0;i<100&&!state().imageData;i++)await new Promise(r=>setTimeout(r,10));
   if(!state().imageData)throw new Error('Empty image data for '+id);
   const img=new Image();img.src=state().imageData;await img.decode();
   return [before,dimension(state()),img.width/img.height];
  }""",id)
  print(id,values)
  assert values[0]==values[1] and abs(values[2]*values[0][1]/values[0][0]-1)<.01,values
 assert all(all(abs(x-y)<=1e-6 for x,y in zip(row['before'],row['after']))for row in results)
 br.close()
