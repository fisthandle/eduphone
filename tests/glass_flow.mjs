// Od góry zdejmujemy tylko takie szybki, których widoczny nadruk pasuje do wzoru.
// Próbkujemy wnętrza plam barwnych, pomijając wygładzone brzegi. Solver zna tylko
// płótna widoczne na ekranie, bez opisów obrazków i kolejności z katalogu.
function findLayers() {
  const N=48;
  function sample(canvas) {
    const n=canvas.width, data=new Uint32Array(canvas.getContext("2d").getImageData(0,0,n,n).data.buffer);
    return Array.from({length:N*N},(_,i)=>{
      const x=Math.floor((i%N+.5)*n/N), y=Math.floor((Math.floor(i/N)+.5)*n/N);
      const p=y*n+x, color=data[p];
      if ([p-1,p+1,p-n,p+n].some(k=>data[k]!==color)) return -1;
      return color;
    });
  }
  const target=sample(document.querySelector("#model"));
  const canRotate=!document.querySelector("#rotateBtn").hidden;
  const plates=Array.from(document.querySelectorAll(".tile canvas")).flatMap((canvas,card)=>{
    let ink=sample(canvas);
    const turns=[];
    for (let turn=0;turn<(canRotate?4:1);turn++) {
      const wrong=[],right=[];
      ink.forEach((v,i)=>{
        if (v<=0 || target[i]===-1) return;
        (v===target[i]?right:wrong).push(i);
      });
      turns.push({card,turn,ink,right,wrong});
      const old=ink;
      ink=old.map((_,i)=>old[(N-1-i%N)*N+Math.floor(i/N)]);
    }
    return turns;
  });
  function search(covered,path) {
    if (target.every((c,i)=>c<=0 || covered[i])) return path;
    for (const {card,turn,ink,right,wrong} of plates) {
      if (path.some(layer=>layer.card===card) || wrong.some(i=>!covered[i]) || !right.some(i=>!covered[i])) continue;
      const next=ink.map((v,i)=>covered[i] || v!==0);
      const answer=search(next,[{card,turn},...path]);
      if (answer) return answer;
    }
  }
  return search([],[]);
}

export async function glassFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  const ctx=await browser.newContext({hasTouch:true,viewport:{width:360,height:740}});
  const url="https://kids.local/kolorowe-szybki/index.html";
  const stateBox={raw:""};
  async function open(stateBox) {
    const page=await ctx.newPage();
    const {events}=await attachKidsEnv(page,{stateBox});
    await page.goto(url);
    await startGame(page);
    return {page,events};
  }
  async function tap(p,selector) {
    const xy=await p.evaluate(sel=>{
      const element=document.querySelector(sel);
      if (!element || element.disabled) return;
      const r=element.getBoundingClientRect(), x=r.x+r.width/2, y=r.y+r.height/2;
      if (element.offsetWidth>=44 && element.offsetHeight>=44 && element.contains(document.elementFromPoint(x,y))) return [x,y]; // wciśnięty przycisk jest przez chwilę mniejszy
    },selector);
    if (!xy) throw Error("Niedostępny przycisk "+selector+" na obrazku "+await p.textContent("#lvlLabel"));
    await p.touchscreen.tap(...xy);
    await p.evaluate(() => {});
  }
  const tile=i=>".tile:nth-child("+(i+1)+")";
  async function play(p,answer) {
    for (const {card,turn} of answer) {
      await tap(p,tile(card));
      for (let i=0;i<turn;i++) await tap(p,"#rotateBtn");
    }
    await tap(p,"#checkBtn");
  }
  function clean(events) {
    const errors=[...events.pageErrors,...events.consoleErrors,...events.missingAssets];
    assert(!errors.length,errors.join(", "));
  }
  try {
    const {page,events}=await open(stateBox);
    const src=await page.locator(tile(2)).boundingBox(), dst=await page.locator("#picture").boundingBox();
    async function move() {
      await page.mouse.move(src.x+src.width/2,src.y+src.height/2);
      await page.mouse.down();
      await page.mouse.move(dst.x+dst.width/2,dst.y+dst.height/2,{steps:5});
    }
    await move();
    assert(await page.isVisible("#board.preview"),"Brak podglądu szybki");
    await page.evaluate(()=>window.dispatchEvent(new Event("blur")));
    await page.mouse.up();
    assert(await page.isHidden("#ghost") && !await page.locator(".tile[aria-pressed=true]").count(),"Utrata fokusu położyła szybkę");
    await move();
    await page.mouse.up();
    assert(await page.getAttribute(tile(2),"aria-pressed")==="true","Przeciągnięcie zgubiło szybkę");
    await tap(page,"#hintBtn");
    await tap(page,"#resetBtn");
    await tap(page,"#hintBtn");
    await tap(page,"#lvlLabel");
    await tap(page,"#more");
    await tap(page,"#levels button:first-child");
    // L9: słońce ma zajść za góry. Odwrotna kolejność tego samego zestawu nie pasuje.
    const order=await page.evaluate(findLayers);
    await play(page,order.slice().reverse());
    assert(events.levels.length===1 && !events.levels[0].success,"Odwrócone warstwy L9 nie zostały odróżnione");
    await tap(page,"#lvlLabel");
    await tap(page,"#easyBtn");
    await tap(page,"#hintBtn");
    await tap(page,"#btnLang");
    assert(events.speaks.at(-1)?.lang==="en-US","Zmiana języka nie odczytała celu");
    await tap(page,"#helpBtn");
    const help=events.speaks.at(-1).text, before=events.speaks.length;
    await tap(page,"#vSpeakBtn");
    await tap(page,"#vSpeakBtn");
    assert(events.speaks.length===before+2 && events.speaks.slice(before).every(s=>s.text===help),
      "Ręczna powtórka pomocy jest wyciszona");
    await tap(page,"#legend button:nth-child(8)");
    await tap(page,"#vPlayBtn");
    assert(events.stopSpeaks && events.speaks.at(-1)?.lang==="en-US","Pomoc po angielsku bądź wyciszenie nie działa");
    assert(events.actions.some(a=>a.action==="hint_blocked") && events.levels.length===1,"Żółw odnowił pomoc lub zaliczył próbę");
    clean(events);
    await page.close();

    const again=await open(stateBox);
    const p=again.page;
    assert(await p.textContent("#btnLang")==="EN" && (await p.textContent("#hintBtn")).includes("0"),"Utrata języka lub podpowiedzi po wznowieniu");
    await tap(p,"#shortcut");
    assert(await p.textContent("#lvlLabel")==="9" && await p.locator(".tile[aria-pressed=true]").count()===2,"Brak powrotu do próby L9");
    await tap(p,"#undoBtn");
    await tap(p,tile(order[1].card));
    await play(p,order);
    assert(again.events.levels.at(-1)?.success && again.events.levels.at(-1).mistakes===1,"Nie można poprawić obrazka");
    await tap(p,"#lvlLabel");
    await tap(p,"#prev");
    await tap(p,"#levels button:first-child");
    const either=await p.evaluate(findLayers);
    await play(p,either.slice().reverse());
    assert(again.events.levels.at(-1)?.success && again.events.levels.at(-1).hints===2,"Identyczny obraz w innej kolejności powinien być poprawny");
    await tap(p,"#resetBtn");
    await play(p,either);
    assert(again.events.levels.at(-1)?.success && !again.events.levels.at(-1).hints,"Samodzielna powtórka ma starą pomoc");
    clean(again.events);
    await p.close();

    // Dwie stałe pary potrafią trafić obrazki na początku bez porównywania wzorów.
    const blind=await open();
    for (let n=1;n<=4;n++) {
      const b=blind.page;
      await play(b,[{card:2},{card:0}]);
      if (!await b.isVisible("#board.complete")) {
        await tap(b,"#undoBtn");
        await tap(b,"#undoBtn");
        await play(b,[{card:1},{card:2}]);
      }
      if (!await b.isVisible("#board.complete")) break;
      const current=blind.events.actions.findLast(e=>e.action==="level_start");
      assert(JSON.parse(current.detail).scored===false,"Stała para szybek daje ocenę na L"+n);
      await goNext(b,"#checkBtn");
    }
    await blind.page.close();

    const run=await open();
    const q=run.page;
    const patterns=new Set();
    let moves=0;
    for (let n=1;n<=96;n++) {
      if (n===25 || n===65) await q.setViewportSize(n===25 ? {width:411,height:840} : {width:840,height:385});
      if (n===41) {
        await tap(q,"#lvlLabel");
        await tap(q,"#easyBtn");
        assert(await q.isHidden("#rotateBtn") && await q.locator(".tile").count()===3,
          "Żółw przy pierwszym obrocie powinien zostawić prosty wybór z trzech szybek");
        await tap(q,"#shortcut");
        assert(await q.textContent("#lvlLabel")==="41","Brak powrotu do pierwszego obrotu");
      }
      const answer=await q.evaluate(findLayers);
      const goals=run.events.speaks;
      assert(goals.length===Math.min(n,2)+Math.min(2,Math.max(0,n-40)) && !run.events.speakSeqs.length,
        "L"+n+": oczekiwano dwóch odczytów na każdą nową zasadę, otrzymano "+goals.length);
      if (n===42) assert(goals[0].text===goals[1].text && goals[2].text===goals[3].text &&
        goals[2].text!==goals[0].text && goals[2].text.includes("obracać"),"Nie ogłoszono obrotu szybek");
      const start=run.events.actions.findLast(e=>e.action==="level_start");
      assert(JSON.parse(start.detail).scored===(n>8),"Zła ocena rozgrzewki na L"+n);
      assert(answer?.length>=2 && answer.length<=4,"Solver nie potrafi odtworzyć wzoru "+n);
      const info=await q.evaluate(()=>{
        const a=document.querySelector("#model"), b=document.querySelector("#picture");
        const ar=a.getBoundingClientRect(), br=b.getBoundingClientRect();
        // Mała sygnatura obrazu pozwala wykryć identyczne wzory.
        const c=document.createElement("canvas");
        c.width=c.height=20;
        c.getContext("2d").drawImage(a,0,0,20,20);
        return {key:c.toDataURL(),same:ar.width===br.width && ar.y===br.y && ar.right<br.x,
          width:ar.width,tiles:document.querySelectorAll(".tile").length};
      });
      assert(info.same && info.width>=125 && info.tiles>answer.length && !patterns.has(info.key),"Wzór, okna lub nadmiarowe szybki na L"+n);
      patterns.add(info.key);
      const turns=answer.reduce((sum,c)=>sum+c.turn,0);
      assert(n<=40 ? turns===0 : turns>0,"Niewłaściwe wprowadzenie obrotu L"+n);
      // Sprawdzamy wszystkie szybki z pudełka bez oglądania wzoru.
      if (n>=5) {
        await q.evaluate(()=>{
          for (const b of document.querySelectorAll(".tile")) b.click();
          document.querySelector("#checkBtn").click();
        });
        assert(await q.isVisible("#checkBtn.retry"),"Ślepe dołożenie wszystkich szybek zaliczyło L"+n);
        await tap(q,"#resetBtn");
      }
      await play(q,answer);
      moves+=answer.length+turns;
      assert(await q.isVisible("#board.complete") && run.events.levels.at(-1)?.level===n && run.events.levels.at(-1)?.success,
        "Niedostępny lub odrzucony obrazek L"+n);
      await goNext(q,"#checkBtn");
    }
    assert(run.events.speaks.length===4 && run.events.levels.filter(l=>l.success).length===96 && run.events.progress.at(-1)?.done &&
      run.events.progress.at(-1).score===96 && await q.textContent("#lvlLabel")==="1","Niepełny album lub nie działa powtórka");
    clean(run.events);
    return patterns.size+" różnych obrazków, "+moves+" ruchów, 3 rozmiary, pomoc i powrót";
  } finally { await ctx.close(); }
}
