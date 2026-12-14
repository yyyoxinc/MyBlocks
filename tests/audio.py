"""Optional audio asset export; the game synthesizes the same score directly."""
import pathlib,shutil,wave,base64
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
dest=root/'dist'/'soundtrack'
dest.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which('chromium'))
    t=b.new_page()
    t.add_script_tag(content="const settings={fx:true,muted:false};"+(root/'src/music.js').read_text())
    for n,name in enumerate(['湖畔小屋','追逐星光','星湖慢想','音效集']):
        raw=t.evaluate('''async n=>{
          const step=beatLength[n],spacing=1.35;
          const effects=['open','start','left','right','cw','ccw','place','star','clear','level','end','bomb','bolt','laser','repair','victory','miss','rewind','hint'];
          audio=new OfflineAudioContext(1,Math.round(24000*(n===3?effects.length*spacing:64*step)),24000);
          bus=audio.createGain();bus.gain.value=.68;bus.connect(audio.destination);
          if(n===3){
            const original=tone;
            let at=0;
            tone=(key,len,vol,type,when)=>original(key,len,vol,type,at+when);
            for(const effect of effects){
              sound(effect,3);at+=spacing;
            }
          }else for(let i=0;i<64;i++)arrange(n,i,i*step);
          const samples=(await audio.startRendering()).getChannelData(0);
          if(n===3)for(let i=0;i<effects.length;i++){
            const start=Math.round(i*spacing*24000);
            if(!samples.subarray(start,start+12000).some(s=>Math.abs(s)>.001))throw Error('silent sound '+effects[i]);
          }
          const pcm=new Int16Array(samples.length);
          const peak=samples.reduce((a,v)=>Math.max(a,Math.abs(v)),0);
          if(!(peak>0.001&&peak<1))throw Error('unexpected peak '+peak);
          samples.forEach((v,i)=>pcm[i]=Math.round(27600*v/peak));
          const bytes=new Uint8Array(pcm.buffer);
          let encoded='';
          for(let i=0;i<bytes.length;i+=8192)encoded+=String.fromCharCode(...bytes.subarray(i,i+8192));
          return btoa(encoded);
        }''',n)
        data=base64.b64decode(raw)
        with wave.open(str(dest/(name+'.wav')),'wb') as out:
            out.setparams((1,2,24000,0,'NONE','NONE'));out.writeframes(data)
        print(name,len(data)/48000,'s')
    b.close()
