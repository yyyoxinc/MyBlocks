const test=require('node:test');
const assert=require('node:assert/strict');
const {LakeGame,FORMS,BAG}=require('../src/engine');
const {FunGame,powers,rollPower,strikeTime}=require('../src/fun');

function equip(g,kind,x,active=false){
  g.p={id:5,cells:FORMS[5],x,y:0};
  if(active){
    g.energy=g.capacity;
    assert.ok(g.cast(kind));
  }else{
    g.power=g.lastPower=kind;
    g.progress=0;g.target=g.rules.interval;g.streak=1;
  }
}
function land(g){
  g.p.y=g.landing();
  g.place();
}
function finish(g){
  for(let i=0;i<300&&g.busy&&!g.over;i++)g.tick(100);
  assert.ok(!g.busy);
}
test('first preview on piece six, then board-dependent intervals without consuming the bag',()=>{
  for(const [size,interval] of [15,12,10,8].entries()){
    const g=new FunGame(undefined,null,size);
    const bag=[];
    for(let cycle=0;cycle<4;cycle++){
      const until=cycle?interval:6;
      for(let n=1;n<=until;n++){
        assert.equal(g.power,null);
        assert.equal(g.progress,n);
        assert.equal(g.target,until);
        assert.equal(!!g.nextPower,n===until);
        bag.push(g.p.id);
        if(bag.length===12)assert.deepEqual(bag.splice(0).sort(),BAG.slice().sort());
        const next=g.nextPower;
        g.spawn();
        if(next)assert.equal(g.power,next);
      }
      assert.ok(powers.includes(g.power));
      assert.equal(g.progress,0);
      assert.equal(g.act('cw'),false);
      g.spawn();
    }
  }
});
test('power weights are 50/38/2/10, with no third consecutive repeat',()=>{
  const picks=Array.from({length:100},(_,i)=>rollPower(null,0,(i+.5)/100));
  assert.deepEqual(powers.map(p=>picks.filter(k=>p===k).length),[50,38,2,10]);
  for(const kind of powers)for(let i=0;i<100;i++)assert.notEqual(rollPower(kind,2,i/100),kind);
});
test('charge goals, normal clears, skill replacement and double activation guard',()=>{
  for(const [size,goal] of [6,5,4,3].entries()){
    const g=new FunGame(undefined,null,size);
    assert.equal(g.capacity,goal);
    g.energy=goal-1;
    assert.equal(g.cast('repair'),false);
    g.board.at(-1).fill(1,1);
    g.p={id:5,cells:FORMS[5],x:0,y:g.height-1};
    g.place();finish(g);
    assert.equal(g.energy,goal);
    const p=g.p,next=g.next;
    assert.equal(g.act('star'),false);
    assert.equal(g.cast('bad'),false);
    assert.ok(g.cast('bomb'));
    assert.equal(g.energy,0);
    assert.ok(p.cells.some(([x,y])=>x+p.x===g.p.x&&y+p.y===g.p.y));
    assert.equal(g.next,next);
    assert.equal(g.cast('laser'),false);
    equip(g,'bolt',0);g.fromSkill=false;g.energy=goal;
    assert.equal(g.cast('laser'),false);
  }
});
test('bomb and bolt previews match every affected cell at walls and center',()=>{
  for(let i=0;i<4;i++)for(const kind of ['bomb','bolt'])for(const edge of [0,.5,1]){
    const g=new FunGame(undefined,null,i),x=Math.floor(edge*(g.width-1));
    equip(g,kind,x);
    const y=g.height-7;
    for(const row of g.board.slice(y+1))row.fill(1);
    const a=g.area();
    const r=[1,1,2,4][i],cols=[1,1,2,3][i];
    assert.equal(a.w,kind==='bomb'?(edge===.5?2*r+1:r+1):cols);
    assert.equal(a.h,kind==='bomb'?2*r+1:6);
    assert.ok(a.x<=x&&a.x+a.w>x&&a.x+a.w<=g.width);
    land(g);
    assert.equal(g.act('right'),false);
    g.tick(strikeTime);
    for(let j=y+1;j<g.height;j++)for(let k=0;k<g.width;k++)
      assert.equal(g.board[j][k],Number(!(j>=a.y&&j<a.y+a.h&&k>=a.x&&k<a.x+a.w)));
    assert.equal(g.score,5*a.w*(kind==='bomb'?r:6));
  }
});
test('laser removes its entire row and releases higher blocks without line or energy credit',()=>{
  const g=new FunGame();
  equip(g,'laser',0);
  g.board.at(-1)[0]=1;
  g.board.at(-2).fill(2,1);
  g.board.at(-4)[1]=3;
  assert.deepEqual(g.area(),{x:0,y:g.height-2,w:g.width,h:1});
  land(g);g.tick(strikeTime);
  assert.equal(g.board.at(-4)[1],3);
  finish(g);
  assert.equal(g.board.at(-1)[1],3);
  assert.deepEqual([g.energy,g.lines,g.score],[0,0,55]);
});
test('repair chooses covered holes bottom first then near landing, without collapsing other cells',()=>{
  for(const [size,n] of [2,3,5,10].entries()){
    const g=new FunGame(undefined,null,size);
    equip(g,'repair',g.width-1);
    g.board.at(-3).fill(2,1);
    const {holes}=g.area();
    assert.deepEqual(holes,Array.from({length:n},(_,i)=>[g.width-1-i,g.height-1]));
    land(g);finish(g);
    for(const [x,y] of holes)assert.equal(g.board[y][x],7);
    assert.equal(g.board.at(-3)[1],2);
    assert.equal(g.score,n*10);
  }
});
test('repair with no holes leaves a single cell, including a possible line clear',()=>{
  const g=new FunGame();
  equip(g,'repair',0);
  g.board.at(-1).fill(1,1);
  assert.deepEqual(g.area(),{holes:[]});
  land(g);finish(g);
  assert.deepEqual([g.lines,g.score,g.energy],[1,100,1]);
});
function cascade(active,events){
  const g=new FunGame((name,e)=>{if(name==='clear')events.push(e)},null,0);
  equip(g,'laser',g.width-1,active);
  // Empty scan row. The two loose cells above fill the two holes in separate waves.
  g.board.at(-1).fill(1,1);
  g.board.at(-2).fill(1,1);
  g.board.at(-4)[0]=1;
  g.board.at(-5)[0]=1;
  land(g);
  return g;
}
test('chain multiplier is per wave, skill never charges itself, natural chains do charge',()=>{
  for(const active of [false,true]){
    const events=[],g=cascade(active,events);
    finish(g);
    assert.deepEqual(events.map(e=>[e.chain,e.multiplier,e.bonus]),[[1,1,100],[2,1.5,225]]);
    assert.deepEqual([g.lines,g.score,g.energy,g.combo],[2,325,active?0:2,2]);
    assert.equal(g.chain,0);
  }
});
test('multi-row repairs score beyond three lines, with multiplier capped at 5',()=>{
  const g=new FunGame(undefined,null,3);
  equip(g,'repair',0);
  for(const row of g.board.slice(-5))row.fill(1,1);
  g.board.at(-6)[0]=1;
  land(g);g.tick(strikeTime);
  assert.equal(g.clearing.length,5);
  g.chain=10;finish(g);
  assert.deepEqual([g.lines,g.score,g.energy],[5,50+1200*5,3]);
});
test('restoring at any point of a cascade resolves exactly once',()=>{
  for(const active of [false,true]){
    const source=cascade(active,[]),phases=new Set();
    const saves=[];
    while(source.busy&&saves.length<100){
      phases.add(source.phase||'flash');
      saves.push(source.snapshot());source.tick(35);
    }
    assert.deepEqual([...phases],['strike','gravity','flash']);
    assert.ok(!source.busy);
    for(const s of saves){
      const g=new FunGame(undefined,s);
      finish(g);
      for(const k of ['score','board','lines','energy','power','chain','combo','p','progress'])
        assert.deepEqual(g[k],source[k],k);
    }
  }
});
test('save versions stay isolated, pending preview and chosen skill survive, malformed saves fail',()=>{
  const g=new FunGame();
  for(let i=0;i<5;i++)g.spawn();
  g.energy=g.capacity;
  assert.ok(g.cast('bolt'));
  const s=g.snapshot();
  assert.equal(new FunGame(undefined,s).snapshot(),s);
  assert.throws(()=>new LakeGame(undefined,s));
  assert.throws(()=>new FunGame(undefined,new LakeGame().snapshot()));
  for(const change of [{phase:'unknown'},{power:'bad'},{nextPower:null},{streak:3},{energy:1},{target:0},{phase:'strike',delay:-1}]){
    assert.throws(()=>new FunGame(undefined,JSON.stringify({...JSON.parse(s),...change})));
  }
});
test('ordinary row flash also keeps remaining time over repeated restores in fun mode',()=>{
  let g=new FunGame();
  g.board.at(-1).fill(1,1);
  g.p={id:5,cells:FORMS[5],x:0,y:g.height-1};
  g.place();
  for(let i=0;i<5;i++){
    g=new FunGame(undefined,g.snapshot());
    assert.equal(g.delay,250-i*50);
    g.tick(50);
  }
  assert.equal(g.lines,1);
  assert.ok(!g.busy);
});

test('bomb only marks four-neighbors of real hits, not the empty area or diagonals',()=>{
  for(const carry of [false,true]){
    const g=new FunGame(undefined,null,0,carry);
    equip(g,'bomb',3);
    g.board[8][3]=1;            // actual hit below landing
    g.board[6][4]=1;            // second hit on top edge
    g.board[9][3]=2;            // below first hit
    g.board[5][4]=3;            // above second hit
    g.board[6][5]=4;            // to right of second hit
    g.board[6][1]=5;            // near an empty part of the area
    g.board[9][2]=6;            // diagonal only
    g.board[11][4]=7;           // doesn't activate when a falling cell touches it
    land(g);finish(g);
    assert.equal(g.score,10);
    assert.equal(g.board.at(-1)[3],2);
    assert.equal(g.board[10][4],3);
    assert.equal(g.board.at(-1)[5],4);
    assert.deepEqual([g.board[6][1],g.board[9][2],g.board[11][4]],[5,6,7]);
  }
});
test('empty bomb cannot start gravity and a wall cannot wrap onto the opposite edge',()=>{
  for(const carry of [false,true]){
    const g=new FunGame(undefined,null,0,carry);
    equip(g,'bomb',0);g.board.at(-2)[2]=4;
    land(g);finish(g);
    assert.equal(g.board.at(-2)[2],4);
    equip(g,'bolt',0);g.board[6][0]=1;g.board[6][7]=2;
    land(g);finish(g);
    assert.equal(g.board[6][7],2);
  }
});
test('a lightning strike pulls both sides, carrying only continuous stacks in 1.82',()=>{
  for(const carry of [false,true])for(let size=0;size<4;size++){
    let g=new FunGame(undefined,null,size,carry);
    const x=Math.floor(g.width/2),y=g.height-5;
    equip(g,'bolt',x);
    const a=g.area(),left=a.x-1,right=a.x+a.w;
    g.board[y].fill(1,a.x,right);
    g.board[y][left]=2;g.board[y][right]=3;
    for(let j=5;j<y;j++)g.board[j][left]=4;
    g.board[3][left]=5;g.board[y-2][left-1]=6;
    g.board[y+1][right+1]=7;
    land(g);g.tick(strikeTime);g.tick(1);
    g=new FunGame(undefined,g.snapshot(),size,carry);
    finish(g);
    assert.equal(g.board.at(-1)[left],2);
    assert.equal(g.board.at(-1)[right],3);
    assert.equal(g.board[5][left],carry?0:4);
    assert.equal(g.board.at(-2)[left],carry?4:0);
    assert.deepEqual([g.board[3][left],g.board[y-2][left-1],g.board[y+1][right+1]],[5,6,7]);
  }
});
test('a laser releases all cells above even on a miss, but never the unsupported cells below',()=>{
  for(const carry of [false,true])for(const hit of [false,true]){
    const g=new FunGame(undefined,null,0,carry);
    equip(g,'laser',3);
    g.board[8][3]=1;
    if(hit)g.board[7][2]=7;
    g.board[1][0]=2;g.board[4][0]=3;
    g.board[5][7]=4;g.board[10][7]=5;g.board[9][2]=6;
    land(g);assert.equal(g.p.y,7);
    finish(g);
    assert.deepEqual([g.board[8][3],g.board[10][7],g.board[9][2]],[1,5,6]);
    assert.deepEqual([g.board.at(-1)[0],g.board.at(-2)[0],g.board[9][7]],[3,2,4]);
    assert.deepEqual([g.score,g.lines,g.energy],[hit?5:0,0,0]);
  }
});
test('an ordinary row clear compresses stationary cells once without reactivating them',()=>{
  for(const carry of [false,true]){
    const g=new FunGame(undefined,null,0,carry);
    equip(g,'laser',1);
    g.board.at(-1).fill(1,1);
    g.board.at(-7)[1]=2; // supports the laser over an empty row
    g.board.at(-4)[7]=3; // outside the laser zone, floating
    g.board.at(-10)[0]=4;
    land(g);finish(g);
    assert.deepEqual([g.lines,g.score,g.energy],[1,100,1]);
    assert.deepEqual([g.board.at(-6)[1],g.board.at(-3)[7]],[2,3]);
  }
});
test('four successful other casts unlock the laser, random pieces and rejected casts do not count',()=>{
  let g=new FunGame();
  g.energy=g.capacity;
  assert.ok(g.cast('laser'));land(g);finish(g);
  assert.equal(g.laserWait,4);
  for(const p of powers){
    equip(g,p,0);land(g);finish(g);
    assert.equal(g.laserWait,4);
  }
  for(let remaining=4;remaining>0;remaining--){
    g.energy=g.capacity;
    const before=g.snapshot();
    assert.equal(g.cast('laser'),false);
    assert.equal(g.cast('invalid'),false);
    assert.equal(g.snapshot(),before);
    assert.ok(g.cast('bomb'));
    g=new FunGame(undefined,g.snapshot());
    assert.equal(g.laserWait,remaining-1);
    land(g);finish(g);
    assert.equal(g.laserWait,remaining-1);
  }
  g.energy=g.capacity;
  assert.ok(g.cast('laser'));
  assert.equal(g.laserWait,4);
  assert.equal(new FunGame().laserWait,0);
});
test('reject damaged fall selections and out-of-range laser counters',()=>{
  const g=cascade(true,[]);
  g.tick(strikeTime);
  const good=JSON.parse(g.snapshot());
  assert.equal(good.phase,'gravity');
  for(const change of [{laserWait:-1},{laserWait:5},{laserWait:0},{falling:[]},{falling:[0]},
                      {falling:[112]},{falling:[good.falling[0],good.falling[0]]}]){
    assert.throws(()=>new FunGame(undefined,JSON.stringify({...good,...change})));
  }
});
test('V1.8 in-flight collapses keep their original scope for one move, then use 1.82',()=>{
  const g=cascade(true,[]);
  g.tick(strikeTime);
  const old=JSON.parse(g.snapshot());
  old.version=3;delete old.falling;delete old.laserWait;
  const resumed=new FunGame(undefined,JSON.stringify(old));
  assert.equal(resumed.falling.length,old.board.flat().filter(Boolean).length);
  finish(resumed);
  assert.equal(resumed.laserWait,4);
  assert.equal(resumed.lines,2);
  assert.equal(resumed.energy,0);
  assert.equal(resumed.carryStacks,true);
  equip(resumed,'bolt',3);
  resumed.board[8][3]=1;resumed.board[8][4]=2;resumed.board[7][4]=5;resumed.board[4][1]=6;
  land(resumed);finish(resumed);
  assert.deepEqual([resumed.board.at(-1)[4],resumed.board.at(-2)[4],resumed.board[4][1]],[2,5,6]);
});
test('V1.8 empty gravity frame reaches the next normal piece after migration',()=>{
  const g=new FunGame();
  equip(g,'bomb',1);
  land(g);
  const s={...JSON.parse(g.snapshot()),version:3,phase:'gravity',delay:0};
  delete s.laserWait;delete s.falling;
  const restored=new FunGame(undefined,JSON.stringify(s));
  restored.tick(16);
  assert.equal(restored.power,null);
  assert.equal(restored.laserWait,0);
  assert.equal(restored.lines,0);
});
