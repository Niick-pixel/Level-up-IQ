// Landmarks: where in the world is it?
import { table, askTable } from '../_engine/facts.js';

export const meta = {
  id: 'landmarks',
  name: 'Landmarks',
  blurb: 'Where in the world is it?',
  howTo: ['Pick the country or the place that belongs to the landmark.', 'Each answer comes with one thing worth knowing.', 'Higher levels leave the postcards behind.'],
  skills: ['knowledge'],
  durationRange: [60, 240],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

export const COUNT = 10; export const ROWS = table(`1|the Eiffel Tower|France|Built in 1889 for a fair and meant to stand for twenty years.
1|the Colosseum|Italy|It held perhaps 50,000 people and could be emptied in minutes.
1|the Great Pyramid of Giza|Egypt|The tallest building in the world for well over 3,000 years.
1|the Taj Mahal|India|A tomb Shah Jahan built for his wife Mumtaz Mahal.
1|the Statue of Liberty|the United States|A gift from France; Eiffel’s firm built the frame inside.
1|Big Ben|the United Kingdom|Strictly, Big Ben is the bell, not the tower.
1|Machu Picchu|Peru|An Inca town at about 2,400 metres, built without mortar.
1|the Sydney Opera House|Australia|Its architect, Jørn Utzon, never saw it finished.
1|the Acropolis|Greece|The Parthenon on top was once painted in bright colours.
1|the Great Wall|China|Many walls from many centuries. It can’t be seen from the Moon.
1|Christ the Redeemer|Brazil|The statue above Rio is struck by lightning several times a year.
1|Mount Fuji|Japan|A volcano that last erupted in 1707.
1|the Sagrada Família|Spain|Gaudí’s church, under construction since 1882.
2|Petra|Jordan|A city cut into red rock by the Nabataeans.
2|Angkor Wat|Cambodia|The largest religious monument in the world, first Hindu, then Buddhist.
2|Hagia Sophia|Turkey|Its dome was the largest of any church for nearly a thousand years.
2|Chichén Itzá|Mexico|At the equinox a snake of shadow climbs down the pyramid.
2|the Burj Khalifa|the United Arab Emirates|828 metres: the tallest building since 2010.
2|Neuschwanstein Castle|Germany|Built in the 1800s by a king who dreamed of the Middle Ages.
2|the Little Mermaid statue|Denmark|From 1913, and only 1.25 metres tall.
2|the Atomium|Belgium|An iron crystal, enlarged 165 billion times, for the 1958 fair.
2|Table Mountain|South Africa|Its flat top was once the bottom of a valley.
2|the moai statues of Easter Island|Chile|Nearly 900 figures; the island is 3,500 km from the mainland.
2|Borobudur|Indonesia|The largest Buddhist temple, hidden under ash for centuries.
2|the Petronas Towers|Malaysia|The tallest buildings in the world from 1998 to 2004.
2|Charles Bridge|the Czech Republic|Begun in 1357. It links the old town of Prague to the castle.
2|Victoria Falls on the Zambian and Zimbabwean border, seen from Livingstone|Zambia|Local people call them “the smoke that thunders”.
2|the Matterhorn, seen from Zermatt|Switzerland|First climbed in 1865; four of the seven climbers died on the way down.
3|the rock churches of Lalibela|Ethiopia|Eleven churches carved downwards out of solid rock around 1200.
3|Sigiriya, the Lion Rock|Sri Lanka|A palace on top of a rock 180 metres high, from the fifth century.
3|the temples of Bagan|Myanmar|More than 2,000 temples are left on one plain.
3|the Great Mosque of Djenné|Mali|The largest mud building; the town replasters it together every year.
3|the Registan|Uzbekistan|Three great schools around a square in Samarkand.
3|Persepolis|Iran|The ceremonial capital of the Persian Empire, burned in 330 BC.
3|the ruins of Carthage|Tunisia|Hannibal’s city, destroyed by Rome in 146 BC.
3|Leptis Magna|Libya|One of the best preserved Roman cities anywhere.
3|the Tiger’s Nest monastery|Bhutan|It clings to a cliff 900 metres above the valley.
3|Geghard monastery|Armenia|Partly carved out of the mountain beside it.
3|Baalbek|Lebanon|Its Roman temple to Jupiter used some of the largest stones ever cut.
3|Derawar Fort|Pakistan|Forty huge bastions rise out of the Cholistan desert.
3|the Nubian pyramids of Meroë|Sudan|There are more pyramids in this country than in Egypt.
3|Bran Castle|Romania|Sold as Dracula’s castle, though Vlad hardly set foot in it.
3|Tikal|Guatemala|A Maya city whose temples stand above the rainforest.
3|the Citadelle Laferrière|Haiti|A mountain fortress built by freed slaves after 1804.
3|Wieliczka salt mine|Poland|It has a whole chapel carved from salt, chandeliers included.
3|Skellig Michael|Ireland|Monks lived in stone huts on this rock from about the sixth century.`.replace('Victoria Falls on the Zambian and Zimbabwean border, seen from Livingstone', 'Livingstone, the town by Victoria Falls,'));
export const makeQuestions = (rng, d) => askTable(rng, ROWS, d, COUNT, [{ from: 'a', to: 'b', ask: (r) => `Where ${/statues|temples|ruins|churches|pyramids|Towers/.test(r.a) ? 'are' : 'is'} ${r.a.replace(/,$/, '')}?` }, { from: 'b', to: 'a', ask: (r) => `Which of these is in ${r.b}?` }]).map((q) => ({ ...q, options: q.options.map((o) => { const t = o.replace(/,$/, ''); return t[0].toUpperCase() + t.slice(1); }) }));
