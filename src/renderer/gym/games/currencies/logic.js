// Currencies: which money do people pay with?
import { table, askTable } from '../_engine/facts.js';

export const meta = {
  id: 'currencies',
  name: 'Currencies',
  blurb: 'Which money do people pay with, and where?',
  howTo: ['Match a country and its currency.', 'Many countries share a name for their money, so the questions are chosen to have one right answer.', 'Higher levels travel further.'],
  skills: ['knowledge'],
  durationRange: [60, 180],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

export const COUNT = 10; export const ROWS = table(`1|Japan|yen
1|the United Kingdom|pound sterling
1|the United States|US dollar
1|India|Indian rupee
1|Switzerland|Swiss franc
1|China|renminbi (yuan)
1|Russia|rouble
1|Mexico|Mexican peso
1|Germany|euro
1|Sweden|Swedish krona
1|Brazil|real
1|South Africa|rand
1|Poland|złoty
1|Turkey|Turkish lira
2|South Korea|South Korean won
2|Hungary|forint
2|the Czech Republic|Czech koruna
2|Thailand|baht
2|Israel|new shekel
2|Vietnam|đồng
2|Peru|sol
2|Indonesia|rupiah
2|Malaysia|ringgit
2|Ukraine|hryvnia
2|Romania|leu
2|Egypt|Egyptian pound
2|Morocco|Moroccan dirham
2|Nigeria|naira
2|Saudi Arabia|Saudi riyal
2|Bangladesh|taka
2|Kenya|Kenyan shilling
3|Mongolia|tögrög
3|Kazakhstan|tenge
3|Ghana|cedi
3|Ethiopia|birr
3|Guatemala|quetzal
3|Honduras|lempira
3|Paraguay|guaraní
3|Costa Rica|colón
3|Panama|balboa
3|Georgia|lari
3|Armenia|dram
3|Azerbaijan|manat
3|Laos|kip
3|Cambodia|riel
3|Myanmar|kyat
3|Bhutan|ngultrum
3|Botswana|pula
3|Zambia|kwacha
3|Albania|lek
3|Papua New Guinea|kina
3|Tonga|paʻanga
3|Samoa|tala
3|Angola|kwanza
3|Mozambique|metical
3|the Gambia|dalasi`); const WHY = { quetzal: 'It is named after the bird the Maya held sacred.', pula: '“Pula” means rain, which is precious there.', balboa: 'It is named after the explorer; US dollar notes are used beside it.', rand: 'It is named after the Witwatersrand, the ridge where the gold was found.', 'renminbi (yuan)': 'Renminbi is the currency, yuan is the unit you count in.', lempira: 'It is named after a leader who fought the Spanish.' };
export const makeQuestions = (rng, d) => askTable(rng, ROWS.map((r) => ({ ...r, why: `${r.a[0].toUpperCase()}${r.a.slice(1)}: ${r.b}. ${WHY[r.b] || ''}`.trim() })), d, COUNT, [{ from: 'a', to: 'b', ask: (r) => `What do you pay with in ${r.a}?` }, { from: 'b', to: 'a', ask: (r) => `Where do you pay with the ${r.b}?` }]).map((q) => ({ ...q, options: q.options.map((o) => o[0].toUpperCase() + o.slice(1)) }));
