"use strict";

// Każda szybka ma nieprzezroczysty nadruk, poza nim jest zupełnie przezroczysta.
// Wspólny układ 100 × 100 pozwala pokazać tę samą ilustrację na okienku i w pudełku.
function paintGlass(ctx, name) {
  function fill(color, path) {
    ctx.fillStyle = color;
    ctx.fill(typeof path === "string" ? new Path2D(path) : path);
  }
  function line(color, width, path) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(path));
  }
  function dot(color, x, y, r) {
    const p = new Path2D();
    p.arc(x,y,r,0,Math.PI*2);
    fill(color,p);
  }
  function sparkle(x,y,r) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(r/10,r/10);
    fill("#ffb523","M0 -10Q1 -1 9 0Q1 1 0 10Q-1 1 -9 0Q-1 -1 0 -10");
    ctx.restore();
  }
  ctx.lineJoin = ctx.lineCap = "round";
  switch (name) {
    case "sun":
      dot("#ffab19",63,38,25);
      dot("#ffce39",60,35,20);
      line("#fff1a0",3,"M47 32Q50 23 59 22");
      break;
    case "dawn":
      dot("#fd6545",44,58,27);
      dot("#ff9541",44,56,24);
      fill("#ffc444","M23 51H65L67 57H21ZM24 63H64L61 68H27Z");
      break;
    case "moon":
      fill("#f8ab16","M76 9A24 24 0 1 0 90 43A22 22 0 0 1 76 9");
      fill("#ffdb53","M72 10A23 23 0 0 0 52 41Q63 52 81 45A24 24 0 0 1 72 10");
      break;
    case "stars":
      sparkle(22,22,15); sparkle(68,38,13); sparkle(48,13,8); sparkle(10,48,7); sparkle(87,13,8);
      break;
    case "cloud":
      fill("#77b2d8","M10 39A10 10 0 0 1 19 24A15 15 0 0 1 48 24A9 9 0 1 1 50 42H16Q10 42 10 39");
      fill("#fffef6","M13 38A8 8 0 0 1 19 22A15 15 0 0 1 48 20A9 9 0 1 1 50 38Z");
      break;
    case "rain":
      fill("#626db5","M30 43Q19 37 26 27Q29 23 35 24A17 17 0 0 1 68 21Q84 16 84 30Q96 33 87 43Z");
      fill("#8c9bef","M29 36Q21 27 35 24A17 17 0 0 1 68 21Q87 17 84 36Z");
      line("#2c89d6",4,"M36 50L31 59M51 50L46 59M66 50L61 59M81 50L76 59");
      break;
    case "rainbow":
      for (const [radius,color] of [[37,"#f35c56"],[30,"#ffb629"],[23,"#30ab80"],[16,"#5255c0"]]) {
        line(color,7,"M"+(50-radius)+" 63A"+radius+" "+radius+" 0 0 1 "+(50+radius)+" 63");
      }
      break;
    case "birds":
      line("#23486a",3.6,"M8 24Q18 22 23 31Q26 23 34 21M39 13Q45 13 48 19Q51 13 57 12M55 32Q63 31 68 39Q71 29 84 29");
      break;
    case "balloon":
      line("#774724",2,"M29 49L36 68H46L52 49");
      fill("#ad6036","M32 64H49L47 75H34Z");
      fill("#f5a442","M32 64H49V68H32Z");
      fill("#d73753","M33 55C20 43 12 33 17 20C24 -1 57 -1 64 20Q71 35 48 55Z");
      fill("#ff6a63","M33 51C8 28 24 4 41 5C59 7 70 30 47 51Z");
      fill("#fff1bc","M36 55C23 31 26 9 40 5C53 13 54 35 44 55Z");
      break;
    case "kite":
      line("#633762",1.8,"M64 59C70 82 44 62 45 87");
      fill("#ffb920","M63 6L87 29 64 61 39 29Z");
      fill("#e4485b","M63 6L64 29 39 29ZM64 29H87L64 61ZM46 60L60 74 61 62 47 72Z");
      fill("#fa7849","M63 6L87 29H64Z");
      break;
    case "rocket":
      fill("#ff9a22","M38 61Q33 74 22 78Q35 80 46 69Z");
      fill("#e34442","M44 41L26 43 16 58 37 55ZM58 55L55 74 40 85 43 61Z");
      fill("#783e84","M34 59Q57 15 85 14Q86 46 44 68Z");
      fill("#f9f8ee","M34 57Q59 14 85 14Q81 45 44 65Z");
      fill("#fb5353","M63 22Q74 14 85 14Q84 26 76 36Z");
      dot("#1d5374",59,40,9); dot("#40cad4",59,40,6); dot("#d7fafd",57,38,2.4);
      break;
    case "planet":
      ctx.save();
      ctx.translate(50,45); ctx.rotate(-.43);
      dot("#7042ae",0,0,27);
      fill("#9d6cd4","M-23 -13A26 26 0 0 1 23 -13ZM-27 -6H27V2H-27ZM-22 12H22L17 19H-17Z");
      line("#ffab36",6,"M-26 -7C-75 7 77 9 26 -7");
      ctx.restore();
      break;
    case "peaks":
      fill("#355da4","M-5 75L31 16 70 70 95 39 105 81V100H-5Z");
      fill("#448adc","M31 16L29 78 -5 92V75Z");
      fill("#eafbff","M17 39L31 16 46 37 34 32 29 40 25 33Z");
      break;
    case "cliff":
      fill("#9853a2","M-1 100V66L21 48 37 62 67 18 105 76V105Z");
      fill("#ca70a3","M67 18L100 68V88L79 73ZM21 48L52 76H23Z");
      fill("#fff0e8","M52 40L67 18 80 38 68 33 63 39 59 35Z");
      break;
    case "hills":
      fill("#108c68","M0 75L20 66Q58 54 100 48V100H0Z");
      fill("#05625d","M13 100Q49 70 100 70V100");
      line("#90d948",2.4,"M34 79Q61 63 93 60");
      break;
    case "meadow":
      fill("#3ca854","M0 56Q38 58 100 89V100H0Z");
      fill("#87ce47","M0 61Q26 62 66 86Q30 77 0 84Z");
      line("#fff19b",2.6,"M6 69L18 71M45 89L56 92");
      break;
    case "lake":
      fill("#246eb0","M0 73Q25 64 52 72T100 68V100H0Z");
      fill("#34bfce","M0 81Q20 72 51 79T100 75V92Q74 96 53 89T0 91Z");
      line("#d7ffef",2.2,"M19 80H35M62 88H82M36 94H49");
      break;
    case "sand":
      fill("#e29444","M0 82Q25 83 62 71T100 66V100H0Z");
      fill("#ffce70","M0 82Q25 83 62 71T100 66V81Q64 78 35 88L0 92Z");
      dot("#fbf1ae",71,84,3.8); dot("#fbf1ae",81,79,2.6);
      break;
    case "city":
      fill("#5d518c","M0 100V61H14V35H33V55H43V46H58V70H69V48H88V62H100V100Z");
      fill("#976db4","M0 62H13V100H0ZM34 55H42V100H34ZM59 70H68V100H59ZM89 63H100V100H89Z");
      fill("#ffe59e","M19 42H27V49H19ZM19 56H27V63H19ZM47 54H54V60H47ZM74 56H82V64H74Z");
      break;
    case "trees":
      for (const [x,y,s] of [[17,47,.78],[35,29,1],[78,40,.93]]) {
        ctx.save();ctx.translate(x,y);ctx.scale(s,s);
        line("#764324",5,"M0 33V52");
        fill("#165858","M0 0L15 25H9L19 42H-19L-9 25H-15Z");
        fill("#159a77","M0 0V42H-19L-9 25H-15Z");
        ctx.restore();
      }
      break;
    case "house":
      fill("#e19944","M26 50H74V86H26Z");
      fill("#ffcf72","M26 54H68V86H26Z");
      fill("#803d38","M58 31H68V50H58ZM36 87V64A6 6 0 1 1 48 64V87Z");
      fill("#c13937","M14 54L50 20 85 54Z");
      fill("#f05846","M15 51L50 20 76 45H37L28 51Z");
      dot("#744331",59,65,7); dot("#7ce5ea",59,65,5);
      break;
    case "lighthouse":
      fill("#cd424f","M25 25H39L48 86H15Z");
      fill("#fbfbf2","M23 37H41L43 50H21ZM19 62H45L47 76H17Z");
      fill("#324669","M17 25H46V30H17ZM21 25V14L32 6 43 14V25Z");
      fill("#ffcc44","M25 16H39V24H25Z");
      dot("#284664",32,44,3.6);
      break;
    case "boat":
      fill("#a94033","M22 62H91L79 80H35Z");
      fill("#f47d45","M22 62H91L87 68H26Z");
      line("#643648",3,"M56 62V15");
      fill("#f1fcff","M52 21L26 57H52Z");
      fill("#dd5061","M60 26L84 57H60ZM54 15L37 10 54 6Z");
      dot("#ffdf77",47,73,3);dot("#ffdf77",65,73,3);
      break;
    case "sail":
      fill("#345690","M6 68H69L58 82H18Z");
      line("#345690",3,"M37 68V37");
      fill("#ffad31","M33 38L11 62H33Z");
      fill("#fff9d8","M41 39L63 62H41Z");
      break;
    case "fish":
      fill("#fa6146","M35 44Q51 24 78 38Q96 47 79 60Q55 78 35 57L12 72V29Z");
      fill("#ffad38","M44 36Q35 19 58 25L72 34Q57 30 44 36ZM32 50L12 30V70Z");
      fill("#ffe2a6","M54 33Q45 50 54 66L61 66Q53 51 61 32Z");
      dot("#fff",73,46,6);dot("#253d59",74,46,3.2);
      break;
    case "bubbles":
      for (const [x,y,r] of [[22,45,9],[39,20,12],[72,27,6],[82,61,9]]) {
        dot("#39b7cf",x,y,r); dot("#a2e8ee",x,y,r-2);
        dot("#fff",x-r*.28,y-r*.35,r*.23);
      }
      break;
    case "weed":
      fill("#17865e","M0 100V91Q18 96 6 56Q20 57 22 77Q35 44 24 21Q51 39 34 74Q57 48 52 80Q50 63 35 89L42 100ZM70 100Q56 53 71 50Q65 59 78 77Q76 40 94 32Q81 66 92 85L100 73V100Z");
      line("#91d650",2,"M17 96Q35 70 35 53M82 97Q87 82 85 66");
      break;
    case "flower":
      line("#3f8244",5,"M32 50Q29 80 36 96");
      fill("#63b335","M32 80Q12 78 10 64Q23 62 32 80M32 71Q44 53 54 64Q48 74 32 71");
      for(let i=0;i<6;i++) dot("#eb4d76",32+14*Math.cos(i*Math.PI/3),39+14*Math.sin(i*Math.PI/3),10);
      dot("#ffc13a",32,39,11);dot("#fff9af",28,35,3.4);
      break;
    case "butterfly":
      fill("#853eb2","M63 44C19 -3 20 55 48 54C23 64 51 89 63 61C77 89 101 64 78 54C103 55 106 -4 63 44Z");
      fill("#fc8264","M58 46Q25 13 41 43Q45 50 58 46M68 46Q101 13 85 43Q81 50 68 46");
      dot("#ffcd40",51,63,5);dot("#ffcd40",75,63,5);
      line("#4e385b",4,"M63 41V65");
      line("#4e385b",1.6,"M63 42L56 31M63 42L70 31");
      break;
    case "fence":
      fill("#ba6537","M0 72H100V79H0ZM0 89H100V94H0Z");
      for(let x=6;x<100;x+=18) fill("#f7b869","M"+x+" 100v-34l5 -7 5 7v34Z");
      break;
    case "star":
      fill("#e48729","M50 10L63 36 91 40 70 60 75 88 50 74 25 88 30 60 9 40 37 36Z");
      fill("#ffce39","M50 10L63 36 91 40 70 56 73 81 50 66 27 81 30 56 9 40 37 36Z");
      line("#fff1ab",3,"M27 44L41 42 48 28");
      break;
    case "puff":
      fill("#589ccd","M59 23Q53 23 53 17Q53 11 62 12A12 12 0 0 1 85 12C96 11 98 23 88 23Z");
      fill("#fffef6","M59 20Q54 20 54 16Q54 10 63 10A11 11 0 0 1 84 11C94 10 98 20 88 20Z");
      break;
    case "coral":
      line("#cd4470",7,"M63 101C57 70 82 71 76 43M67 76Q51 73 55 56M75 64Q91 64 91 51");
      line("#ff8563",3.5,"M62 100C56 70 81 71 75 43M66 74Q50 72 54 56M74 62Q90 62 90 51");
      break;
    default: throw new Error("Nieznany nadruk: "+name);
  }
}
