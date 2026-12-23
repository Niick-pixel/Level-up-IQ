// Elements: names, symbols and numbers of the periodic table.

export const meta = {
  id: 'elements',
  name: 'Elements',
  blurb: 'Names, symbols and numbers of the periodic table.',
  howTo: ['Pick the right name, symbol or number.', 'Some symbols come from Latin: that is why iron is Fe.', 'Higher levels go deeper into the table.'],
  skills: ['knowledge'],
  durationRange: [45, 180],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

const LIST = 'H Hydrogen,He Helium,Li Lithium,Be Beryllium,B Boron,C Carbon,N Nitrogen,O Oxygen,F Fluorine,Ne Neon,Na Sodium,Mg Magnesium,Al Aluminium,Si Silicon,P Phosphorus,S Sulfur,Cl Chlorine,Ar Argon,K Potassium,Ca Calcium,Sc Scandium,Ti Titanium,V Vanadium,Cr Chromium,Mn Manganese,Fe Iron,Co Cobalt,Ni Nickel,Cu Copper,Zn Zinc,Ga Gallium,Ge Germanium,As Arsenic,Se Selenium,Br Bromine,Kr Krypton,Rb Rubidium,Sr Strontium,Y Yttrium,Zr Zirconium,Nb Niobium,Mo Molybdenum,Tc Technetium,Ru Ruthenium,Rh Rhodium,Pd Palladium,Ag Silver,Cd Cadmium,In Indium,Sn Tin,Sb Antimony,Te Tellurium,I Iodine,Xe Xenon,Cs Caesium,Ba Barium,La Lanthanum,Ce Cerium,Pr Praseodymium,Nd Neodymium,Pm Promethium,Sm Samarium,Eu Europium,Gd Gadolinium,Tb Terbium,Dy Dysprosium,Ho Holmium,Er Erbium,Tm Thulium,Yb Ytterbium,Lu Lutetium,Hf Hafnium,Ta Tantalum,W Tungsten,Re Rhenium,Os Osmium,Ir Iridium,Pt Platinum,Au Gold,Hg Mercury,Tl Thallium,Pb Lead,Bi Bismuth,Po Polonium,At Astatine,Rn Radon,Fr Francium,Ra Radium,Ac Actinium,Th Thorium,Pa Protactinium,U Uranium,Np Neptunium,Pu Plutonium,Am Americium,Cm Curium,Bk Berkelium,Cf Californium,Es Einsteinium,Fm Fermium,Md Mendelevium,No Nobelium,Lr Lawrencium,Rf Rutherfordium,Db Dubnium,Sg Seaborgium,Bh Bohrium,Hs Hassium,Mt Meitnerium,Ds Darmstadtium,Rg Roentgenium,Cn Copernicium,Nh Nihonium,Fl Flerovium,Mc Moscovium,Lv Livermorium,Ts Tennessine,Og Oganesson';
const EASY = 'H He Li C N O F Ne Na Mg Al Si P S Cl K Ca Fe Ni Cu Zn Ag Sn I Au Hg Pb U Pt Ti'.split(' ');
const WHY = { Na: 'Na comes from “natrium”, its Latin name.', K: 'K comes from “kalium”.', Fe: 'Fe comes from the Latin “ferrum”.', Cu: 'Cu comes from “cuprum”, metal from Cyprus.', Ag: 'Ag comes from “argentum”: Argentina is named after silver.', Au: 'Au comes from “aurum”, the Latin word for gold.', Hg: 'Hg comes from “hydrargyrum”, liquid silver.', Pb: 'Pb comes from “plumbum”, the root of the word plumber.', Sn: 'Sn comes from “stannum”.', Sb: 'Sb comes from “stibium”.', W: 'W comes from “wolfram”, its name in many languages.' };
export const ELEMENTS = LIST.split(',').map((x, i) => { const [sym, name] = x.split(' '); return { sym, name, no: i + 1, level: EASY.includes(sym) ? 1 : i < 56 || WHY[sym] ? 2 : 3 }; }); export const COUNT = 12;
export function makeQuestions(rng, d) { const t = d <= 3 ? 1 : d <= 7 ? 2 : 3; const pool = rng.shuffle(ELEMENTS.filter((e) => e.level === t || (e.level < t && rng.chance(0.3)))).slice(0, COUNT); const say = (e) => `${e.name} (${e.sym}) is number ${e.no}. ${WHY[e.sym] || ''}`.trim();
  return pool.map((e, i) => { const kind = d <= 2 ? i % 2 : i % 3; const field = ['name', 'sym', 'no'][kind]; const close = kind === 2 ? [1, -1, 2, -2, 8, -8, 18].map((k) => ELEMENTS[e.no - 1 + k]).filter(Boolean) : kind === 1 ? ELEMENTS.filter((o) => o !== e && o.sym[0] === e.name[0]).concat(rng.shuffle(ELEMENTS)) : ELEMENTS.filter((o) => o !== e && o.name[0] === e.sym[0]).concat(rng.shuffle(ELEMENTS)); const wrong = [...new Set(close.filter((o) => o !== e).map((o) => o[field]))]; const options = rng.shuffle([e[field], ...rng.shuffle(wrong.slice(0, 5)).slice(0, 3)]).map(String); return { prompt: kind === 0 ? `Which element is ${e.sym}?` : kind === 1 ? `What is the symbol for ${e.name.toLowerCase()}?` : `What is the atomic number of ${e.name.toLowerCase()}?`, options, answer: options.indexOf(String(e[field])), explain: say(e) }; }); }
