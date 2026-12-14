// Isolate the editor's styles and controls. The game, workshop and audio share
// one animation loop. No second document or external assets are needed.
let workshopView=null;
function enterWorkshop(){
  if(view!=='home')return;
  closeSheet();
  const host=$('atelierHost');
  if(!workshopView){
    const root=host.attachShadow({mode:'open'});
    root.append($('studioKit').content.cloneNode(true));
    workshopView=createWorkshop(root);
  }
  view='studio';host.hidden=false;beat=0;
  syncUI();
  workshopView.enter();
}
function leaveWorkshop(){
  $('atelierHost').hidden=true;
  home();
  $('workshop').focus({preventScroll:true});
}
function createWorkshop(root){
  const $=id=>root.getElementById(id);
  const modal=$('modal'),canvas=$('board'),panel=$('panel'),body=$('bench');
  const board=canvas.getContext('2d');
  let noteTimer,room='edit',brush=2,stroke=null,cursor=null;
  /*studioModules*/
  return {enter,frame};
}
