// Spanish–English pairs: match words of the two languages.
import { pickTiered } from '../_engine/tiered.js';

export const meta = {
  id: 'spanish-pairs',
  name: 'Spanish–English pairs',
  blurb: 'Match each Spanish word to its English partner.',
  howTo: ['Click a Spanish word, then the English one that means the same.', 'A wrong pair costs points.', 'From level 7 “false friends” are mixed in: they look like something else.'],
  skills: ['language', 'memory'],
  durationRange: [45, 180],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en', 'es'],
};

const TEXT = { 1: 'perro dog,gato cat,casa house,agua water,pan bread,libro book,mesa table,silla chair,ventana window,puerta door,leche milk,manzana apple,árbol tree,sol sun,luna moon,mano hand,ojo eye,rojo red,verde green,amigo friend,calle street,noche night,día day,queso cheese,playa beach,lluvia rain', 2: 'cuchara spoon,cuchillo knife,escalera stairs,llave key,bolsillo pocket,sueño dream,zapato shoe,pueblo village,puente bridge,invierno winter,verano summer,camino path,regalo gift,espejo mirror,sombra shadow,ladrillo brick,basura rubbish,cocina kitchen,barato cheap,lento slow,vacío empty,ligero light,pared wall,huevo egg,mantequilla butter,abeja bee,tijeras scissors,cumpleaños birthday', 3: 'éxito success,embarazada pregnant,ropa clothes,sopa soup,carpeta folder,constipado having_a_cold,largo long,librería bookshop,recordar to_remember,asistir to_attend,realizar to_carry_out,actualmente currently,sensible sensitive,delito crime,desgracia misfortune,fábrica factory,lectura reading,soportar to_put_up_with,molestar to_bother,vaso glass,pretender to_intend,madrugada early_morning,ahorrar to_save_up,estrenar to_use_for_the_first_time,aprovechar to_make_the_most_of,lograr to_manage' };
export const PAIRS = Object.entries(TEXT).flatMap(([level, l]) => l.split(',').map((x) => { const [es, en] = x.split(' '); return { es, en: en.replace(/_/g, ' '), level: Number(level) }; })); export const COUNT = (d) => (d <= 3 ? 6 : d <= 7 ? 7 : 8);
export function makeRounds(rng, d) { const all = pickTiered(rng, PAIRS, d, COUNT(d) * 3); return [0, 1, 2].map((k) => { const pairs = all.slice(k * COUNT(d), (k + 1) * COUNT(d)); return { pairs, left: rng.shuffle(pairs.map((p) => p.es)), right: rng.shuffle(pairs.map((p) => p.en)) }; }); }
export const fits = (r, es, en) => r.pairs.some((p) => p.es === es && p.en === en); export const credit = (slips, n) => Math.max(0, 1 - slips / n);
