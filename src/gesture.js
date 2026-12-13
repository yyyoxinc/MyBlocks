// All distances are CSS pixels. Separate intent detection from the falling piece.
const SENSITIVITY=[
  {name:'低',dead:15,minX:18,cellPart:.84,flick:48},
  {name:'中',dead:12,minX:14,cellPart:.70,flick:40},
  {name:'高',dead:8,minX:10,cellPart:.58,flick:34}
];
class BoardSwipe{
  constructor(x,y,t,cell,sensitivity=1,columns=12){
    this.profile=SENSITIVITY[sensitivity];
    this.cell=cell;
    this.threshold=Math.max(this.profile.minX,cell*this.profile.cellPart);
    // Keep the initial dead zone even when cells are only a few pixels wide.
    this.wide=columns>=20;
    // A swipe across half the board should reach the wall from the spawn point.
    const half=columns/2;
    this.stride=this.wide?Math.max(cell*.5,(half*cell-this.threshold)/(half-.5)):Math.max(cell,this.threshold);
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
        const travel=x-this.origin.x;
        const delta=travel-this.column*this.stride;
        let steps=0;
        if(this.wide){
          // After the initial threshold, map the drag to the narrow columns, including backtracking.
          const target=Math.sign(travel)*Math.max(0,1+Math.floor((Math.abs(travel)-this.threshold)/this.stride));
          steps=target-this.column;
        }else if(Math.abs(delta)>=this.threshold){
          steps=Math.sign(delta)*(1+Math.floor((Math.abs(delta)-this.threshold)/this.stride));
        }
        this.column+=steps;
        for(let i=0;i<Math.abs(steps);i++)result.push(steps>0?'right':'left');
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
