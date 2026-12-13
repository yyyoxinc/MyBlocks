const {LakeGame,FORMS,BAG,BOARDS,RATES,SPEED,rotate}=require('../src/engine');
const test=require('node:test'), assert=require('node:assert/strict');
function at(g,id,x,y,cells=FORMS[id]){g.p={id,x,y,cells}}
function clear(g,n){
  const H=g.height;
  for(let i=H-n;i<H;i++){g.board[i].fill(2);g.board[i][0]=0}
  at(g,n===1?5:n===2?2:1,0,H-n,Array.from({length:n},(_,i)=>[0,i]));
  g.act('drop');
  assert.equal(g.clearing.length,n);
  assert.equal(g.act('left'),false);
  g.tick(249);assert(g.busy);g.tick(1);assert(!g.busy);
}
test('一袋中各种形状数量正确',()=>{
  const g=new LakeGame();
  assert.deepEqual([g.p.id,g.next,...g.bag].sort(),BAG.slice().sort());
});
test('触底 500 毫秒锁定，不能穿墙',()=>{
  const g=new LakeGame(); at(g,2,0,g.height-1);
  assert(!g.act('left'));assert(!g.act('soft'));
  g.tick(499);assert(!g.board[g.height-1][0]);
  g.act('right');g.tick(499);assert(!g.board[g.height-1][1]);g.tick(1);assert(g.board[g.height-1][1]);
});
test('旋转四次复原，右墙底边踢墙仍合法',()=>{
  const g=new LakeGame();
  for(const f of FORMS)assert.deepEqual(rotate(rotate(rotate(rotate(f,1),1),1),1),f);
  at(g,1,g.width-1,g.height-3,rotate(FORMS[1],1));assert(g.act('ccw'));assert(g.fits(g.p));
  at(g,1,0,g.height-1);assert(g.act('cw'));assert(g.fits(g.p));
});
test('单、双、三消与连续得分，升至顶级',()=>{
  const g=new LakeGame();
  clear(g,1);clear(g,2);clear(g,3);assert.equal(g.score,1150);
  clear(g,3);clear(g,1);assert.equal(g.level,2);
  const last=g.score;clear(g,1);assert.equal(g.score-last,450);
  for(let i=0;i<30;i++)clear(g,3);
  assert.equal(g.level,10);assert.equal(SPEED[g.level-1],150);
});
test('消行 4 次充能，星星不能重复使用',()=>{
  const g=new LakeGame();clear(g,3);assert(!g.act('star'));clear(g,1);
  at(g,3,2,0);assert(g.act('star'));assert.equal(g.p.id,5);
  assert.equal(g.energy,0);assert(!g.act('star'));
});
test('加速与直落，生成位置堵塞即结束',()=>{
  const g=new LakeGame();at(g,2,0,0);
  g.next=5;g.board[0][Math.floor((g.width-1)/2)]=1;g.act('soft');g.act('drop');assert.equal(g.score,2*(g.height-1)-1);
  assert(g.over);assert(!g.act('drop'));
});
test('中途及消行动画中可恢复，损坏存档被拒绝',()=>{
  const g=new LakeGame();g.act('soft');
  assert.equal(new LakeGame(()=>{},g.snapshot()).snapshot(),g.snapshot());
  g.board[g.height-1].fill(1);g.board[g.height-1][0]=0;at(g,5,0,g.height-1);g.act('drop');
  const b=new LakeGame(()=>{},g.snapshot());b.tick(250);assert.equal(b.lines,1);
  assert.throws(()=>new LakeGame(()=>{},'{}'));
});
test('100 局连续落子、随机旋转与存档读取',()=>{
  let seed=21;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<100;i++){
    let g=new LakeGame(()=>{},null,i%BOARDS.length);
    for(let j=0;j<300&&!g.over;j++){
      for(let k=0;k<8;k++)g.act(['left','right','cw','ccw','soft','star'][Math.floor(rand()*6)]);
      assert(g.fits(g.p));g.act('drop');
      if(!g.over){g=new LakeGame(()=>{},g.snapshot());g.tick(250)}
      assert.equal(g.board.length,g.height);assert(g.board.every(r=>r.length===g.width));
    }
    assert(g.over);
  }
});

test('四种棋盘的生成、底部碰撞、消行、存档',()=>{
  [[8,14],[12,22],[20,36],[50,90]].forEach(([w,h],size)=>{
    const g=new LakeGame(()=>{},null,size);
    assert.equal(g.width,w);assert.equal(g.height,h);
    assert.equal(g.landing(),h-1-Math.max(...g.p.cells.map(c=>c[1])));
    clear(g,3);assert.equal(g.lines,3);
    const b=new LakeGame(()=>{},g.snapshot());
    assert.equal(b.size,size);assert.equal(b.board.length,h);assert.equal(b.board[0].length,w);
    assert.throws(()=>new LakeGame(()=>{},JSON.stringify({...JSON.parse(g.snapshot()),size:BOARDS[(size+1)%BOARDS.length].slot})));
  });
});
test('V1.0 存档自动识别为迷你棋盘',()=>{
  const s=JSON.parse(new LakeGame(()=>{},null,0).snapshot());
  s.version=1;delete s.size;
  const g=new LakeGame(()=>{},JSON.stringify(s));
  assert.equal(g.size,0);assert.deepEqual(g.board,s.board);
});
// Expected first-level milliseconds per cell for 8, 12, 20 and 50 columns.
const normalPeriods=[1200,800,480,192];
test('四种棋盘 × 五档 × 十级下落间隔，锁定和消行动画不随倍率变化',()=>{
  assert.deepEqual(RATES,[.75,1,2.5,5,10]);
  const levels=[1,.9,.8,.7,.6,.5,.4,.3,.2,.15];
  for(const [size,normal] of normalPeriods.entries()){
    for(const [i,rate] of RATES.entries()){
      for(const [level,factor] of levels.entries()){
        const g=new LakeGame(()=>{},null,size);g.lines=level*10;
        g.tick(normal*factor/rate-.1,i+1);assert.equal(g.p.y,0);
        g.tick(.2,i+1);assert.equal(g.p.y,1);
        g.board[g.height-1].fill(1);g.board[g.height-1][0]=0;at(g,5,0,g.height-1);
        g.tick(499,i+1);assert(!g.busy);g.tick(1,i+1);assert(g.busy);
        g.tick(249,i+1);assert(g.busy);g.tick(1,i+1);assert(!g.busy);
      }
    }
  }
});
test('四盘切档和续局均保留半格进度，与旧版存档单位一致',()=>{
  for(const [size,normal] of normalPeriods.entries()){
    const g=new LakeGame(()=>{},null,size);
    g.tick(normal/2);assert.equal(g.fall,500);
    const b=new LakeGame(()=>{},g.snapshot());
    b.tick(normal/20-.1,5);assert.equal(b.p.y,0);
    b.tick(.2,5);assert.equal(b.p.y,1);
  }
});
test('启示录一级，空棋盘单格从顶部落到底部的时间',()=>{
  for(const [size,ms] of [1560,1680,1680,1708.8].entries()){
    const g=new LakeGame(()=>{},null,size);
    at(g,5,0,0);
    let elapsed=0;
    while(elapsed+16<ms-.1){g.tick(16,5);elapsed+=16}
    g.tick(ms-.1-elapsed,5);assert.equal(g.p.y,g.height-2);
    g.tick(.2,5);assert.equal(g.p.y,g.height-1);
  }
});
test('50 列启示录十级，低帧率下仍按 2.88 毫秒一格累计下落',()=>{
  const g=new LakeGame(()=>{},null,3);g.lines=90;
  g.tick(80,5);assert.equal(g.p.y,27);
  g.tick(80,5);assert.equal(g.p.y,55);
});

test('启示录十级卡帧仍逐格碰撞，移开障碍后不补落',()=>{
  for(let size=0;size<BOARDS.length;size++){
    const g=new LakeGame(()=>{},null,size);
    g.lines=90;at(g,5,2,0);g.board[3][2]=1;
    g.tick(80,5);assert.equal(g.p.y,2);
    const resumed=new LakeGame(()=>{},g.snapshot());
    assert(resumed.act('right'));resumed.tick(1,5);
    assert.equal(resumed.p.y,2);
    resumed.tick(normalPeriods[size]*.15/10-1.1,5);assert.equal(resumed.p.y,2);
    resumed.tick(.2,5);assert.equal(resumed.p.y,3);
  }
});

test('存档编号与菜单顺序独立，旧标准编号保留不用',()=>{
  assert.deepEqual(BOARDS.map(b=>b.slot),[0,2,3,4]);
  assert.deepEqual(BOARDS.map(b=>b.name),['迷你','标准','超阶','你确定?']);
  const old=JSON.parse(new LakeGame().snapshot());
  assert.equal(old.size,2);
  old.size=1;
  old.board=Array.from({length:18},()=>Array(10).fill(0));
  assert.throws(()=>new LakeGame(()=>{},JSON.stringify(old)),/棋盘规格/);
});
