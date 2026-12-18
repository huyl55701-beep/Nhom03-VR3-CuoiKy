'use strict';
const fs=require('node:fs/promises'), path=require('node:path');
const catalog=require('./public/photo-catalog.js');
const formats=['jpg','png','webp'];
const priorityModels=['Hyundai Grand i10','Kia Carnival','Kia K3','Kia Morning','Toyota Vios'];
const imageType=b=>b.length<32?null:b[0]===255&&b[1]===216&&b[2]===255&&b[b.length-2]===255&&b[b.length-1]===217?'jpg':b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&b.toString('ascii',b.length-8,b.length-4)==='IEND'?'png':b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'&&b.readUInt32LE(4)+8<=b.length?'webp':null;
const cachePath=(r,ext)=>path.join('public',r.cache.replace(/^\//,'').replace(/\.[^.]+$/,'.'+ext));
async function getPhoto(name,r,{base=__dirname,fetcher=fetch}={}){
  for(const ext of [...new Set([r.cache.split('.').pop(),...formats])].filter(x=>formats.includes(x))){const file=path.join(base,cachePath(r,ext));const b=await fs.readFile(file).catch(()=>null);if(b&&imageType(b)===ext)return {name,status:'cached',file:cachePath(r,ext)};}
  const errors=[];
  for(const src of [r,...(r.alternates||[])]){
    for(const referer of [src.source,undefined]){
      try{
        const headers={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36','Accept':'image/webp,image/png,image/jpeg,image/*;q=0.9,*/*;q=0.1'};
        if(referer)headers.Referer=referer;
        const res=await fetcher(src.url,{headers,redirect:'follow',signal:AbortSignal.timeout(12000)});
        if(!res.ok)throw Error('HTTP '+res.status);
        const b=Buffer.from(await res.arrayBuffer()); const ext=imageType(b);
        if(!ext||b.length>15*1024*1024)throw Error('Not a supported image or size exceeds limit');
        const file=path.join(base,cachePath(r,ext));await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,b);return {name,status:'downloaded',file:cachePath(r,ext),url:src.url,source:src.source};
      }catch(e){errors.push(`${src.url}: ${e.message}`);}
    }
  }
  return {name,status:'missing',errors,source:r.source};
}
async function main(){
  if(!process.argv.includes('--all')&&!process.argv.includes('--five')&&!process.argv.includes('--studio')){console.log('Use --all, --five or --studio only if authorized to save source images.');return;}
  const studio=process.argv.includes('--studio');
  const jobs=studio?Object.entries(catalog).filter(([,r])=>r.studio).map(([name,r])=>[name,r.studio]):Object.entries(catalog).filter(([name])=>!process.argv.includes('--five')||priorityModels.includes(name)).map(([name,r])=>[name,r.studioOnly?r.studio:r]), results=[];
  await Promise.all(Array.from({length:5},async()=>{while(jobs.length){const [name,r]=jobs.shift();const result=await getPhoto(name,r);results.push(result);console.log(result.status.toUpperCase(),name);}}));
  results.sort((a,b)=>a.name.localeCompare(b.name));const missing=results.filter(x=>x.status==='missing');
  await fs.writeFile(path.join(__dirname,studio?'studio-download-report.json':'photo-download-report.json'),JSON.stringify(results,null,2));
  console.log(`\nLocal images: ${results.length-missing.length}/${results.length}. Missing: ${missing.length}.`);
  if(missing.length){console.log('Missing models: '+missing.map(x=>x.name).join(', '));console.log('Upload authorized photos in Admin > Vehicles > Edit for remaining models.');}
  console.log('Report: '+(studio?'studio-download-report.json':'photo-download-report.json'));
  if(missing.length)console.log('The three corrected models have bundled white-background cutouts; outdoor cache is not used for them.');
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={getPhoto,imageType,cachePath,priorityModels};
