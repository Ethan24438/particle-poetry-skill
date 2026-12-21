#!/usr/bin/env node
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {createRequire}=require('node:module');
const [cmd,dir,preset='wind',name]=process.argv.slice(2);
const assets=path.resolve(__dirname,'../assets');
const help='node studio.cjs new <new-directory> [wind|lunar] [title]  |  build/check/render <directory>';
if(!dir||!['new','build','check','render'].includes(cmd))throw Error(help);
const root=path.resolve(dir), file=n=>path.join(root,n), read=n=>fs.readFileSync(file(n),'utf8');
const dest=file('output'), out=n=>path.join(dest,n);
if(cmd==='new'){
  if(!['wind','lunar'].includes(preset))throw Error(help);
  fs.mkdirSync(path.dirname(root),{recursive:true});
  fs.mkdirSync(root);
  for(const f of ['points.js','touch.js','page.html','export.js'])
    fs.copyFileSync(path.join(assets,f),file(f));
  fs.copyFileSync(path.join(assets,preset+'.js'),file('scene.js'));
  if(preset==='lunar')fs.copyFileSync(path.join(assets,'lunar.aac'),file('sound.aac'));
  fs.writeFileSync(file('title.txt'),name||path.basename(root));
}
const title=read('title.txt').trim().replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const html=read('page.html').replaceAll('WORK_TITLE',()=>title)
 .replace(/\/\*(POINTS|SCENE|TOUCH)\*\//g,(_,tag)=>read(tag.toLowerCase()+'.js').replace(/<\/script/gi,'<\\/script'));
fs.mkdirSync(dest,{recursive:true});
fs.writeFileSync(out('index.html'),html);
console.log('HTML',out('index.html'));
if(cmd==='new'||cmd==='build')process.exit(0);

function playwright(){
  const home=require('node:os').homedir();
  for(const p of [process.cwd(),root,path.join(home,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]){
    try{return createRequire(path.join(p,'package.json'))('playwright')}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e}
  }
  throw Error('Install playwright in the project directory, then retry.');
}
async function test(){
  const browser=await playwright().chromium.launch({channel:'chrome'});
  try {
    const p=await browser.newPage({viewport:{width:1080,height:1920},reducedMotion:'reduce'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(pathToFileURL(out('index.html')).href);
    await p.waitForTimeout(150);
    if(errors.length)throw Error(errors.join('\n'));
    const frame=async t=>p.evaluate(time=>{
      const c=document.createElement('canvas');c.width=1080;c.height=1920;
      if(!window.sample){window.testCanvas=c;window.sample=Scene.renderer(c)}
      window.sample(time);return window.testCanvas.toDataURL().split(',')[1];
    },t);
    const start=await frame(0);
    if(start!==await frame(32))throw Error('Frame 0 and 32 differ');
    for(const t of [0,8,12,16,19,24,31.96666667]){
      const b64=await frame(t);
      fs.writeFileSync(out('frame-'+t+'.png'),Buffer.from(b64,'base64'));
      if(t===16&&start===b64)console.warn('Review midpoint: identical to opening');
    }
    await p.setViewportSize({width:1200,height:750});
    await p.waitForTimeout(150);
    const before=await p.screenshot({path:out('wide.png')});
    await p.mouse.move(600,210);await p.mouse.down();await p.mouse.move(746,210,{steps:5});
    await p.waitForTimeout(550);
    if(before.equals(await p.screenshot({path:out('drag.png')})))throw Error('Drag did not change frame');
    await p.mouse.up();
    if(errors.length)throw Error(errors.join('\n'));
    console.log('Loop endpoints and pointer drag OK');
    if(cmd!=='render')return;
    await p.addScriptTag({path:file('export.js')});
    const audio=fs.existsSync(file('sound.aac'))?fs.readFileSync(file('sound.aac')).toString('base64'):null;
    await p.evaluate(async audio=>{
      const a=audio?Film.audioTrack(audio):null;
      const video=await Film.renderTrack(()=>{},new AbortController().signal);
      window.clips=[Film.pack([video])];
      if(a)window.clips.push(Film.pack([video,a]));
    },audio);
    for(let i=0;i<(audio?2:1);i++){
      const name=i?'sound.mp4':'silent.mp4';
      const download=p.waitForEvent('download',{timeout:60000});
      await p.evaluate(i=>{
        const link=document.createElement('a'); link.download='render.mp4';
        link.href=URL.createObjectURL(window.clips[i]);link.click();
      },i);
      await (await download).saveAs(out(name));
      await p.setContent('<input type="file"><video muted></video>');
      await p.setInputFiles('input',out(name));
      await p.evaluate(()=>{
        document.querySelector('video').src=URL.createObjectURL(document.querySelector('input').files[0]);
      });
      await p.waitForFunction(()=>document.querySelector('video').readyState>=2);
      const info=await p.evaluate(()=>{
        const v=document.querySelector('video');return [v.videoWidth,v.videoHeight,v.duration];
      });
      if(info.join()!=='1080,1920,32')throw Error('Unexpected video format '+info);
      console.log(name,info);
    }
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1});
