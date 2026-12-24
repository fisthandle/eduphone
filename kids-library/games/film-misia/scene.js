"use strict";
// Jeden kadr filmu: świat w danym stanie, czynność w chwili t i kamera.

const STAGE = [400,300];
function picture(g,w,h,{story,state,act,t=0,ok=true,lack,clock=0,cam}) {
  const tale = STORIES[story], view = cam || (act ? !ok && tale.acts[act].wide || tale.acts[act].cam : tale.cam);
  // Kamera stoi albo jedzie z miejsca na miejsce.
  const [x,y,zoom] = view[0][0]===undefined ? view : view[0].map((v,i) => lerp(v,view[1][i],ease(t)));
  g.save();
  g.beginPath();
  g.rect(0,0,w,h);
  g.clip();
  // Warstwa daleka porusza się mniej niż bliska: stąd głębia.
  const layer = (depth,draw) => {
    const z = 1+(zoom-1)*(.4+.6*depth);
    g.save();
    g.scale(w/STAGE[0],h/STAGE[1]);
    g.translate(STAGE[0]/2,STAGE[1]/2);
    g.scale(z,z);
    g.translate(-lerp(STAGE[0]/2,x,depth),-lerp(STAGE[1]/2,y,depth));
    draw(g);
    g.restore();
  };
  const wear = tale.scene({g,layer,s:state,act,t,ok,lack,clock});
  light(g,w,h,...(wear || []));
  g.restore();
}
