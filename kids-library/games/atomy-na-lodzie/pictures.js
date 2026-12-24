// Do czego służą zbudowane substancje: rysunki SVG 120 × 120.
const PICTURES = (() => {
  const stops = colors => colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join("");
  const down = (id,...c) => `<linearGradient id="${id}" x2="0" y2="1">${stops(c)}</linearGradient>`;
  const across = (id,...c) => `<linearGradient id="${id}">${stops(c)}</linearGradient>`;
  const round = (id,...c) => `<radialGradient id="${id}" cx=".36" cy=".3" r=".78">${stops(c)}</radialGradient>`;
  const glow = (id,...c) => `<radialGradient id="${id}">${stops(c)}</radialGradient>`;
  const draw = (defs,body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs>${defs}</defs>${body}</svg>`;
  const shadow = (x,y,w) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w/7}" fill="#5a4630" opacity=".22"/>`;
  const dots = (list,fill) => list.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join("");
  const cloud = (x,y,s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff"><circle cx="0" cy="0" r="9"/><circle cx="11" cy="-5" r="12"/><circle cx="24" cy="0" r="9"/><rect x="-1" y="-2" width="26" height="11" rx="5"/></g>`;

  return {
    // Balon napełniony lekkim gazem
    H2:draw(round("s","#d3efff","#8accf0","#5aaee0")+round("b","#ff8f77","#e8432f","#a81f18")+down("k","#c98f4e","#87552a")+round("q","#ffffff44","#00000000","#4a0d0a88"),
      `<circle cx="60" cy="60" r="56" fill="url(#s)"/>${cloud(12,84,.8)}${cloud(84,40,.72)}
      <path d="M31 60L52 90M89 60L68 90M46 72L56 90M74 72L64 90" stroke="#6d4a2a" stroke-width="1.7" fill="none"/>
      <circle cx="60" cy="43" r="33" fill="url(#b)"/>
      <ellipse cx="60" cy="43" rx="22" ry="33" fill="#fff4dc"/><ellipse cx="60" cy="43" rx="10" ry="33" fill="#e8432f"/>
      <circle cx="60" cy="43" r="33" fill="url(#q)"/>
      <ellipse cx="47" cy="27" rx="9" ry="6" fill="#fff" opacity=".45" transform="rotate(-36 47 27)"/>
      <path d="M33 62Q60 78 87 62" stroke="#a81f18" stroke-width="3" fill="none"/>
      <rect x="50" y="89" width="20" height="15" rx="4" fill="url(#k)"/><path d="M50 94h20M50 99h20M57 89v15M64 89v15" stroke="#6b431f" stroke-width="1.2"/><rect x="48.500" y="87" width="23" height="4" rx="2" fill="#6b431f"/>`),

    // Hełm astronauty
    O2:draw(round("n","#3a5aa8","#1b2c63","#0d1738")+round("h","#ffffff","#e4ebf2","#9fb0c0")+round("v","#ffe3c4","#f7c799","#e0a070"),
      `<circle cx="60" cy="60" r="56" fill="url(#n)"/>${dots([[20,42,1.6],[31,24,1.2],[92,22,1.9],[103,48,1.3],[14,66,1.1],[98,80,1.4],[76,13,1.1]],"#fff")}
      <path d="M23 106Q28 86 60 86T97 106Q80 117 60 116T23 106z" fill="#e9eef3"/><path d="M34 92Q60 106 86 92L88 99Q60 114 32 99z" fill="#f08a24"/>
      <circle cx="60" cy="55" r="38" fill="url(#h)"/><rect x="19" y="46" width="9" height="20" rx="4" fill="#c4d0da"/><rect x="92" y="46" width="9" height="20" rx="4" fill="#c4d0da"/>
      <ellipse cx="60" cy="57" rx="29" ry="26" fill="#22375c"/><ellipse cx="60" cy="60" rx="22" ry="21" fill="url(#v)"/>
      <path d="M38 55Q42 37 60 38T82 55Q76 46 66 47Q50 49 38 55z" fill="#7a4a22"/>
      <circle cx="51" cy="60" r="3.100" fill="#2a1b12"/><circle cx="69" cy="60" r="3.100" fill="#2a1b12"/><circle cx="52" cy="59" r="1" fill="#fff"/><circle cx="70" cy="59" r="1" fill="#fff"/>
      <path d="M51 69Q60 78 69 69" stroke="#8f3d2a" stroke-width="2.600" fill="none" stroke-linecap="round"/><circle cx="45" cy="67" r="3.500" fill="#f08a78" opacity=".5"/><circle cx="75" cy="67" r="3.500" fill="#f08a78" opacity=".5"/>
      <path d="M36 50Q42 34 58 33" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".75"/>`),

    // Szklanka wody
    H2O:draw(down("w","#9fe0fb","#3fa9e4","#1f7fc4")+across("g","#ffffffcc","#ffffff33","#ffffff99")+round("d","#d9f5ff","#5cbdf0","#1f7fc4"),
      `${shadow(60,110,31)}<path d="M30 26L37 105Q38 110 44 110H76Q82 110 83 105L90 26z" fill="#eaf8ff" stroke="#8cc3dd" stroke-width="2"/>
      <path d="M33.500 50L38.500 102Q39 106 44 106H76Q81 106 81.500 102L86.500 50z" fill="url(#w)"/><ellipse cx="60" cy="50" rx="26.500" ry="5.500" fill="#c9f0ff"/>
      <path d="M60 5C67 16 71 21 71 28A11 11 0 0 1 49 28C49 21 53 16 60 5z" fill="url(#d)"/><ellipse cx="55" cy="27" rx="2.500" ry="4.500" fill="#fff" opacity=".8"/>
      <ellipse cx="60" cy="50" rx="13" ry="2.600" fill="none" stroke="#fff" stroke-width="1.800"/>
      <path d="M41 58L45 98" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/>${dots([[66,74,3],[72,88,2.200],[60,94,2.600],[70,62,1.800]],"#ffffffaa")}`),

    // Paczka chipsów
    N2:draw(across("p","#c9201c","#f4483a","#d92a22","#a31510")+round("c","#ffe9a0","#f7c548","#d99a22")+down("m","#fff7df","#ffe2a2"),
      `${shadow(60,112,38)}<path d="M25 13Q60 8 95 13L92 23Q99 62 92 99L95 109Q60 114 25 109L28 99Q21 62 28 23z" fill="url(#p)"/>
      <path d="M25 13Q60 8 95 13L92 23Q60 18 28 23zM28 99Q60 104 92 99L95 109Q60 114 25 109z" fill="#8f1410" opacity=".55"/>
      <path d="${Array.from({length:14},(_,i)=>`M${29+i*4.8} 12v9M${29+i*4.8} 101v9`).join("")}" stroke="#ff9a86" stroke-width="1" opacity=".6"/>
      <ellipse cx="60" cy="58" rx="28" ry="27" fill="url(#m)"/>
      <g stroke="#b97b18" stroke-width="1.300"><ellipse cx="50" cy="52" rx="13" ry="9" fill="url(#c)" transform="rotate(-24 50 52)"/><ellipse cx="70" cy="56" rx="13" ry="9" fill="url(#c)" transform="rotate(28 70 56)"/><ellipse cx="57" cy="70" rx="14" ry="9" fill="url(#c)" transform="rotate(-6 57 70)"/></g>
      ${dots([[47,50,1],[54,54,1],[67,53,1],[74,60,1],[53,69,1],[61,72,1]],"#b97b18")}
      <path d="M34 30Q30 60 34 92" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".38"/>`),

    // Napój z bąbelkami
    CO2:draw(down("o","#ffc64a","#ff9320","#ee6c10")+across("s","#e8362c","#ff8a7c","#c9241c"),
      `${shadow(58,112,28)}<path d="M72 6L62 84" stroke="url(#s)" stroke-width="7" stroke-linecap="round"/><path d="M72 6L89 2" stroke="#e8362c" stroke-width="7" stroke-linecap="round"/>
      <path d="M29 28L36 107Q37 112 43 112H73Q79 112 80 107L87 28z" fill="#fff" opacity=".45" stroke="#e0a060" stroke-width="2"/>
      <path d="M31.500 42L37.500 104Q38 108 43 108H73Q78 108 78.500 104L84.500 42z" fill="url(#o)" opacity=".93"/><ellipse cx="58" cy="42" rx="26.500" ry="6" fill="#ffe3a0"/>
      <g fill="#fff" fill-opacity=".45" stroke="#fff" stroke-width="1.500">${[[46,96,3.500],[58,88,4.500],[69,97,3],[50,78,3],[64,72,4],[73,82,2.600],[45,64,4],[57,60,3],[70,58,3.600],[52,49,2.500],[64,47,3]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>
      ${dots([[48,34,2.500],[60,28,2],[68,35,2.800],[54,22,1.600],[40,38,2]],"#ffcf70")}
      <g transform="translate(28 34)"><circle r="17" fill="#f7b51e"/><circle r="14" fill="#fff0b8"/><path d="M0-13V13M-13 0H13M-9-9L9 9M9-9L-9 9" stroke="#f7b51e" stroke-width="2.200"/></g>`),

    // Sadzonka i granulki nawozu
    NH3:draw(down("z","#8a5a34","#573518")+down("l","#8fdc55","#3f9e30")+down("w","#f5ead2","#d9c49c"),
      `<ellipse cx="54" cy="99" rx="48" ry="16" fill="url(#z)"/><ellipse cx="54" cy="94" rx="40" ry="10" fill="#6d4426"/>
      <path d="M50 95Q49 68 53 44" stroke="#4aa336" stroke-width="5.500" fill="none" stroke-linecap="round"/>
      <path d="M52 62Q20 62 14 33Q45 28 52 62zM52 50Q56 16 89 16Q90 48 52 50z" fill="url(#l)" stroke="#2f7f27" stroke-width="1.500"/><path d="M51 60Q36 48 20 38M54 48Q66 32 83 21" stroke="#dff7bd" stroke-width="1.800" fill="none"/>
      <path d="M76 66Q75 60 80 59L104 57Q110 57 109 64L113 98Q113 106 104 107L82 108Q73 108 74 99z" fill="url(#w)" stroke="#b59a68" stroke-width="1.500"/><path d="M78 65Q93 70 108 63" stroke="#b59a68" stroke-width="2" fill="none"/>
      <path d="M94 98V80M94 88Q83 88 82 78Q93 77 94 88M94 84Q95 74 105 74Q105 84 94 84" stroke="#3f9e30" stroke-width="2.400" fill="#8fdc55"/>
      ${dots([[28,92,3.600],[38,99,3.600],[62,99,3.600],[20,99,3],[33,84,3],[66,90,3.400],[48,103,3],[70,104,3.200]],"#f2f6ff")}`),

    // Zgniłe jajko
    H2S:draw(round("e","#ffffff","#f2ead6","#c9b98f")+round("y","#d9e05a","#9caa24","#66781a")+down("k","#c3cc52","#8a9a28"),
      `${shadow(60,108,42)}<path d="M20 100Q16 88 34 88Q48 80 66 87Q90 82 100 94Q106 106 84 106Q58 112 38 106Q24 108 20 100z" fill="url(#k)"/>
      <path d="M31 94Q22 58 42 40L50 50L58 38L67 51L77 41Q95 62 86 94Q60 106 31 94z" fill="url(#e)"/><path d="M42 40L50 50L58 38L67 51L77 41L80 45L68 58L58 46L50 57L39 44z" fill="#b3a57a" opacity=".55"/>
      <path d="M50 50L58 38L67 51L70 48Q73 58 71 66Q74 80 69 84Q63 86 64 74Q60 66 57 72Q58 94 51 95Q45 94 47 78Q48 62 46 45z" fill="url(#y)"/><path d="M52 58V84" stroke="#f2f6a0" stroke-width="3" stroke-linecap="round" opacity=".8"/><path d="M38 62Q35 72 37 84" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".8"/>
      <g fill="none" stroke="#7f9a2a" stroke-width="4.500" stroke-linecap="round"><path d="M37 32Q31 25 37 18T37 5"/><path d="M60 28Q53 20 60 13T60 1"/><path d="M83 32Q77 25 83 18T83 5"/></g>`),

    // Palnik kuchenki pod garnkiem
    CH4:draw(across("g","#8d99a6","#e8eef3","#b6c1cb","#7d8995")+down("f","#1a4fd8","#3f9cff","#b8ecff")+down("b","#4d565f","#22282e"),
      `<rect x="25" y="13" width="70" height="43" rx="8" fill="url(#g)"/><path d="M25 27H10M95 27h15" stroke="#39434c" stroke-width="8" stroke-linecap="round"/><ellipse cx="60" cy="13" rx="35" ry="6" fill="#d9e1e8"/><ellipse cx="60" cy="13" rx="29" ry="4" fill="#77848f"/><path d="M34 22V48" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>
      <path d="M8 62H112" stroke="#2b3238" stroke-width="6" stroke-linecap="round"/>
      ${[24,36,48,60,72,84,96].map((x,i)=>`<path d="M${x} 66Q${x+(i-3)*1.5+7} 80 ${x+5.500} 91Q${x} 95 ${x-5.500} 91Q${x+(i-3)*1.5-7} 80 ${x} 66z" fill="url(#f)" transform="rotate(${(3-i)*5} ${x} 92)"/><path d="M${x} 79Q${x+3} 86 ${x} 92Q${x-3} 86 ${x} 79z" fill="#eafcff"/>`).join("")}
      <path d="M18 94H102Q99 106 88 107H32Q21 106 18 94z" fill="url(#b)"/><ellipse cx="60" cy="94" rx="42" ry="5" fill="#5e6973"/>${dots([24,36,48,60,72,84,96].map(x=>[x,94,1.700]),"#141a1f")}`),

    // Woda utleniona i plaster
    H2O2:draw(across("b","#6d3b16","#b5702f","#7d4519","#512a0e")+across("c","#dfe6ec","#ffffff","#c3ced8"),
      `${shadow(52,111,36)}<path d="M33 45Q33 36 41 34V24H63V34Q71 36 71 45V103Q71 110 64 110H40Q33 110 33 103z" fill="url(#b)"/><rect x="38" y="9" width="28" height="17" rx="4" fill="url(#c)"/><path d="M44 11v13M50 11v13M56 11v13M62 11v13" stroke="#b4c0ca" stroke-width="1.500"/>
      <rect x="33" y="53" width="38" height="40" fill="#fffdf6"/><path d="M52 60V86M39 73H65" stroke="#d9342b" stroke-width="8"/><path d="M39 44V104" stroke="#fff" stroke-width="3.500" stroke-linecap="round" opacity=".35"/>
      <g transform="rotate(-32 92 74)"><rect x="66" y="64" width="52" height="20" rx="10" fill="#efb98a"/><rect x="82" y="64" width="20" height="20" fill="#f8dcc0"/>${dots([[72,70,1],[77,74,1],[72,78,1],[107,70,1],[112,74,1],[107,78,1]],"#c98d5c")}</g>
      <g fill="#fff" stroke="#b5d8ea" stroke-width="1.200"><circle cx="76" cy="104" r="7"/><circle cx="87" cy="106" r="6"/><circle cx="82" cy="97" r="5.500"/><circle cx="96" cy="107" r="4.500"/><circle cx="91" cy="99" r="4"/><circle cx="67" cy="107" r="4.500"/></g>`),

    // Start rakiety
    H2_O2:draw(across("r","#c6d1db","#ffffff","#dfe6ec","#9babb9")+down("f","#fff6b0","#ffc130","#ff6a1a")+down("s","#4b8fe0","#a9d9f7"),
      `<circle cx="60" cy="60" r="56" fill="url(#s)"/><path d="M47 78Q44 98 60 112Q76 98 73 78z" fill="url(#f)"/><path d="M53 78Q52 92 60 101Q68 92 67 78z" fill="#fffbe0"/>
      ${dots([[34,106,11],[50,111,10],[70,111,10],[86,106,11],[22,98,8],[98,98,8],[60,113,8]],"#f4f8fb")}
      <path d="M44 56Q30 64 30 84L45 77zM76 56Q90 64 90 84L75 77z" fill="#e2382e"/><path d="M60 6Q78 24 78 52Q78 68 73 79H47Q42 68 42 52Q42 24 60 6z" fill="url(#r)"/>
      <path d="M60 6Q71 17 75.500 32Q60 38 44.500 32Q49 17 60 6z" fill="#e2382e"/><circle cx="60" cy="48" r="10" fill="#36506a"/><circle cx="60" cy="48" r="7" fill="#8fd3f5"/><path d="M55 47Q56 43 60 42.500" stroke="#fff" stroke-width="2.200" fill="none" stroke-linecap="round"/>
      <path d="M56 62H64V82H56z" fill="#e2382e"/><path d="M48 40Q46 56 50 72" stroke="#fff" stroke-width="3.500" fill="none" opacity=".85" stroke-linecap="round"/>`),

    // Palnik spawacza topi stal
    C2H2:draw(across("m","#7b8894","#c9d3dc","#8d99a5")+across("b","#a8741c","#ffd873","#b07c20")+glow("h","#fffdf0","#ffe27a","#ffa42ecc","#ff932000"),
      `<path d="M4 93L104 84L116 97L14 109z" fill="url(#m)"/><path d="M14 109L116 97V103L14 116z" fill="#59646e"/>
      <circle cx="45" cy="93" r="27" fill="url(#h)"/><ellipse cx="45" cy="95" rx="12" ry="4" fill="#fff3b0"/>
      <path d="M69 57Q52 72 45 94Q66 86 77 66z" fill="#4aa8ff" opacity=".75"/><path d="M70 61Q58 73 51 87Q66 79 75 66z" fill="#eafaff"/>
      <g transform="rotate(-42 74 60)"><path d="M70 52H92V66H70L64 62V56z" fill="url(#b)"/><rect x="90" y="54" width="30" height="10" fill="#c98f2e"/><rect x="70" y="56.500" width="45" height="2.500" fill="#fff0b8" opacity=".7"/></g>
      <path d="M104 25L117 6" stroke="#2f7d4f" stroke-width="7" stroke-linecap="round"/><path d="M99 21Q104 10 108 3" stroke="#c33" stroke-width="6" stroke-linecap="round" fill="none"/>
      <g stroke="#ffb020" stroke-width="2.600" stroke-linecap="round"><path d="M33 82L22 68M27 91L10 84M40 78L36 60M59 100L76 107M50 103L56 115M31 101L18 107"/></g>${dots([[17,62,2],[5,80,2],[34,52,2.200],[82,110,2],[59,118,1.600]],"#ffd34d")}`),

    // Dojrzewające banany
    C2H4:draw(down("y","#ffe566","#ffc91f","#e59b0c")+down("g","#d9e85a","#a9c93a","#6f9a26"),
      `${shadow(60,108,42)}<g stroke="#a86f12" stroke-width="1.600" stroke-linejoin="round"><path d="M66 20Q96 30 105 66Q108 82 101 87Q95 88 92 80Q83 53 58 34z" fill="url(#g)" stroke="#577a1c"/>
      <path d="M62 20Q83 42 81 78Q80 96 72 99Q65 99 65 90Q66 60 50 34z" fill="url(#y)"/><path d="M58 20Q62 50 46 80Q37 96 28 95Q22 92 27 83Q43 58 44 30z" fill="url(#y)"/>
      <path d="M53 20Q50 42 28 62Q14 74 7 69Q3 64 11 57Q32 42 40 24z" fill="url(#y)"/></g>
      <path d="M40 25Q43 13 48 8L60 7Q66 14 67 22Q54 32 40 25z" fill="#8a6a1e"/><path d="M48 8L60 7L59 3L50 4z" fill="#5a4312"/>
      <path d="M54 36Q53 58 40 78M70 44Q75 64 73 84M42 36Q34 50 20 60" stroke="#fff3a8" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
      <path d="M99 86l4 1M70 98l4 0M28 94l-3-2M8 68l-2-3" stroke="#4b3510" stroke-width="4" stroke-linecap="round"/>`)
  };
})();
