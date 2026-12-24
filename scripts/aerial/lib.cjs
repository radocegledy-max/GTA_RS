const {chromium}=require('playwright');
exports.open=async(q='?pohlad=radnica&cas=den',vp={width:1024,height:1024})=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:vp});p.on('pageerror',e=>console.log('PE',e.message));
await p.goto('http://127.0.0.1:5199/'+q);await p.waitForFunction(()=>window.__P&&window.__snap,null,{timeout:110000});return {b,p}};
