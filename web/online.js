// Keep both deployments self-contained. The other host is contacted only on a link click.
(() => {
  const panel=$('routes'), mirror=location.host===new URL('{{mirror}}').host;
  $('routeDescription').textContent=mirror?'备用线路 · 解压后打开 MyBlocks.html。':'主线路 · 离线版下载后用浏览器打开。';
  if(mirror){
    $('switchSite').href='{{primary}}';$('switchSite').textContent='切换到主线路';
    $('offlineGame').href='{{zip}}';$('offlineGame').textContent='下载离线包 · ZIP';
  }
  // The game listens for keyboard shortcuts on document. Don't pass dialog events through.
  for(const event of ['keydown','click','pointerdown'])panel.addEventListener(event,e=>e.stopPropagation());
  $('routeMenu').onclick=e=>{
    e.stopPropagation();panel.showModal();panel.scrollTop=0;
  };
  $('closeRoutes').onclick=()=>panel.close();

  function loadLake(retry=false){
    const lake=new Image();
    lake.onload=()=>{$('lake').style.backgroundImage='url("'+lake.src+'")'};
    lake.onerror=()=>{if(!retry)setTimeout(()=>loadLake(true),1500)};
    lake.decoding='async';
    lake.src='{{lake}}'+(retry?'?retry=1':'');
  }
  window.gameLoad(3);
  requestAnimationFrame(()=>loadLake());
  if(location.protocol!=='file:'&&'serviceWorker' in navigator){
    navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{
      $('cacheStatus').hidden=false;
    }).catch(()=>{}); // Browsers with storage disabled can still play.
  }
})();
