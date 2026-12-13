const {LakeGame,FORMS,BAG,W,H,SPEED,rotate}=require('../src/engine');
const test=require('node:test'), assert=require('node:assert/strict');
function at(g,id,x,y,cells=FORMS[id]){g.p={id,x,y,cells}}
function clear(g,n){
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
  const g=new LakeGame(); at(g,2,0,13);
  assert(!g.act('left'));assert(!g.act('soft'));
  g.tick(499);assert(!g.board[13][0]);
  g.act('right');g.tick(499);assert(!g.board[13][1]);g.tick(1);assert(g.board[13][1]);
});
test('旋转四次复原，右墙底边踢墙仍合法',()=>{
  const g=new LakeGame();
  for(const f of FORMS)assert.deepEqual(rotate(rotate(rotate(rotate(f,1),1),1),1),f);
  at(g,1,7,11,rotate(FORMS[1],1));assert(g.act('ccw'));assert(g.fits(g.p));
  at(g,1,0,13);assert(g.act('cw'));assert(g.fits(g.p));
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
  g.next=5;g.board[0][3]=1;g.act('soft');g.act('drop');assert.equal(g.score,25);
  assert(g.over);assert(!g.act('drop'));
});
test('中途及消行动画中可恢复，损坏存档被拒绝',()=>{
  const g=new LakeGame();g.act('soft');
  assert.equal(new LakeGame(()=>{},g.snapshot()).snapshot(),g.snapshot());
  g.board[13].fill(1);g.board[13][0]=0;at(g,5,0,13);g.act('drop');
  const b=new LakeGame(()=>{},g.snapshot());b.tick(250);assert.equal(b.lines,1);
  assert.throws(()=>new LakeGame(()=>{},'{}'));
});
test('100 局连续落子、随机旋转与存档读取',()=>{
  let seed=21;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<100;i++){
    let g=new LakeGame();
    for(let j=0;j<300&&!g.over;j++){
      for(let k=0;k<8;k++)g.act(['left','right','cw','ccw','soft','star'][Math.floor(rand()*6)]);
      assert(g.fits(g.p));g.act('drop');
      if(!g.over){g=new LakeGame(()=>{},g.snapshot());g.tick(250)}
      assert.equal(g.board.length,H);assert(g.board.every(r=>r.length===W));
    }
    assert(g.over);
  }
});
