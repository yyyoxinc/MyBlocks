const test=require('node:test');
const assert=require('node:assert/strict');
const {folio}=require('../workshop/templates');
const {draftOf,makeCode}=require('../workshop/rules');
const {openLibrary,workLimit,workName,findWork,uniqueName,availableName,saveWork,removeWork,restoreWork,
  verifiedDraft}=require('../workshop/library');
const fresh=()=>openLibrary(null,folio[0].draft);
const reload=p=>openLibrary(JSON.parse(JSON.stringify(p)),folio[2].draft);
const verified=({draft,moves})=>({draft:draftOf(draft),proof:makeCode(draft,moves)});

test('draft, original and copies stay independent across reloads',()=>{
  const p=fresh(),source=verified(folio[0]);
  const a=saveWork(p,'  心愿湖  ',source);
  source.draft.queue.push(3);
  assert.notDeepEqual(a.draft,source.draft);
  const b=saveWork(p,'支流',source);
  assert.equal(b.proof,'');
  assert.equal(a.name,'心愿湖');
  assert.equal(reload(p).active,b.id);
  assert.deepEqual(reload(p).works,p.works);
  const c=saveWork(p,'新湖',verified(folio[1]),a.id);
  assert.equal(c.id,a.id);
  assert.equal(p.works.length,2);
  assert.deepEqual(findWork(p,a.id),c);
  assert.throws(()=>saveWork(p,'新湖',source));
  assert.throws(()=>uniqueName(p,'   '));
});
test('recover a deleted work even when its name was reused after deletion',()=>{
  let p=fresh();
  const a=saveWork(p,'秋天',verified(folio[3]));
  assert.ok(removeWork(p,a.id));
  assert.equal(p.active,0);
  saveWork(p,'秋天',p);
  p=reload(p);
  const recovered=restoreWork(p);
  assert.equal(recovered.id,a.id);
  assert.equal(recovered.proof,a.proof);
  assert.notEqual(recovered.name,'秋天');
  assert.equal(p.works.length,2);
  assert.equal(p.trash,null);
  assert.equal(removeWork(p,600),false);
  assert.throws(()=>restoreWork(p));
});
test('damaged works and proofs cannot invalidate other records',()=>{
  const p=fresh();
  const a=saveWork(p,'小船',verified(folio[1]));
  saveWork(p,'灯塔',verified(folio[2]));
  p.works.push(null,{...a,id:5,name:'不可用',draft:null},a);
  a.proof='MB1-bad';
  const copy=reload(p);
  assert.equal(copy.works.length,2);
  assert.equal(findWork(copy,a.id).proof,'');
  assert.ok(copy.works[0].proof);
  assert.equal(verifiedDraft(folio[0].draft,copy.works[0].proof),'');
  assert.deepEqual(openLibrary({v:2},p.draft),fresh());
});
test('name and capacity bounds, renaming and overwrite at capacity',()=>{
  const p=fresh();
  assert.equal(workName(' 🎏\u202e小\n溪 '),'🎏小溪');
  assert.equal([...workName('🎏'.repeat(32))].length,16);
  for(let i=0;i<workLimit;i++)saveWork(p,availableName(p),p);
  assert.equal(p.works.length,workLimit);
  assert.throws(()=>saveWork(p,'多余',p));
  saveWork(p,'改写',p,p.active);
  assert.equal(p.works[0].name,'改写');
  assert.equal(p.works.length,workLimit);
  assert.deepEqual(reload(p),p);
});
