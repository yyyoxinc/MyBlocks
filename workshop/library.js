// Saved works are snapshots. Drawing edits the draft only, even after opening a work.
const shelfRules=typeof module==='undefined'?{draftOf,checkDraft,readCode}:require('./rules');
const workLimit=48;
function workName(value){
  if(typeof value!=='string')return '';
  const text=value.replace(/[\x00-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'').trim();
  return Array.from(text.normalize('NFC')).slice(0,16).join('');
}
function verifiedDraft(d,code){
  if(!code)return '';
  try{
    const item=shelfRules.readCode(code);
    if(JSON.stringify(item.draft)===JSON.stringify(shelfRules.draftOf(d)))return item.code;
  }catch{}
  return '';
}
function openLibrary(data,initial){
  const p={v:1,active:0,next:1,draft:shelfRules.draftOf(initial),proof:'',works:[],trash:null};
  if(!data||data.v!==1)return p;
  if(shelfRules.checkDraft(data.draft)){
    p.draft=shelfRules.draftOf(data.draft);
    p.proof=verifiedDraft(p.draft,data.proof);
  }
  const ids=new Set(),names=new Set();
  function decode(item,deleted=false){
    if(!item||!Number.isSafeInteger(item.id)||item.id<=0||item.id>1e9||ids.has(item.id)||
        !workName(item.name)||!shelfRules.checkDraft(item.draft))return null;
    const name=workName(item.name);
    if(!deleted&&names.has(name))return null;
    names.add(name);ids.add(item.id);
    p.next=Math.max(p.next,item.id+1);
    return {id:item.id,name,draft:shelfRules.draftOf(item.draft),proof:verifiedDraft(item.draft,item.proof)};
  }
  if(Array.isArray(data.works))p.works=data.works.slice(0,workLimit).map(item=>decode(item)).filter(Boolean);
  if(ids.has(data.active))p.active=data.active;
  p.trash=decode(data.trash,true);
  if(Number.isSafeInteger(data.next)&&data.next>=p.next&&data.next<=1e9)p.next=data.next;
  return p;
}
function findWork(p,id){return p.works.find(file=>file.id===id)}
function uniqueName(p,name,id=0){
  const clean=workName(name);
  if(!clean)throw Error('请输入关卡名称');
  if(p.works.some(file=>file.id!==id&&file.name===clean))throw Error('已有同名关卡，请换个名字');
  return clean;
}
function availableName(p,base){
  const names=new Set(p.works.map(item=>item.name));
  if(base&&workName(base)&&!names.has(workName(base)))return workName(base);
  for(let n=1;n<=workLimit+1;n++){
    const suffix=' '+String(n).padStart(2,'0');
    const name=Array.from(workName(base)||'关卡').slice(0,16-suffix.length).join('')+suffix;
    if(!names.has(name))return name;
  }
}
function saveWork(p,name,source,id=0){
  const clean=uniqueName(p,name,id);
  if(!shelfRules.checkDraft(source.draft))throw Error('无法保存这份草稿');
  if(id&&!findWork(p,id))throw Error('原件已移除，请另存一份');
  if(!id&&p.works.length>=workLimit)throw Error('作品已满，请先腾出一个位置');
  const item={id:id||p.next++,name:clean,draft:shelfRules.draftOf(source.draft),
    proof:verifiedDraft(source.draft,source.proof)};
  if(id)p.works=p.works.filter(file=>file.id!==id);
  p.works.unshift(item);
  p.active=item.id;
  return item;
}
function removeWork(p,id){
  const item=findWork(p,id);
  if(!item)return false;
  p.works=p.works.filter(file=>file.id!==id);
  if(id===p.active)p.active=0;
  p.trash=item;
  return true;
}
function restoreWork(p){
  if(!p.trash)throw Error('没有可以恢复的作品');
  if(p.works.length>=workLimit)throw Error('作品已满');
  const item=p.trash;
  item.name=availableName(p,item.name);
  p.works.unshift(item);
  p.trash=null;
  return item;
}
if(typeof module!=='undefined')module.exports={openLibrary,workLimit,workName,findWork,uniqueName,availableName,
  saveWork,removeWork,restoreWork,verifiedDraft};
