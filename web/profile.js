// Manual transfers only. Never export unrelated data from other games on this origin.
(() => {
  const panel=$('routes'), format='MyBlocks-profile-1';
  const keys=['settings','workshop',...stages.map(s=>'quest.'+s.id)];
  for(const m of ['classic','fun'])for(let i=0;i<BOARDS.length;i++)
    keys.push(slotKey('save',i,m),slotKey('stats',i,m));
  const snapshot=()=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(storagePrefix+k)]).filter(([,v])=>v!==null));
  function check(ok){if(!ok)throw Error('Invalid MyBlocks profile')}
  function decode(text){
    const file=JSON.parse(text);
    check(file?.format===format&&file.data?.constructor===Object&&Object.keys(file.data).length);
    const data={};
    let stars=0,works=0,games=0;
    for(const [key,value] of Object.entries(file.data)){
      check(keys.includes(key)&&typeof value==='string');
      const record=JSON.parse(value);
      check(record?.constructor===Object&&Object.keys(record).length);
      if(key==='settings'){
        const flags=['range','haptics','music','fx','muted','ghost','motion','rightBoard'];
        for(const [k,v] of Object.entries(record)){
          if(flags.includes(k))check(typeof v==='boolean');
          else if(k==='mode')check(['classic','fun'].includes(v));
          else if(k==='size')check(boardIndex(v)>=0);
          else if(k==='gear')check(Number.isInteger(v)&&!!RATES[v-1]);
          else if(k==='quest')check(Number.isInteger(v)&&!!stages[v-1]);
          else if(k==='sensitivity')check(Number.isInteger(v)&&!!SENSITIVITY[v]);
          else check(false);
        }
      }else if(key==='workshop'){
        check(record.v===1&&checkDraft(record.draft)&&Array.isArray(record.works)&&record.works.length<=workLimit);
        const clean=openLibrary(record,record.draft);
        works=clean.works.length;
        check(works===record.works.length&&!!clean.trash===!!record.trash);
        data[key]=JSON.stringify(clean);
        continue;
      }else if(key.startsWith('quest.')){
        const stage=stages[Number(key.slice(6))-1], {best,save}=record;
        check(best===null||([1,2,3].includes(best?.stars)&&Number.isInteger(best.steps)&&best.steps>=1&&
          best.steps<=stage.queue.length&&Number.isSafeInteger(best.ms)&&best.ms>=0));
        check(save===null||typeof save==='string'&&save.length>0);
        if(save)new ChallengeGame(stage,()=>{},save);
        stars+=best?.stars||0;
      }else if(key.includes('stats')){
        for(const k of ['score','lines','level','games'])check(Number.isSafeInteger(record[k])&&record[k]>=0);
      }else{
        const fun=key.startsWith('fun.');
        const saved=fun?new FunGame(()=>{},value):new LakeGame(()=>{},value);
        check(key===slotKey('save',saved.size,fun?'fun':'classic'));
        games++;
      }
      data[key]=value;
    }
    return {data,summary:'存档包含 '+games+' 局游戏、'+stars+' 颗星和 '+works+' 个工坊作品。'};
  }
  function status(message){
    $('fileStatus').hidden=!message;
    $('fileStatus').textContent=message;
  }
  let pending=null,serial=0;
  function reset(){
    serial++;pending=null;
    $('routeOptions').hidden=false;$('confirmTransfer').hidden=true;
    $('saveFile').value='';status('');
  }
  panel.addEventListener('close',reset);
  $('cancelTransfer').onclick=()=>{reset();$('importGame').focus()};
  $('exportGame').onclick=$('copyBefore').onclick=()=>{
    try{
      const data=Object.fromEntries(keys.map(k=>[k,load(k)]).filter(([,v])=>typeof v==='string'));
      if(!Object.keys(data).length){status('还没有可导出的存档。');return}
      const file=new Blob([JSON.stringify({format,data})],{type:'application/json'});
      const link=document.createElement('a');
      link.href=URL.createObjectURL(file);
      link.download='MyBlocks-'+new Date().toISOString().slice(0,19).replace(/:/g,'-')+'.json';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      status('请保管好下载的 JSON 存档文件。');
    }catch{status('未能导出，请检查浏览器的下载权限。')}
  };
  $('importGame').onclick=()=>{
    if(offlineStorage){status('存储受限，暂时无法导入。');return}
    $('saveFile').value='';$('saveFile').click();
  };
  $('saveFile').onchange=async e=>{
    const file=e.target.files[0],id=++serial;
    if(!file)return;
    try{
      check(file.size<=1024*1024);
      const text=await file.text();
      if(!panel.open||id!==serial)return;
      const {data,summary}=decode(text);
      pending={data,before:snapshot()};status('');
      $('fileInfo').textContent=summary;
      $('routeOptions').hidden=true;$('confirmTransfer').hidden=false;
      panel.scrollTop=0;$('cancelTransfer').focus({preventScroll:true});
    }catch{reset();status('文件无效或不兼容，原存档未改动。')}
  };
  function replace(data,before){
    // Reserve space for all incoming values before touching any existing record.
    const testKey=storagePrefix+'transfer-space';
    localStorage.setItem(testKey,JSON.stringify(data)+storagePrefix.repeat(Object.keys(data).length));
    localStorage.removeItem(testKey);
    const written=[];
    try{
      for(const [k,value] of Object.entries(data)){
        if(before[k]===value)continue;
        localStorage.setItem(storagePrefix+k,value);
        written.push(k);
      }
      for(const k of Object.keys(before))if(!(k in data)){
        localStorage.removeItem(storagePrefix+k);
        written.push(k);
      }
    }catch(error){
      for(const k of written.reverse()){
        if(k in before)localStorage.setItem(storagePrefix+k,before[k]);
        else localStorage.removeItem(storagePrefix+k);
      }
      throw error;
    }
  }
  $('applyTransfer').onclick=()=>{
    if(!pending)return;
    const {before,data}=pending;
    try{
      if(offlineStorage||JSON.stringify(before)!==JSON.stringify(snapshot())){
        reset();status('本地存档已变化，请重新导入。');return;
      }
      replace(data,before);
    }catch{reset();status('未能导入，请检查存储空间。');return}
    location.reload();
  };
})();
