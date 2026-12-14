window.addEventListener('resize',()=>{
  if(stroke)finishStroke();
  gesture=cursor=null;
  chapterBackground(palettes[room==='closet'?skinTry:progress.skin].scene);
});
window.addEventListener('blur',()=>{finishStroke();pauseRun()});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){finishStroke();pauseRun()}
  else checkDate();
});
window.addEventListener('pagehide',finishStroke);
document.fonts.ready.then(()=>{if(!run&&room==='edit')showBoard(draft,true)});
if(!unlockedSkin(progress.skin))progress.skin=0;
decorate();soundButton();refresh();saveStudio();
requestAnimationFrame(frame);
