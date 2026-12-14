// Three original eight-bar loops. Schedule short envelopes only after a gesture.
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
  if(name==='victory'){
    const stars=Math.min(3,Math.max(1,combo));
    for(let i=0;i<stars;i++){
      // A separate chime lands with each star.
      const key=[74,78,81][i];
      tone(key,.51,.116,'sine',.08+i*.18);
      tone(key+12,.21,.041,'triangle',.10+i*.18);
    }
    tone(stars===3?86:81,.69,.087,'sine',stars*.18+.08);
    return;
  }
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
    miss:[71,69,62],rewind:[76,72,67],hint:[83,86,90],left:[64],right:[67],cw:[72,79],ccw:[79,72],place:[45,40],star:[76,81,88,93],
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
   69,72,76,0,81,0,79,0,74,0,79,0,83,81,79,0,76,0,72,76,74,0,71,0,72,0,76,0,79,0,0,0],
  [78,0,0,81,0,0,76,0,74,0,0,0,69,0,0,0,71,0,74,0,78,0,0,76,0,0,71,0,69,0,0,0,
   74,0,0,78,0,0,81,0,83,0,0,0,81,0,78,0,76,0,0,74,0,0,69,0,71,0,0,74,0,0,0,0]
];
const beatLength=[.305,.225,.345];
function music(track){
  if(!audio||!settings.music||settings.muted||document.hidden||audio.state!=='running')return;
  if(audio.currentTime+.06<nextTime)return;
  const delay=Math.max(0,nextTime-audio.currentTime);
  arrange(track,beat,delay);
  beat=(beat+1)%64;nextTime=audio.currentTime+delay+beatLength[track];
}
function arrange(track,beat,delay){
  if(track===2){
    const root=[50,45,47,43,50,47,43,45][beat>>3];
    if(beat%8===0)tone(root,2.42,.075,'sine',delay);
    if(beat%4===2)tone(root+19,1.1,.026,'triangle',delay);
    const key=melodies[track][beat];
    if(key){
      tone(key,.84,.061,'sine',delay);
      tone(key+12,.31,.012,'triangle',delay);
      tone(key,.42,.014,'sine',delay+.46);
    }
    return;
  }
  const bass=[48,43,45,40,41,43,43,48][beat>>3];
  if(beat%4===0)tone(bass,1.15,.078,'sine',delay);
  if(beat%4===2)tone(bass+19,.57,.036,'triangle',delay);
  tone(melodies[track][beat],.55,.045,'triangle',delay);

}
