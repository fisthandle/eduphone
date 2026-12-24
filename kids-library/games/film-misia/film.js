"use strict";
// Film: taśma to kolejne czynności na jednym małym świecie. Czynność udaje się, gdy świat na nią pozwala.
// Dobra kolejność nie jest nigdzie zapisana: wynika z tego, co każda czynność zastaje i co po sobie zostawia.

const STORIES = {};
const holds = (state,key,value) => (state[key] || 0)===value;
// Pierwsza rzecz, której czynności brakuje; undefined, gdy wszystko jest na miejscu.
const missing = (act,state) => Object.keys(act.needs || {}).find(key => !holds(state,key,act.needs[key]));

function step(story,state,id) {
  const act = STORIES[story].acts[id], lack = missing(act,state);
  return {id,story,lack,ok:!lack,from:state,to:lack ? {...state,...act.slip} : {...state,...act.does}};
}
// Cała taśma na stanie początkowym. Kadr z innego filmu gra swoją scenę, a tutaj nic nie zmienia.
function shoot(story,start,strip) {
  let state = start;
  return strip.map(frame => {
    if (frame.story!==story) return {...step(frame.story,frame.state,frame.id),alien:true,ok:false,to:state};
    const shot = step(story,state,frame.id);
    state = shot.to;
    return shot;
  });
}
const opening = (story,before=[]) => before.reduce((state,id) => step(story,state,id).to,{...STORIES[story].start});
