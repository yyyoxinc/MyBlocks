// Sharing is always a local operation. The only clipboard write follows a button press.
function showCodeError(text){
  const e=$('shareStatus');e.textContent=text;e.className='warning';
}
function inspectCode(value){
  paste=value;
  try{incoming=readCode(value)}
  catch(err){showCodeError(err.message);return}
  paste=incoming.code;refresh();sound('hint');
}
async function copyCode(){
  const out=$('outCode');
  if(!out)return;
  out.focus();out.select();out.setSelectionRange(0,out.value.length);
  try{
    await navigator.clipboard.writeText(out.value);
    notifyPlayer('分享码已复制');
  }catch{
    try{if(document.execCommand('copy')){notifyPlayer('分享码已复制');return}}catch{}
    notifyPlayer('已选中分享码，可长按或按 Ctrl+C 复制');
  }
}
function renderShare(){
  const out=tab==='out',parcel=out?(progress.proof?readCode(progress.proof):null):incoming;
  const d=out?draft:parcel?.draft||folio[7].draft;
  const caption=parcel?'题号 '+parcel.stamp:out?'本机草稿':'示例 · 三盏灯';
  showBoard(d);
  $('caption').textContent=caption;
  let controls;
  if(out&&parcel){
    controls=title('check','已验证通关')+'<textarea id="outCode" aria-label="我的分享码" readonly rows="3" spellcheck="false"></textarea>'+
      '<p>只含关卡与通关走法。复制后自行发给朋友。</p>'+
      '<div class="pair">'+button('readOwn','试着收题')+button('copy','复制分享码','gold')+'</div>';
  }else if(out){
    controls=title('lock','先完成一次试玩')+
      '<p>在工坊里亲手解开这道题，就能拿到分享码。改过棋盘、队列或目标后需要重新验证。</p>'+
      '<div class="pair">'+button('receive','试试收题')+button('edit','去造关','gold')+'</div>';
  }else{
    controls=title('letter','粘贴分享码',button('sampleCode','填入示例','slim'))+
      '<textarea id="inputCode" aria-label="收到的分享码" maxlength="280" rows="3" placeholder="MB1-…" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea>'+
      '<p id="shareStatus" role="status">'+(parcel?'验证通过，已确认有解。':'验证后可以试玩，草稿会留在工坊。')+'</p>'+
      '<div class="pair">'+(parcel?button('clone','存到工坊')+button('guest',cue('play')+'开始解题','gold'):button('checkCode','验证分享码','gold'))+'</div>';
  }
  panel.innerHTML='<div class="frame parcel">'+
    '<div class="pair switch">'+button('send','发题','',pressed(out))+button('receive','收题','',pressed(!out))+'</div>'+
    title('flag',shortGoal(d))+'<p>'+d.queue.length+' 步 · '+BOARDS[d.size].width+' 列</p>'+pieceRow(d.queue)+'</div>'+
    '<div class="frame form">'+controls+'</div>';
  if($('outCode'))$('outCode').value=parcel.code;
  if($('inputCode'))$('inputCode').value=paste;
}
panel.addEventListener('input',e=>{
  if(e.target.id!=='inputCode')return;
  paste=e.target.value;
  if(incoming){
    const from=e.target.selectionStart,to=e.target.selectionEnd;
    incoming=null;refresh();
    $('inputCode').focus();$('inputCode').setSelectionRange(from,to);
  }
  $('shareStatus').className='';
  $('shareStatus').textContent='验证后可以试玩，草稿会留在工坊。';
});
function shareButton(act){
  switch(act){
    case 'send':case 'receive':
      tab=act==='send'?'out':'in';selectRoom('share');break;
    case 'readOwn':tab='in';inspectCode(progress.proof);break;
    case 'copy':copyCode();return;
    case 'sampleCode':inspectCode(makeCode(folio[7].draft,folio[7].moves));return;
    case 'checkCode':inspectCode($('inputCode').value);return;
    case 'guest':startRun('guest',incoming.draft,incoming);return;
    case 'clone':
      closeModal();
      loadDraft(incoming.draft);notifyPlayer('已存到工坊，可以撤销');break;
  }
}
