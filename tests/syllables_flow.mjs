// Jedna podróż od MA-MA do WA-LI-ZECZ-KA. Przyspieszamy tylko zegar przejazdu.
export async function syllablesFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  const ctx=await browser.newContext({viewport:{width:360,height:740},hasTouch:true});
  try {
    const url="https://kids.local/pociag-glosek/index.html";
    const open=async stateBox=>{
      const page=await ctx.newPage();
      const {events,persistedState}=await attachKidsEnv(page,{stateBox});
      await page.goto(url);
      await startGame(page);
      await page.waitForFunction(()=>samples[0] && samples[1] && samples[2]);
      return {page,events,persistedState};
    };
    // Ciche stacje (silent_flow.mjs), zbędne wagony i bilety (tickets_flow.mjs) oraz rodziny sylab (families_flow.mjs) mają numery 35–288.
    // Tu są zaliczone, więc trasa je omija.
    const others=Array.from({length:254},(_,i)=>35+i);
    const {page,events,persistedState}=await open({raw:JSON.stringify({completed:others})});
    const choose=async (p,track,index)=>{
      await p.tap("#btnLevels");
      await p.tap(`[data-track="${track}"]`);
      if(index!=null) await p.tap(`[data-station="${index}"]`);
    };
    const play=async (p,route)=>{
      const {word,parts,taps}=await p.evaluate(route=>{
        if(routeOf(level)!==route || phase!=="build") throw Error("Nieoczekiwana trasa lub faza: "+level+" "+phase);
        if(!ART[wordKey(task.word)]) throw Error("Brak ilustracji "+task.word);
        const box=canvas.getBoundingClientRect();
        const point=b=>{
          if(!b || b.w<44 || b.h<44 || b.x<0 || b.y<0 || b.x+b.w>box.width+1 || b.y+b.h>box.height+1)
            throw Error("Wagonik poza planszą lub za mały: "+task.word+" "+JSON.stringify(b));
          return [box.x+b.x+b.w/2,box.y+b.y+b.h/2];
        };
        layout.tray.forEach(point);
        layout.track.forEach(point);
        const taps=[];
        task.parts.forEach((text,i)=>{
          if(slots[i]===text) return;
          if(slots[i]) taps.push(point(layout.track[i]));
          taps.push(point(layout.tray.find(car=>car.text===text)));
        });
        return {word:task.word,parts:task.parts,taps};
      },route);
      for(const [x,y] of taps) await p.touchscreen.tap(x,y);
      const solved=await p.evaluate(()=>{
        advance(8500);
        return phase==="done" && showWord===task.word;
      });
      assert(solved,"Nie da się ułożyć słowa "+word);
      await goNext(p,"#action");
      return {word,parts};
    };
    const problems=await page.evaluate(()=>{
      const bad=[];
      for(const [key,[start,duration,bank=0]] of Object.entries(SOUNDS)) {
        const track=samples[bank],rate=track.sampleRate;
        const wave=track.getChannelData(0).subarray(start*rate,(start+duration)*rate);
        const loud=part=>Math.sqrt(part.reduce((sum,v)=>sum+v*v,0)/part.length);
        if(start+duration>track.duration || !wave.some(v=>Math.abs(v)>.02)) bad.push(key);
        else if(loud(wave.subarray(-.015*rate))>.3*loud(wave)) bad.push(key+" urywa się w pół dźwięku");
      }
      for(const id of routes.syllables) for(const {parts,lang} of LEVELS[id][0].asks ? [] : LEVELS[id]) {
        if(lang!=="pl") bad.push(lang);
        for(const text of parts) {
          const nuclei=text.replace(/I(?=[AĄEĘOÓUY])/g,"").replace("AU","A").match(/[AĄEĘIOÓUY]/g);
          if(text.length<2 || nuclei?.length!==1 || !SOUNDS["pl"+text]) bad.push(text);
        }
      }
      return bad;
    });
    assert(!problems.length,"Podział lub nagranie sylab: "+problems.join(", "));
    const unique=new Set();
    for(let i=0;i<96;i++) {
      if(i===12 || i===20) await page.tap("#btnLang");
      if(i===84 || i===92) {
        const width=i===84?411:840;
        await page.setViewportSize({width,height:width===411?840:385});
        await page.waitForFunction(()=>W===innerWidth);
      }
      const {word,parts}=await play(page,"syllables");
      // O kolejności decydują poznane sylaby (sprawdza to families_flow.mjs), a nie sama długość słowa. Cztery sylaby są na końcu.
      assert((parts.length===4)===(i>79) && !unique.has(word),"Powtórka lub skok trudności: "+word);
      assert(events.speaks.some(s=>s.lang==="pl-PL" && s.text===word.toLowerCase()),"Nie przeczytano słowa "+word);
      unique.add(word);
    }
    assert(await page.evaluate(()=>level===routes.syllables[0] && saved.completed.length===278),"Koniec trasy przeniósł do głosek");
    assert(events.levels.length===24 && events.levels.every(l=>l.success),"Zaliczenia stacji sylab");
    // Powtarzanie tej samej pozycji nie rozwiąże SŁOŃ-CE. Sprawdzamy nową próbkę w czasie rzeczywistym.
    await choose(page,"syllables",24);
    const [x,y]=await page.evaluate(()=>{
      const b=layout.tray.find(car=>car.text==="SŁOŃ"),box=canvas.getBoundingClientRect();
      return [box.x+b.x+b.w/2,box.y+b.y+b.h/2];
    });
    await page.touchscreen.tap(x,y);
    await page.waitForFunction(()=>audio.state==="running" && voice?.buffer===samples[1],null,{timeout:4000});
    await page.touchscreen.tap(x,y);
    await page.waitForFunction(()=>phase==="build" && stats.mistakes===1,null,{timeout:6000});
    assert(events.levels.length===24 && await page.evaluate(()=>step===0 && slots.join("")==="SŁOŃSŁOŃ"),
      "Powtarzanie jednego wagonika zaliczyło zadanie");
    await choose(page,"syllables",17);
    for(let i=0;i<4;i++) {
      const {parts}=await play(page,"syllables");
      assert(parts.length===2 && parts.every(p=>p.length>1),"Losowa powtórka wprowadziła głoski");
    }
    for(const [key,index,count] of [["sounds",3,24],["english",12,16]]) {
      await choose(page,key,index);
      for(let i=0;i<count;i++) await play(page,key);
      assert(await page.evaluate(index=>level===index,index),"Pętla ćwiczeń zmieniła język lub trasę");
    }
    assert(events.progress.at(-1)?.done && events.progress.at(-1).score===288,"Błędna liczba ukończonych stacji");
    await choose(page,"free");
    assert(JSON.parse(persistedState.raw).level===16,"Wolna zabawa utraciła swój identyfikator");
    assert(!events.pageErrors.length,events.pageErrors.join(" "));
    await page.close();

    const legacy={level:3,done:7,lang:"en",progress:{3:{step:1,stats:{moves:3,hints:1,mistakes:1,seconds:4}}}};
    const old=await open({raw:JSON.stringify(legacy)});
    const p=old.page;
    assert(await p.evaluate(()=>level===routes.syllables[0] && ui==="pl" && saved.completed.join()==="0,1,2"),
      "Stary zapis po BU-TY powinien otworzyć po polsku pierwszą rodzinę sylab");
    await choose(p,"syllables",17);
    await p.tap("#btnHint");await p.tap("#btnHint");await p.tap("#btnReset");
    await choose(p,"sounds",3);
    assert(await p.evaluate(()=>task.word==="DOM" && stats.hints===1 && stats.mistakes===1),
      "Zniknął przerwany kurs głosek");
    await choose(p,"syllables",17);
    await p.close();
    const resumed=await open(old.persistedState);
    await resumed.page.tap("#btnHint");
    assert(resumed.events.actions.some(e=>e.action==="hint_blocked"),"Powrót ze stacji odnowił żarówki");
    assert(await resumed.page.evaluate(()=>stats.hints===2 && task.word==="MAPA" && !slots.some(Boolean)),
      "Podpowiedź przesunęła wagon albo zmieniła zadanie");
    await resumed.page.close();
    const skipped=await open({raw:JSON.stringify({level:8,done:7,lang:"pl"})});
    assert(await skipped.page.evaluate(()=>level===routes.syllables[0]),
      "Zapis z dawnej stacji sylab nie wrócił na pierwszą niezaliczoną");
    await skipped.page.close();
    assert(!old.events.pageErrors.length && !resumed.events.pageErrors.length && !skipped.events.pageErrors.length,"Błąd wznowienia");
    return "96 wyrazów z sylab, 40 z głosek, powtórki, zapis i dźwięk";
  } finally { await ctx.close(); }
}
