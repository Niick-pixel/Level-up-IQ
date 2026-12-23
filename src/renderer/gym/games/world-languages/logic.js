// World languages: recognise a language by its greeting, its thanks, or its script.
import { table, askTable } from '../_engine/facts.js';

export const meta = {
  id: 'world-languages',
  name: 'World languages',
  blurb: 'Which language says “kiitos”, and which one “terima kasih”?',
  howTo: ['Look at the words and pick the language.', 'Letters, accents and little words give it away.', 'Higher levels bring languages that look alike.'],
  skills: ['knowledge', 'language'],
  durationRange: [60, 240],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

export const COUNT = 10; export const ROWS = table(`1|merci|French|“Thank you.”
1|danke|German|“Thank you.”
1|gracias|Spanish|“Thank you.”
1|grazie|Italian|“Thank you.”
1|obrigado|Portuguese|“Thank you”, said by a man; a woman says obrigada.
1|спасибо|Russian|“Spasibo”: thank you.
1|谢谢|Chinese|“Xièxie”: thank you.
1|ありがとう|Japanese|“Arigatō”: thank you. The round letters are hiragana.
1|شكرا|Arabic|“Shukran”: thank you. Written from right to left.
1|tack|Swedish|“Thank you.”
1|ευχαριστώ|Greek|“Efcharistó”: thank you.
1|teşekkür ederim|Turkish|“I thank you.” The ş gives it away.
2|kiitos|Finnish|“Thank you.” Finnish is related to Estonian and Hungarian, not to Swedish.
2|dziękuję|Polish|“Thank you.” The ę is a Polish letter.
2|köszönöm|Hungarian|“Thank you.”
2|děkuji|Czech|“Thank you.” The little hook is called háček.
2|감사합니다|Korean|“Gamsahamnida.” The script, Hangul, was designed in the 1440s.
2|terima kasih|Indonesian|“Thank you”, literally “receive love”. Malay says it too.
2|धन्यवाद|Hindi|“Dhanyavaad”, in the Devanagari script.
2|תודה|Hebrew|“Toda”: thank you. Written from right to left.
2|ขอบคุณ|Thai|“Khop khun”: thank you. Thai writes without spaces between words.
2|cảm ơn|Vietnamese|“Thank you.” The marks show the tones.
2|asante|Swahili|“Thank you”, spoken by well over a hundred million people in East Africa.
2|mulțumesc|Romanian|“Thank you.” A Romance language, like Italian.
2|takk fyrir|Icelandic|“Thanks for that.” Close to the language of the sagas.
2|dank je wel|Dutch|“Thank you.”
3|aitäh|Estonian|“Thank you.” Compare the Finnish kiitos.
3|paldies|Latvian|“Thank you.” One of the two living Baltic languages.
3|ačiū|Lithuanian|“Thank you.” It has kept many very old features that its relatives lost.
3|diolch|Welsh|“Thank you.”
3|go raibh maith agat|Irish|“May good be with you”: thank you.
3|eskerrik asko|Basque|“Many thanks.” Basque isn’t related to any other known language.
3|გმადლობთ|Georgian|“Gmadlobt”: thank you. The script is used by hardly any other language.
3|շնորհակալություն|Armenian|“Shnorhakalutyun.” The alphabet dates from about the year 405.
3|நன்றி|Tamil|“Nandri”: thank you. Tamil has been written for over two thousand years.
3|አመሰግናለሁ|Amharic|“Ameseginalehu.” The Ge’ez script writes whole syllables.
3|faleminderit|Albanian|“Thank you.” Albanian is a branch of its own.
3|mahalo|Hawaiian|“Thank you.”
3|salamat|Tagalog|“Thank you”, in the Philippines.
3|rahmat|Uzbek|“Thank you.” The word came from Arabic.
3|grazzi|Maltese|“Thank you.” The only Semitic language written in Latin letters as a rule.
3|dankie|Afrikaans|“Thank you.” It grew out of Dutch.`);
export const makeQuestions = (rng, d) => askTable(rng, ROWS, d, COUNT, [{ from: 'a', to: 'b', ask: () => 'Which language is this?', detail: (r) => r.a }, { from: 'b', to: 'a', ask: (r) => `How do you say thank you in ${r.b}?` }], d >= 8 ? 4 : 3).map((q) => ({ ...q, explain: `${q.row.b}: ${q.row.why}` }));
