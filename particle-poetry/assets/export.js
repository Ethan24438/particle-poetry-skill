// Small ISO BMFF writer for the two fixed, constant-frame-rate tracks.
// Keep the sample tables before the media for fast-start playback.
const Film = (()=>{
  const bytes=(...a)=>Uint8Array.of(...a);
  const u16=n=>bytes(n>>>8,n);
  const u32=n=>bytes(n>>>24,n>>>16,n>>>8,n);
  const zeros=n=>new Uint8Array(n);
  const ascii=s=>new TextEncoder().encode(s);
  function cat(...arr){
    const all=zeros(arr.reduce((s,a)=>s+a.length,0));
    let k=0; for(const a of arr){all.set(a,k);k+=a.length}
    return all;
  }
  const box=(name,...data)=>cat(u32(8+data.reduce((s,a)=>s+a.length,0)),ascii(name),...data);
  const full=(name,flags,...data)=>box(name,u32(flags),...data);
  const matrix=cat(u32(65536),zeros(12),u32(65536),zeros(12),u32(1<<30));
  const ftyp=box('ftyp',ascii('isom'),u32(512),ascii('isomiso2avc1mp41'));
  function audioTrack(base64){
    const b=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
    const frames=[];
    for(let i=0;i<b.length;){
      const size=(b[i+3]&3)<<11|b[i+4]<<3|b[i+5]>>5;
      if(size<8||b[i]!==255||b[i+2]!==0x4c)throw Error('音频数据不完整');
      frames.push(b.subarray(i+7,i+size)); i+=size;
    }
    if(frames.length!==1500)throw Error('音轨长度错误');
    return {frames,rate:48000,delta:1024};
  }
  function sampleEntry(track){
    const header=cat(zeros(6),u16(1));
    if(track.avc) return box('avc1',header,zeros(16),u16(track.w),u16(track.h),
      u32(72<<16),u32(72<<16),zeros(4),u16(1),zeros(32),u16(24),u16(65535),
      box('avcC',track.avc));
    const descriptor=cat(bytes(3,25,0,2,0,4,17,64,21,0,24,0),u32(288000),u32(192000),
      bytes(5,2,0x11,0x90,6,1,2));
    return box('mp4a',header,zeros(8),u16(2),u16(16),zeros(4),u32(48000*65536),full('esds',0,descriptor));
  }
  function trak(track,id,offset){
    const {frames,rate,delta,w=0,h=0,keys}=track,video=!!w;
    const tkhd=full('tkhd',7,zeros(8),u32(id),zeros(4),u32(32000),zeros(12),
      u16(video?0:256),zeros(2),matrix,u32(w<<16),u32(h<<16));
    const mdhd=full('mdhd',0,zeros(8),u32(rate),u32(frames.length*delta),u16(0x55c4),zeros(2));
    const hdlr=full('hdlr',0,zeros(4),ascii(video?'vide':'soun'),zeros(12),ascii(video?'Video\0':'Audio\0'));
    const dinf=box('dinf',full('dref',0,u32(1),full('url ',1)));
    const stbl=box('stbl',full('stsd',0,u32(1),sampleEntry(track)),
      full('stts',0,u32(1),u32(frames.length),u32(delta)),
      video?full('stss',0,u32(keys.length),...keys.map(u32)):zeros(0),
      full('stsc',0,u32(1),u32(1),u32(frames.length),u32(1)),
      full('stsz',0,u32(0),u32(frames.length),...frames.map(f=>u32(f.length))),
      full('stco',0,u32(1),u32(offset)));
    const minf=box('minf',video?full('vmhd',1,zeros(8)):full('smhd',0,zeros(4)),dinf,stbl);
    return box('trak',tkhd,box('mdia',mdhd,hdlr,minf));
  }
  function pack(tracks){
    const mvhd=full('mvhd',0,zeros(8),u32(1000),u32(32000),u32(65536),u16(256),
      zeros(10),matrix,zeros(24),u32(tracks.length+1));
    const sizes=tracks.map(t=>t.frames.reduce((s,f)=>s+f.length,0));
    const moov=start=>box('moov',mvhd,...tracks.map((t,i)=>{
      const part=trak(t,i+1,start);start+=sizes[i];return part;
    }));
    const head=moov(ftyp.length+moov(0).length+8);
    return new Blob([ftyp,head,u32(8+sizes.reduce((a,b)=>a+b)),ascii('mdat'),
      ...tracks.flatMap(t=>t.frames)],{type:tracks[0].w?'video/mp4':'audio/mp4'});
  }
  async function renderTrack(progress,signal){
    const width=1080,height=1920;
    const canv=document.createElement('canvas');
    canv.width=width;canv.height=height;
    const draw=Scene.renderer(canv);
    const video={frames:[],keys:[],w:width,h:height,rate:30000,delta:1000};
    const settings={width,height,framerate:30,bitrate:20000000,latencyMode:'realtime',avc:{format:'avc'}};
    let config,failed;
    if(window.VideoEncoder) for(const codec of ['avc1.640028','avc1.4d4028','avc1.420028']){
      const opts={...settings,codec};
      if((await VideoEncoder.isConfigSupported(opts)).supported){config=opts;break}
    }
    if(!config)throw Error('当前浏览器无法编码 H.264，请用电脑上的新版 Chrome 打开。');
    const enc=new VideoEncoder({error:e=>{failed=e},output:(chunk,meta)=>{
      const index=video.frames.length;
      if(Math.round(chunk.timestamp*30/1e6)!==index) failed=Error('编码器跳帧，请关闭其他视频任务后重试。');
      if(meta.decoderConfig?.description) video.avc=new Uint8Array(meta.decoderConfig.description);
      if(chunk.type==='key')video.keys.push(index+1);
      const buf=zeros(chunk.byteLength);chunk.copyTo(buf);video.frames.push(buf);
    }});
    const tick=()=>new Promise(r=>setTimeout(r,4));
    try{
      enc.configure(config);
      // Sample [0, 32) exactly, independent of display refresh, playback or export speed.
      for(let i=0;i<960;i++){
        while(enc.encodeQueueSize>3 && !failed){signal.throwIfAborted();await tick()}
        signal.throwIfAborted();
        if(failed)throw failed;
        draw(i/30);
        const frame=new VideoFrame(canv,{timestamp:Math.round(i*1e6/30),duration:Math.round((i+1)*1e6/30)-Math.round(i*1e6/30)});
        try{enc.encode(frame,{keyFrame:i%60===0})}finally{frame.close()}
        if(i%6===0){progress(i);await tick()}
      }
      await enc.flush();
      if(failed)throw failed;
      if(video.frames.length!==960||!video.avc)throw Error('视频帧不完整，请重试。');
      signal.throwIfAborted();
      return video;
    }finally{ if (enc.state!=='closed')enc.close() }
  }
  async function encode(audio,progress,signal){
    const video=await renderTrack(progress,signal);
    return pack(audio?[video,audio]:[video]);
  }
  return {audioTrack,pack,encode,renderTrack};
})();
