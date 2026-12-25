// One line in, the right thing out. "Now" is Wednesday 10 June 2026, 10:00.
import test from 'node:test';
import assert from 'node:assert/strict';
import capture from '../src/main/life/capture.js';
import { occurrences, occursOn, describeRule, cleanRule, nextDate, weekday } from '../src/shared/recurrence.js';

const now = new Date(2026, 5, 10, 10, 0);
const wk = (...days) => ({ freq: 'weekly', every: 1, days });
const every = (freq, n = 1) => ({ freq, every: n });
const x = (times) => ({ freq: 'times', times });
const plan = (title, date, time = null, durationMin = null) => ({ kind: 'plan', title, date, time, durationMin });
const rep = (title, rule, date, time = null, durationMin = null) => ({ kind: 'repeat', title, rule, date, time, durationMin });
const habit = (title, rule) => ({ kind: 'habit', title, rule });
const list = (title) => ({ kind: 'list', title, date: null, time: null });
const med = (title, times, rest = {}) => ({ kind: 'medicine', title, times, ...rest });

export const ENGLISH = [
  ['gym every mon wed fri 7am', rep('Gym', wk(1, 3, 5), '2026-06-12', '07:00')],
  ['dentist tomorrow 3pm', plan('Dentist', '2026-06-11', '15:00')],
  ['dentist tomorrow at 3:30 pm for 45 min', plan('Dentist', '2026-06-11', '15:30', 45)],
  ['call Ana on friday at 10', plan('Call Ana', '2026-06-12', '10:00'), '?'],
  ['meeting monday 14:00 for 1h', plan('Meeting', '2026-06-15', '14:00', 60)],
  ['study for 45 min tomorrow', plan('Study', '2026-06-11', null, 45)],
  ['lunch with Leo today at noon', plan('Lunch with Leo', '2026-06-10', '12:00')],
  // read wrongly before 2.7.1
  ['date night sat 7:30pm', plan('Date night', '2026-06-13', '19:30')],
  ['movie night friday', plan('Movie night', '2026-06-12')],
  ['sat morning walk', plan('Walk', '2026-06-13', '09:00'), '?'],
  ['dinner fri 7', plan('Dinner', '2026-06-12', '19:00'), '?'],
  ['meeting tomorrow 9-10', plan('Meeting', '2026-06-11', '09:00', 60), '?'],
  ['read pages 9-10 tomorrow', plan('Read pages 9-10', '2026-06-11')],
  ['class every mon 6pm until march', { ...rep('Class', wk(1), '2026-06-15', '18:00'), until: '2027-03-01' }, '?'],
  ['class every day except sunday 8am', rep('Class', wk(1, 2, 3, 4, 5, 6), '2026-06-11', '08:00')],
  ['class mon-thu 5pm', rep('Class', wk(1, 2, 3, 4), '2026-06-10', '17:00'), '?'],
  ['clase de lunes a jueves 5pm', rep('Clase', wk(1, 2, 3, 4), '2026-06-10', '17:00'), '?'],
  ['trip dec 20 to dec 24', plan('Trip', '2026-12-20'), '?'],
  ['vacaciones del 20 al 24 de diciembre', plan('Vacaciones', '2026-12-20'), '?'],
  ['vacation until friday', plan('Vacation', '2026-06-12'), '?'],
  ['take 2 days off friday', plan('Take 2 days off', '2026-06-12')],
  ['gym at 530pm', plan('Gym', '2026-06-10', '17:30')],
  ["dinner new year's eve 8pm", plan('Dinner', '2026-12-31', '20:00')],
  ['cena de nochevieja 9pm', plan('Cena', '2026-12-31', '21:00')],
  ['buy christmas presents', list('Buy christmas presents')],
  ['llamar miércoles 6pm', plan('Llamar', '2026-06-10', '18:00'), '?'],
  ['call wednesday 6pm', plan('Call', '2026-06-10', '18:00'), '?'],
  ['call wednesday 8am', plan('Call', '2026-06-17', '08:00')],
  ['yoga tomorrow noon to 1pm', plan('Yoga', '2026-06-11', '12:00', 60)],
  ['eat with Mar fri 1pm', plan('Eat with Mar', '2026-06-12', '13:00')],
  ['bus 42 friday 8am', plan('Bus 42', '2026-06-12', '08:00')],
  ['read 24 pages tomorrow', plan('Read 24 pages', '2026-06-11')],
  ['movie tonight at 8', plan('Movie', '2026-06-10', '20:00')],
  ['run in 20 minutes', plan('Run', '2026-06-10', '10:20')],
  ['call the bank in 2 hours', plan('Call the bank', '2026-06-10', '12:00')],
  ['pay rent on the 1st', plan('Pay rent', '2026-07-01')],
  ['pay rent every month on the 1st', rep('Pay rent', every('monthly'), '2026-07-01')],
  ['water plants every 3 days', rep('Water plants', every('daily', 3), '2026-06-10')],
  ['haircut june 20 at 11am', plan('Haircut', '2026-06-20', '11:00')],
  ['flight 25 December 6:45am', plan('Flight', '2026-12-25', '06:45')],
  ['passport renewal in 3 weeks', plan('Passport renewal', '2026-07-01')],
  ['team call every weekday at 9:15', rep('Team call', wk(1, 2, 3, 4, 5), '2026-06-11', '09:15'), '?'],
  ['yoga every tuesday and thursday from 6 to 7pm', rep('Yoga', wk(2, 4), '2026-06-11', '18:00', 60)],
  ['class 3-5pm tomorrow', plan('Class', '2026-06-11', '15:00', 120)],
  ['workshop saturday 9:00-10:30', plan('Workshop', '2026-06-13', '09:00', 90), '?'],
  ['meditate every day', habit('Meditate', every('daily'))],
  ['read 3 times a week', habit('Read', x(3))],
  ['read twice a week', habit('Read', x(2))],
  ['stretch daily', habit('Stretch', every('daily'))],
  ['journal every night', habit('Journal', every('daily')), '?'],
  ['long run every sunday', habit('Long run', wk(0))],
  ['take out trash every other thursday at 8pm', rep('Take out trash', { freq: 'weekly', every: 2, days: [4] }, '2026-06-11', '20:00')],
  ['30 min walk every day', habit('Walk · 30 min', every('daily'))],
  ['finish by friday', plan('Finish', '2026-06-12')],
  ['party saturday 9pm-1am', plan('Party', '2026-06-13', '21:00', 240)],
  ['nap tomorrow between 3 and 5pm', plan('Nap', '2026-06-11', '15:00', 120)],
  ['watch the sun set', list('Watch the sun set')],
  ['buy milk', list('Buy milk')],
  ['buy 2 avocados', list('Buy 2 avocados')],
  ['email the landlord', list('Email the landlord')],
  ['read chapter 7', list('Read chapter 7')],
  ['may be a good idea to learn guitar', list('May be a good idea to learn guitar')],
  ['march playlist', list('March playlist')],
  ['find 100 mm screws', list('Find 100 mm screws')],
  ['- clean desk', list('Clean desk')],
  ['remind me to call mom tomorrow at 6pm', plan('Call mom', '2026-06-11', '18:00')],
  ['report due 2026-07-03', plan('Report due', '2026-07-03')],
  ['trip 24/7', plan('Trip', '2026-07-24')],
  ['breakfast with Sam the day after tomorrow 8:30am', plan('Breakfast with Sam', '2026-06-12', '08:30')],
  ['pick up package half past 4', plan('Pick up package', '2026-06-10', '16:30'), '?'],
  ['wake up 6am', plan('Wake up', '2026-06-11', '06:00'), '?'],
  ['dinner tomorrow evening', plan('Dinner', '2026-06-11', '20:00'), '?'],
  ['wash car every 2 weeks on saturday', rep('Wash car', { freq: 'weekly', every: 2, days: [6] }, '2026-06-13')],
  ['mom birthday every year on 14 august', rep('Mom birthday', every('yearly'), '2026-08-14')],
  ['swim every monday 7pm until june 30', { ...rep('Swim', wk(1), '2026-06-15', '19:00'), until: '2026-06-30' }],
  ['refill pills friday', plan('Refill pills', '2026-06-12')],
  ['pill at 8am every day', med('', ['08:00'], { rule: every('daily') }), '?'],
  ['take Samplex 50 mg every day at 8am and 8pm', med('Samplex', ['08:00', '20:00'], { strength: '50 mg', rule: every('daily') })],
  ['1 tablet of Samplex every 8 hours for 7 days', med('Samplex', [], { amount: '1 tablet', rule: { freq: 'hours', every: 8 }, until: '2026-06-16' })],
  ['Samplex 10mg nightly with food', med('Samplex', [], { strength: '10mg', instructions: 'with food', rule: every('daily') }), '?'],
];

export const SPANISH = [
  ['pastilla mañana 8am', med('', ['08:00'], { date: '2026-06-11' }), '?'],
  ['gimnasio lunes miércoles y viernes 7am', rep('Gimnasio', wk(1, 3, 5), '2026-06-12', '07:00'), '?'],
  ['gimnasio todos los lunes, miércoles y viernes a las 7 de la mañana', rep('Gimnasio', wk(1, 3, 5), '2026-06-12', '07:00')],
  ['dentista mañana a las 3 de la tarde', plan('Dentista', '2026-06-11', '15:00')],
  ['cena con Marta el viernes a las 8 de la noche', plan('Cena con Marta', '2026-06-12', '20:00')],
  ['reunión pasado mañana a las 10:30 am', plan('Reunión', '2026-06-12', '10:30')],
  ['llamar al banco a las 3 y media', plan('Llamar al banco', '2026-06-10', '15:30'), '?'],
  ['clase a las 5 y cuarto de la tarde', plan('Clase', '2026-06-10', '17:15')],
  ['salir a las 8 menos cuarto de la noche', plan('Salir', '2026-06-10', '19:45')],
  ['estudiar mañana por 45 minutos', plan('Estudiar', '2026-06-11', null, 45)],
  ['estudiar mañana durante media hora', plan('Estudiar', '2026-06-11', null, 30)],
  ['correr en 20 minutos', plan('Correr', '2026-06-10', '10:20')],
  ['sacar la ropa en media hora', plan('Sacar la ropa', '2026-06-10', '10:30')],
  ['almuerzo hoy al mediodía', plan('Almuerzo', '2026-06-10', '12:00')],
  ['película esta noche a las 9', plan('Película', '2026-06-10', '21:00')],
  ['cita el 15 de julio a las 14:00', plan('Cita', '2026-07-15', '14:00')],
  ['vuelo el 25 de diciembre 6:45 am', plan('Vuelo', '2026-12-25', '06:45')],
  ['pagar el alquiler el 1 de cada mes', rep('Pagar el alquiler', every('monthly'), '2026-07-01')],
  ['pagar la luz el 20', plan('Pagar la luz', '2026-06-20')],
  ['regar las plantas cada 3 días', rep('Regar las plantas', every('daily', 3), '2026-06-10')],
  ['regar las plantas cada dos semanas los martes', rep('Regar las plantas', { freq: 'weekly', every: 2, days: [2] }, '2026-06-16')],
  ['renovar pasaporte en tres semanas', plan('Renovar pasaporte', '2026-07-01')],
  ['renovar pasaporte dentro de 2 meses', plan('Renovar pasaporte', '2026-08-10')],
  ['reunión de lunes a viernes a las 9 am', rep('Reunión', wk(1, 2, 3, 4, 5), '2026-06-11', '09:00')],
  ['yoga los martes y jueves de 6 a 7 de la tarde', rep('Yoga', wk(2, 4), '2026-06-11', '18:00', 60)],
  ['meditar todos los días', habit('Meditar', every('daily'))],
  ['leer 3 veces por semana', habit('Leer', x(3))],
  ['leer dos veces a la semana', habit('Leer', x(2))],
  ['estirar cada día', habit('Estirar', every('daily'))],
  ['escribir todas las noches', habit('Escribir', every('daily')), '?'],
  ['correr los domingos', habit('Correr', wk(0))],
  ['caminar los sábados y domingos', habit('Caminar', wk(0, 6))],
  ['comprar regalo antes del viernes', plan('Comprar regalo', '2026-06-12')],
  ['cita médico jueves 11', plan('Cita médico', '2026-06-11')],
  ['siesta mañana entre las 3 y las 5 de la tarde', plan('Siesta', '2026-06-11', '15:00', 120)],
  ['reunión en 1 hora por 30 min', plan('Reunión', '2026-06-10', '11:00', 30)],
  ['comprar leche', list('Comprar leche')],
  ['comprar pan y mantequilla', list('Comprar pan y mantequilla')],
  ['comprar 2 aguacates', list('Comprar 2 aguacates')],
  ['leer el capítulo 7', list('Leer el capítulo 7')],
  ['ordenar el escritorio', list('Ordenar el escritorio')],
  ['recuérdame llamar a mamá mañana a las 6 pm', plan('Llamar a mamá', '2026-06-11', '18:00')],
  ['cumpleaños de Ana el 14 de agosto cada año', rep('Cumpleaños de Ana', every('yearly'), '2026-08-14')],
  ['desayuno el sábado a las ocho de la mañana', plan('Desayuno', '2026-06-13', '08:00')],
  ['cena 20h', plan('Cena', '2026-06-10', '20:00')],
  ['natación los lunes 19:00 hasta el 30 de junio', { ...rep('Natación', wk(1), '2026-06-15', '19:00'), until: '2026-06-30' }],
  ['proyecto el próximo lunes', plan('Proyecto', '2026-06-15'), '?'],
  ['mañana por la mañana correr', plan('Correr', '2026-06-11', '09:00'), '?'],
  ['mañana por la tarde ir al súper', plan('Ir al súper', '2026-06-11', '15:00'), '?'],
  ['comprar pastillas mañana', plan('Comprar pastillas', '2026-06-11')],
  ['tomar Samplex 50 mg todos los días a las 8 de la mañana', med('Samplex', ['08:00'], { strength: '50 mg', rule: every('daily') })],
  ['1 pastilla de Samplex cada 8 horas por 7 días', med('Samplex', [], { amount: '1 pastilla', rule: { freq: 'hours', every: 8 }, until: '2026-06-16' })],
  ['pastilla de la presión todos los días a las 9 de la noche después de la cena', med('La presión', ['21:00'], { instructions: 'después de la cena', rule: every('daily') })],
  ['Samplex 10 mg a las 8 am y a las 8 pm todos los días', med('Samplex', ['08:00', '20:00'], { strength: '10 mg', rule: every('daily') })],
  ['meeting mañana a las 4pm', plan('Meeting', '2026-06-11', '16:00')],
];

test('capture: enough sentences, half of them Spanish', () => {
  assert.ok(ENGLISH.length + SPANISH.length >= 80 && SPANISH.length >= 40);
});

for (const [lang, lines] of [['English', ENGLISH], ['Spanish', SPANISH]]) {
  test(`capture: ${lang}`, async (t) => {
    for (const [text, want, sure] of lines) {
      if (!want) continue;
      await t.test(text, () => {
        const got = capture.parseLine(text, { now });
        const { times, strength, amount, instructions, ...top } = want;
        for (const [k, v] of Object.entries(top)) assert.deepEqual(got[k], v, `${k}: ${JSON.stringify(got)}`);
        for (const [k, v] of Object.entries({ times, strength, amount, instructions })) if (v !== undefined) assert.deepEqual(got.medicine[k], v, `${k}: ${JSON.stringify(got)}`);
        assert.equal(got.unsure.length > 0, sure === '?', `unsure: ${JSON.stringify(got.unsure)}`);
        assert.equal(got.raw.length > 0, true);
      });
    }
  });
}

test('capture: odd input never throws and never loses the words', () => {
  for (const s of ['', '   ', '8', 'mañana', '???', '99:99', 'a'.repeat(3000), 'every', 'cada', '👍 mañana 👍', 'every 0 days x', '1/1/1/1', '31/2 x', 'el 99 x', '\u0001\u0001 hi', 'at at at 5 5 5']) {
    const r = capture.parseLine(s, { now });
    assert.ok(['plan', 'repeat', 'habit', 'list', 'medicine'].includes(r.kind), s);
    assert.ok(!/\u0001/.test(r.title));
    if (r.date) assert.match(r.date, /^\d{4}-\d\d-\d\d$/);
    if (r.time) assert.match(r.time, /^([01]\d|2[0-3]):[0-5]\d$/);
  }
  assert.equal(capture.parseDump('buy milk\n\n  \ngym tomorrow 7am\n', { now }).length, 2);
});

test('repeats: month ends, leap years, every other week, and no drift over clock changes', () => {
  assert.deepEqual(occurrences({ freq: 'monthly', every: 1 }, '2026-01-31', '2026-01-01', '2026-05-31'), ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31']);
  assert.deepEqual(occurrences({ freq: 'yearly', every: 1 }, '2024-02-29', '2024-01-01', '2028-12-31'), ['2024-02-29', '2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']);
  assert.deepEqual(occurrences({ freq: 'weekly', every: 2, days: [1, 5] }, '2026-06-10', '2026-06-01', '2026-06-30'), ['2026-06-12', '2026-06-22', '2026-06-26']);
  assert.equal(occurrences({ freq: 'daily', every: 1 }, '2026-01-01', '2026-01-01', '2026-12-31').length, 365);
  assert.equal(occursOn(null, '2026-06-10', '2026-06-10'), true);
  assert.equal(occursOn({ freq: 'daily', every: 1 }, '2026-06-10', '2026-06-20', '2026-06-15'), false);
  assert.equal(nextDate({ freq: 'monthly', every: 1 }, '2026-01-31', '2026-02-10'), '2026-02-28');
  assert.equal(weekday('2026-06-10'), 3);
  assert.equal(describeRule({ freq: 'weekly', every: 1, days: [0, 6] }), 'Every Saturday and Sunday');
  assert.equal(describeRule({ freq: 'weekly', every: 1, days: [1, 2, 3, 4, 5] }), 'Every weekday');
  assert.equal(describeRule({ freq: 'monthly', every: 1 }, '2026-06-05'), 'Every month on day 5');
  assert.equal(cleanRule({ freq: 'hourly' }), null);
  assert.deepEqual(cleanRule({ freq: 'weekly', every: 'x', days: [9, 1, '1'] }), { freq: 'weekly', every: 1, days: [1] });
});
