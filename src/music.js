// Two original eight-bar loops. Schedule short envelopes only after a gesture.
let audio=null,bus=null,beat=0,nextTime=0;
function unlock(){
  if(!window.AudioContext)return;
  try{
    if(!audio){
      audio=new AudioContext();
      bus=audio.createGain();
      bus.connect(audio.destination);
      applyVolume();
    }
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch{audio=null}
}
function applyVolume(){
  if(audio&&bus)bus.gain.setTargetAtTime(settings.muted?0:.68,audio.currentTime,.018);
}
function tone(note,length,volume,type='triangle',delay=0){
  if(!audio || !bus || !note || settings.muted)return;
  const start=audio.currentTime+delay;
  const osc=audio.createOscillator(),amp=audio.createGain();
  osc.type=type;osc.frequency.value=440*2**((note-69)/12);
  amp.gain.setValueAtTime(0,start);
  amp.gain.linearRampToValueAtTime(volume,start+.009);
  amp.gain.exponentialRampToValueAtTime(.0001,start+length);
  osc.connect(amp);amp.connect(bus);osc.start(start);osc.stop(start+length+.02);
}
function sound(name,combo=0){
  if(!settings.fx)return;
  const special={
    bomb:[[48,35,31,24],.27,'sawtooth'],
    bolt:[[92,61,98,70,89],.07,'square'],
    laser:[[96,88,81,73,62,52],.10,'triangle'],
    repair:[[67,71,74,79,86],.22,'sine']
  }[name];
  if(special){
    const [keys,length,wave]=special;
    keys.forEach((note,i)=>tone(note,length,.06,wave,i*(name==='repair'?.062:.033)));
    return;
  }
  const notes={
    left:[64],right:[67],cw:[72,79],ccw:[79,72],place:[45,40],star:[76,81,88,93],
    end:[67,64,60,55,48],open:[74,79],start:[60,64,67,72],level:[79,83,86,91],
    clear:[72,76,79,84].map(n=>n+Math.min(10,combo))
  }[name];
  if(!notes)return;
  const quick=['left','right','cw','ccw','place'].includes(name);
  notes.forEach((n,i)=>tone(n,quick ? .11 : .39,quick ? .058 : .115,quick?'triangle':'sine',i*(name==='end' ? .19 : quick ? .034 : .076)));
}
const melodies=[
  [76,0,79,0,83,81,79,0,74,0,76,0,79,0,0,0,72,0,76,79,81,0,76,0,74,0,71,0,67,0,0,0,
   72,0,74,76,79,0,83,0,81,0,79,0,76,0,74,0,72,0,76,0,74,0,71,0,72,0,0,0,0,0,67,0],
  [72,76,79,0,76,0,72,0,71,74,79,0,83,0,79,0,81,0,76,79,81,0,84,0,79,0,76,74,72,0,67,0,
   69,72,76,0,81,0,79,0,74,0,79,0,83,81,79,0,76,0,72,76,74,0,71,0,72,0,76,0,79,0,0,0]
];
function music(playing){
  if(!audio||!settings.music||settings.muted||document.hidden||audio.state!=='running')return;
  if(audio.currentTime+.06<nextTime)return;
  const delay=Math.max(0,nextTime-audio.currentTime);
  arrange(playing,beat,delay);
  beat=(beat+1)%64;nextTime=audio.currentTime+delay+(playing ? .225 : .305);
}
function arrange(playing,beat,delay){
  const bass=[48,43,45,40,41,43,43,48][beat>>3];
  if(beat%4===0)tone(bass,1.15,.078,'sine',delay);
  if(beat%4===2)tone(bass+19,.57,.036,'triangle',delay);
  tone(melodies[+playing][beat],.55,.045,'triangle',delay);

}
