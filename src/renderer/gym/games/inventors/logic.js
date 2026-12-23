// Who invented it? People and the things they are known for.
import { table, askTable } from '../_engine/facts.js';

export const meta = {
  id: 'inventors',
  name: 'Who invented it?',
  blurb: 'Who is behind the telephone, the World Wide Web, or the zip?',
  howTo: ['Match the person to the invention or discovery.', 'Few inventions have only one parent: the explanation says more.', 'Higher levels bring lesser-known names.'],
  skills: ['knowledge'],
  durationRange: [60, 240],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

export const COUNT = 10; export const ROWS = table(`1|the World Wide Web|Tim Berners-Lee|He proposed it at CERN in 1989 and gave it away for free.
1|the theory of general relativity|Albert Einstein|Published in 1915: gravity as the bending of space and time.
1|penicillin|Alexander Fleming|He noticed in 1928 that a mould killed his bacteria. Florey and Chain made it a medicine.
1|the patented telephone|Alexander Graham Bell|His patent is from 1876. Elisha Gray and Antonio Meucci had worked on it too.
1|the theory of evolution by natural selection|Charles Darwin|Alfred Russel Wallace had the same idea; both were presented in 1858.
1|the printing press with movable metal type in Europe|Johannes Gutenberg|Around 1450. Movable type had existed in China and Korea before.
1|the law of universal gravitation|Isaac Newton|Published in the Principia in 1687.
1|radium and polonium|Marie Curie|Found with Pierre Curie in 1898. She won Nobel Prizes in two sciences.
1|dynamite|Alfred Nobel|Patented in 1867. His fortune pays for the Nobel Prizes.
1|the first powered aeroplane flight|the Wright brothers|In 1903, twelve seconds over the sand near Kitty Hawk.
1|pasteurisation|Louis Pasteur|Gentle heating kills germs. He also made a rabies vaccine.
1|the phonograph|Thomas Edison|In 1877, the first machine that could record and play sound.
2|the smallpox vaccine|Edward Jenner|In 1796. “Vaccine” comes from the Latin word for cow.
2|the periodic table|Dmitri Mendeleev|In 1869. He left gaps for elements nobody had found yet.
2|the induction motor for alternating current|Nikola Tesla|He showed it in 1888. Galileo Ferraris had a similar motor.
2|the first computer program, written for the Analytical Engine|Ada Lovelace|Published in 1843, a century before there was a machine to run it.
2|X-rays|Wilhelm Röntgen|In 1895. The first picture showed his wife’s hand.
2|the reading system of raised dots|Louis Braille|He was fifteen when he worked it out, in 1824.
2|the battery|Alessandro Volta|The voltaic pile, 1800. The volt is named after him.
2|the lightning rod|Benjamin Franklin|From about 1750, after his work on electricity.
2|the laws of heredity in pea plants|Gregor Mendel|Published in 1866 and overlooked for more than thirty years.
2|the first practical ballpoint pen|László Bíró|Patented in 1938. In many countries a pen is still called a biro.
2|radio waves shown by experiment|Heinrich Hertz|In the late 1880s. The unit for frequency is named after him.
2|the idea of a universal computing machine|Alan Turing|In a paper from 1936. He later helped to break Enigma.
2|the safety match’s forerunner, the friction match|John Walker|An English chemist, in 1826. He never patented it.
2|movable-type printing with clay characters|Bi Sheng|In China around 1040, four centuries before Gutenberg.
3|the spreading-spectrum radio idea behind later wireless|Hedy Lamarr|The film star patented frequency hopping with George Antheil in 1942.
3|Kevlar|Stephanie Kwolek|At DuPont in 1965. It is five times as strong as steel for its weight.
3|the first compiler for a programming language|Grace Hopper|The A-0 system, 1952. She also paved the way for COBOL.
3|the three-point car seat belt|Nils Bohlin|For Volvo in 1959. The patent was opened to every car maker.
3|the shipping container system|Malcolm McLean|His first container ship sailed in 1956.
3|the hook-and-loop fastener, Velcro|George de Mestral|He looked at burrs from his dog’s coat under a microscope.
3|the pulsar signal in the data|Jocelyn Bell Burnell|In 1967 as a student. The Nobel Prize went to her supervisor.
3|nuclear fission explained in theory|Lise Meitner|With Otto Frisch, 1938 to 1939. Hahn alone received the Nobel Prize.
3|the marine chronometer|John Harrison|A carpenter who solved the problem of longitude at sea in the 1700s.
3|the blue LED that made white light possible|Shuji Nakamura|With Akasaki and Amano he shared the 2014 Nobel Prize in Physics.
3|the cotton-friendly power loom|Edmund Cartwright|Patented in 1785, he had never seen a loom at work before.
3|the PCR method for copying DNA|Kary Mullis|In 1983. It made modern genetic tests possible.
3|oral rehydration therapy in large field use|Dilip Mahalanabis|In 1971 he used simple salt and sugar water in refugee camps.
3|the elevator safety brake|Elisha Otis|He had the rope cut in public in 1854 to prove it.`.replace('the spreading-spectrum radio idea', 'frequency hopping, a radio idea').replace('the cotton-friendly power loom', 'the power loom').replace('the safety match’s forerunner, the friction match', 'the friction match'));
export const makeQuestions = (rng, d) => askTable(rng, ROWS, d, COUNT, [{ from: 'a', to: 'b', ask: (r) => `Who is known for ${r.a}?` }, { from: 'b', to: 'a', ask: (r) => `What ${/brothers/.test(r.b) ? 'are' : 'is'} ${r.b} known for?` }]);
