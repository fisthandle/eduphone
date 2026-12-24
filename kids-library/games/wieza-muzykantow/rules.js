"use strict";
// Reguły bez rysunku. Klucz zdania jest zarazem regułą: „c_on_h” to „Kot stoi tuż nad psem.”
// Litery: d osioł, h pies, c kot, r kogut, g gęś. Ustawienie to napis z liter: wieża od dołu do góry, orszak od pierwszego do ostatniego.
const RULES = {
  low:i => i===0, high:(i,j,n) => i===n-1, first:i => i===0, last:(i,j,n) => i===n-1,
  notlow:i => i>0, nothigh:(i,j,n) => i<n-1,
  on:(i,[j]) => i===j+1, under:(i,[j]) => i===j-1, ahead:(i,[j]) => i===j-1, after:(i,[j]) => i===j+1,
  above:(i,[j]) => i>j, below:(i,[j]) => i<j, apart:(i,[j]) => Math.abs(i-j)>1,
  mid:(i,[j,k]) => (i-j)*(i-k)<0, amid:(i,[j,k]) => (i-j)*(i-k)<0
};
// „r_above_c_below_g” → kogut, [[above,c],[below,g]]
function parse(key) {
  const [who,...rest] = key.split("_"), parts = [];
  for (let k=0;k<rest.length;k+=2) parts.push([rest[k],rest[k+1] || ""]);
  return {who,parts,all:who+parts.map(p => p[1]).join("")};
}
function holds(key,line) {
  const {who,parts,all} = parse(key);
  if (parts[0][0]==="sleeps") return !line.includes(who);
  return [...all].every(a => line.includes(a)) && parts.every(([rule,others]) => RULES[rule](line.indexOf(who),[...others].map(a => line.indexOf(a)),line.length));
}
// Ilu muzykantów ma stanąć: wszyscy poza śpiochem.
const crew = board => board.who.length-board.clues.filter(key => key.endsWith("_sleeps")).length;
function arrangements(who,size) {
  if (!size) return [""];
  return [...who].flatMap(a => arrangements(who.replace(a,""),size-1).map(rest => a+rest));
}
const solutions = board => arrangements(board.who,crew(board)).filter(line => board.clues.every(key => holds(key,line)));
