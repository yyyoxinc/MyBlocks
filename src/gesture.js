// All distances are CSS pixels. Separate intent detection from the falling piece.
const SENSITIVITY=[
  {name:'低',dead:15,minX:18,cellPart:.84,flick:48},
  {name:'中',dead:12,minX:14,cellPart:.70,flick:40},
  {name:'高',dead:8,minX:10,cellPart:.58,flick:34}
];
class BoardSwipe{
  constructor(x,y,t,cell,sensitivity=1){
    this.profile=SENSITIVITY[sensitivity];
    this.cell=cell;
    this.threshold=Math.max(this.profile.minX,cell*this.profile.cellPart);
    this.stride=Math.max(cell,this.threshold);
    this.origin={x,y,t};
    this.lastSample=t;
    this.pivot=this.origin;
    this.mode='pending';
    this.tap=true;
    this.column=0;
    this.rows=0;
    this.ready=false;
  }
  sample(x,y,t,release=false){
    if(this.mode==='done')return [];
    const result=[];
    const {dead,flick}=this.profile;
    const dx=x-this.pivot.x,dy=y-this.pivot.y;
    const ax=Math.abs(dx),ay=Math.abs(dy);
    const idle=t-this.lastSample;
    this.lastSample=t;
    if(Math.hypot(x-this.origin.x,y-this.origin.y)>=dead)this.tap=false;

    // Decide the dominant axis BEFORE issuing any lateral actions. After a
    // horizontal move, detect the next segment relative to the last turn.
    if(this.mode!=='down'){
      if(dy>=dead && dy>=ax*1.45){
        // A stationary finger may emit no samples at all while aiming.
        if(idle>180 && dy<flick && !release)this.pivot={...this.pivot,t:t-40};
        this.mode='down';
      }else if(ax>ay*1.25 && (this.mode==='across'||ax>=this.threshold)){
        this.mode='across';
        const delta=x-this.origin.x-this.column*this.stride;
        if(Math.abs(delta)>=this.threshold){
          const count=1+Math.floor((Math.abs(delta)-this.threshold)/this.stride);
          this.column+=Math.sign(delta)*count;
          for(let i=0;i<count;i++)result.push(delta>0?'right':'left');
        }
        if(ax>=dead*.5||result.length)this.pivot={x,y,t};
      }else if(ax<dead*.5 && ay<dead*.5){
        // A pause to aim does not count as part of the downward flick.
        this.pivot={...this.pivot,t};
      }
    }
    if(this.mode==='down'){
      const elapsed=t-this.pivot.t;
      this.ready=dy>=flick && elapsed<=300 && dy>=.36*elapsed;
      if(this.ready){
        if(release)result.push('drop');
      }else if(elapsed>150){
        const target=Math.floor(dy/this.cell);
        while(target>this.rows){result.push('soft');this.rows++}
      }
    }else if(release && this.tap && t-this.origin.t<420){
      result.push('cw');
    }
    if(release)this.mode='done';
    return result;
  }
}
if(typeof module!=='undefined')module.exports={BoardSwipe,SENSITIVITY};
