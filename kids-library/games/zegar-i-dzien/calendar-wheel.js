// Tarcza koła: drewno i mosiądz jak w zegarze, na niej dzień, tydzień albo rok. Rysuje ją raz na planszę.
const CalendarWheel = (() => {
  const TURN = Math.PI*2;
  const DAYS = ["#d8423d","#f08a2c","#f6ce3c","#58b257","#3b92dd","#8059c6","#ee7cb0"];
  const MONTHS = ["#8fc4ea","#a9d3ef","#b9d98a","#8fd06d","#f2a9c3","#5fbd62","#f5d24f","#efb23f","#e99140","#d8693a","#a98058","#7ea8d8"];
  // Promienie w polu 600 × 600: środek miejsca na obrazek, jego wielkość i środkowa część koła.
  function sizes(board) {
    if (board.wheel==="week") return {ring:158,pocket:52,hub:78};
    if (board.wheel==="year") return {ring:178,pocket:41,hub:114};
    return {ring:197,pocket:44,hub:138};
  }
  const color = (board,i) => (board.wheel==="week" ? DAYS : MONTHS)[i];
  function shade(hex,k) {
    const v = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16));
    return `rgb(${v.map(x => Math.round(k<0 ? x*(1+k) : x+(255-x)*k)).join(",")})`;
  }
  function wedge(c,from,to,inner,outer) {
    c.beginPath(); c.arc(0,0,outer,from-TURN/4,to-TURN/4); c.arc(0,0,inner,to-TURN/4,from-TURN/4,true); c.closePath();
  }
  // Napis po łuku, zwężany, gdy nie mieści się nad swoim miejscem.
  function caption(c,text,at,radius,room) {
    let size = 25;
    do c.font = `800 ${size--}px "Trebuchet MS",system-ui,sans-serif`; while (size>13 && c.measureText(text).width>room);
    let a = at-c.measureText(text).width/2/radius;
    for (const letter of text) {
      const half = c.measureText(letter).width/2/radius;
      a += half;
      c.save(); c.rotate(a); c.translate(0,-radius); c.fillText(letter,0,0); c.restore();
      a += half;
    }
  }
  function sky(c) {
    // Barwy nieba z okna rozłożone na dobę. Północ jest naprzeciw południa.
    const g = c.createConicGradient(-TURN/4,0,0);
    for (let h=0;h<=24;h+=.5) {
      const [top,bottom] = CalendarWindow.light(CalendarWindow.sun(264,h).height);
      g.addColorStop(h/24,`rgb(${top.map((v,i) => Math.round(v*.45+bottom[i]*.55)).join(",")})`);
    }
    return g;
  }
  function paint(canvas,board,names,rim) {
    const c = canvas.getContext("2d"), k = canvas.width/600, {ring,pocket,hub} = sizes(board);
    const at = CalendarRules.slots(board), n = at.length, step = TURN/n;
    c.setTransform(k,0,0,k,canvas.width/2,canvas.height/2);
    rim(c);
    const plain = ["plain","photo","shade"].includes(board.look), inner = 254;
    if (board.wheel==="day" || plain) {
      circle(c,0,0,inner,board.wheel==="day" && !plain ? sky(c) : gradient(c.createRadialGradient(0,0,90,0,0,254),"#fff8e4","#f3e2b9","#d9bd85"));
      if (board.wheel==="day" && !plain) for (let i=0;i<70;i++) {
        const a = (Math.sin(i*37)*.21)*TURN, r = 118+(Math.cos(i*13)*.5+.5)*132;
        circle(c,r*Math.sin(a),-r*Math.cos(a),i%5 ? 1.4 : 2.4,"#fff6cf");
      }
    } else for (let i=0;i<n;i++) {
      // Brakujący miesiąc nie zdradza się kolorem.
      const tone = names[i] ? color(board,i) : "#efdcae";
      wedge(c,(i-.5)*step,(i+.5)*step,60,inner);
      c.fillStyle = gradient(c.createRadialGradient(0,0,70,0,0,inner),shade(tone,.28),tone,shade(tone,-.16));
      c.fill();
    }
    if (board.wheel!=="day") for (let i=0;i<n;i++) {
      c.save(); c.rotate((i+.5)*step);
      c.fillStyle = "#6b451f66"; c.fillRect(-1,-inner,4,inner-70);
      c.fillStyle = plain ? "#c9a263" : "#ffeab0"; c.fillRect(-1.5,-inner,3,inner-70);
      c.restore();
    }
    // Strzałki pokazują, w którą stronę płynie czas.
    if (board.wheel==="week") for (let i=0;i<n;i++) {
      c.save(); c.rotate((i+.5)*step); c.translate(0,-ring);
      c.beginPath(); c.moveTo(-9,-15); c.lineTo(8,0); c.lineTo(-9,15);
      c.lineCap = c.lineJoin = "round";
      c.strokeStyle = "#5a3517a0"; c.lineWidth = 11; c.stroke();
      c.strokeStyle = "#fffaf0"; c.lineWidth = 6.5; c.stroke();
      c.restore();
    }
    for (let i=0;i<n;i++) {
      const a = CalendarRules.angle(board,i)/360*TURN;
      c.save(); c.rotate(a); c.translate(0,-ring);
      circle(c,0,3,pocket+4,"#5a35174d");
      circle(c,0,0,pocket+3.5,gradient(c.createLinearGradient(-pocket,-pocket,pocket,pocket),"#fff1b8","#c98a35","#fbe39c","#9a5f24"));
      circle(c,0,0,pocket-1,gradient(c.createRadialGradient(0,8,pocket*.3,0,0,pocket),"#fffaf0","#f7ecd2","#d6c096"));
      c.restore();
    }
    if (names.length && !plain) {
      c.textAlign = "center"; c.textBaseline = "middle";
      names.forEach((name,i) => {
        c.fillStyle = board.wheel==="week" && i!==2 && i!==1 ? "#ffffff" : "#3a2616";
        caption(c,name,i*step,board.wheel==="week" ? 232 : 242,step*232*.93);
      });
    }
    const brass = gradient(c.createLinearGradient(-hub,-hub,hub,hub),"#fff4c4","#d79a3f","#ffe9a8","#a3672a","#f3cd7c");
    circle(c,0,3,hub+5,"#5a351766");
    circle(c,0,0,hub+3,brass);
    circle(c,0,0,hub-3,gradient(c.createRadialGradient(-hub*.3,-hub*.4,6,0,0,hub),"#c98a4e","#99582b","#6f3a1a"));
  }
  return {paint,sizes,color};
})();
