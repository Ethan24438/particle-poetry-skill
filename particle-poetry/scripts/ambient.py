"""Build a seamless 32 s stereo wind bed for a generated project with NumPy and afconvert."""
from pathlib import Path
import subprocess, sys, tempfile, wave
import numpy as np
dest=Path(sys.argv[1]).resolve()/'sound.aac'
if dest.exists() or not (dest.parent/'scene.js').is_file():
    raise SystemExit('Pass a generated project without an existing sound.aac')
rate=48000
length=32*rate
phase=np.arange(length)*2*np.pi/length
hz=np.fft.rfftfreq(length,1/rate)
rng=np.random.default_rng(830)
gust=(.5-.5*np.cos(phase))**3
channels=[]
for side in (-1,1):
    mix=np.zeros_like(phase)
    for low,high,gain in [(40,210,.21),(320,2600,.058),(2300,5700,.02)]:
        spec=np.fft.rfft(rng.normal(size=length))/(1+(hz/high)**2)/(1+(low/(hz+.01))**2)
        air=np.fft.irfft(spec)
        mix+=gain*air/air.std()*(.2+.65*gust)*(.73+.27*np.cos(phase*5+side*.82))
    for index,hz0 in enumerate([73.42,110,220,329.63]):
        mix+=.095*np.sin(round(hz0*32)*phase+.43*np.sin(phase*2+side*.3))*(.3+gust)/(index+1)
    channels.append(mix)
samples=np.stack(channels,axis=1)
samples*=np.minimum(1,np.minimum(phase,2*np.pi-phase)*95)[:,None]**2
samples*=.82/np.max(abs(samples))
with tempfile.TemporaryDirectory() as tmp:
    wav=Path(tmp)/'bed.wav'
    with wave.open(str(wav),'wb') as out:
        out.setparams((2,2,rate,length,'NONE','none'))
        out.writeframes((samples*32767).astype('<i2').tobytes())
    aac=Path(tmp)/'audio.aac'
    subprocess.run(['afconvert','-f','adts','-d','aac ','-b','192000',str(wav),str(aac)],check=True)
    buf=aac.read_bytes()
    frames=[]
    while buf:
        n=((buf[3]&3)<<11)+(buf[4]<<3)+(buf[5]>>5)
        if not 7<n<=len(buf) or buf[0]!=255 or buf[2]!=76:
            raise ValueError('Expected stereo AAC LC at 48 kHz')
        frames.append(buf[:n])
        buf=buf[n:]
    if len(frames)<1502:raise ValueError('Short track')
    with dest.open('xb') as fp:fp.write(b''.join(frames[2:1502]))
print(dest)
