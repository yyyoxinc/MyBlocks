const {BoardSwipe}=require('../src/gesture');
const test=require('node:test'), assert=require('node:assert/strict');
function run(points,cell=20,sensitivity=1){
  const g=new BoardSwipe(0,0,0,cell,sensitivity);
  return points.flatMap(([x,y,t],i)=>g.sample(x,y,t,i===points.length-1));
}
test('不同格宽和灵敏度：左偏、右偏或末段晃动不会换列',()=>{
  for(const cell of [3,5,10,16,20,25,32,55])for(const setting of [0,1,2])for(const side of [-1,1]){
    for(let drift=0;drift<=50;drift++){
      const v=drift*side;
      assert.deepEqual(run([[.2*v,20,24],[.6*v,60,65],[v,100,108],[-v,114,135]],cell,setting),['drop']);
    }
  }
});
test('先横移后转向，保留横移落点，直落使用转向后的计时',()=>{
  for(const dir of [1,-1]){
    const move=dir===1?'right':'left';
    const result=run([[20*dir,2,70],[40*dir,6,440],[40*dir,7,790],[47*dir,30,815],[65*dir,86,900]]);
    assert.deepEqual(result,[move,move,'drop']);
  }
});
test('独立滑动，没收到中间事件也能直落',()=>{
  assert.deepEqual(run([[28,100,110]]),['drop']);
  assert.deepEqual(run([[100,3,150]]),Array(5).fill('right'));
});
test('回拖能向反方向移，斜向或慢滑不误直落',()=>{
  assert.deepEqual(run([[20,0,50],[0,0,80],[0,0,120]]),['right','left']);
  assert.deepEqual(run([[42,44,120]]),[]);
  assert.deepEqual(run([[2,16,100],[11,42,280],[22,60,500]]),['soft','soft','soft']);
});
test('高灵敏度易移动，低灵敏度过滤较大横偏',()=>{
  assert.deepEqual(run([[13,1,40],[13,0,100]],20,2),['right']);
  assert.deepEqual(run([[13,1,40],[20,90,140]],20,0),['drop']);
});
test('轻点、长按、拖回起点、重复抬手',()=>{
  assert.deepEqual(run([[4,5,120]]),['cw']);
  assert.deepEqual(run([[1,1,800]]),[]);
  assert.deepEqual(run([[3,29,60],[0,0,100]]),[]);
  const g=new BoardSwipe(0,0,0,22);
  assert.deepEqual(g.sample(2,68,80),[]);assert(g.ready);
  assert.deepEqual(g.sample(4,87,100,true),['drop']);
  assert.deepEqual(g.sample(4,87,108,true),[]);
});
test('先按住瞄准再下甩，连续轨迹的末段可以微偏',()=>{
  assert.deepEqual(run([[20,2,80],[22,18,830],[40,95,930]]),['right','drop']);
  assert.deepEqual(run([[0,16,580],[0,65,640]]),['drop']);
});
test('高频横滑不会错过触发点',()=>{
  const samples=Array.from({length:34},(_,i)=>[i+1,0,i*4]);
  assert.deepEqual(run(samples),['right','right']);
});
test('大棋盘保留下甩容错，单次横滑可从中心抵达两端并回拖',()=>{
  for(const [width,cell] of [[50,3],[50,4.7],[50,12],[20,9],[20,19]]){
    for(const sense of [0,1,2])for(const side of [1,-1]){
      const g=new BoardSwipe(0,0,0,cell,sense,width);
      assert.deepEqual(g.sample(side*6,18,20),[]);
      assert.deepEqual(g.sample(side*42,102,100,true),['drop']);
      const drag=new BoardSwipe(0,0,0,cell,sense,width);
      const moves=drag.sample(side*cell*width/2,0,100);
      assert(moves.length>=width/2);
      assert(moves.every(m=>m===(side===1?'right':'left')));
      assert.equal(drag.sample(0,0,180,true).length,moves.length);
    }
  }
});
