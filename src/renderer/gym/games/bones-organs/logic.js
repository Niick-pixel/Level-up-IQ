// Bones and organs: the human body, from the everyday to the medical names.
import { facts, askFacts } from '../_engine/facts.js';

export const meta = {
  id: 'bones-organs',
  name: 'Bones and organs',
  blurb: 'What is it called, where is it, and what does it do?',
  howTo: ['Pick the right answer.', 'The explanation tells you a little more.', 'Higher levels use the medical names.'],
  skills: ['knowledge'],
  durationRange: [60, 240],
  difficultyRange: [1, 10],
  offline: true,
  lang: ['en'],
};

export const COUNT = 10; export const FACTS = facts(`1|What pumps blood through the body?|the heart|the liver;the lungs;the kidneys|It beats about 100,000 times a day.
1|Where does the body take in oxygen?|the lungs|the stomach;the liver;the spleen|Tiny air sacs, the alveoli, pass it to the blood.
1|Which bones protect the heart and lungs?|the ribs|the pelvis;the skull;the shoulder blades|Most people have twelve pairs.
1|What is the bony case around the brain called?|the skull|the spine;the pelvis;the sternum|It is made of 22 bones, most of them grown together.
1|Which organ filters the blood and makes urine?|the kidneys|the lungs;the pancreas;the gallbladder|You have two, each about the size of a fist.
1|Which is the largest organ of the body?|the skin|the liver;the brain;the lungs|The liver is the largest organ inside the body.
1|What is the longest bone in the body?|the thigh bone|the shin bone;the upper arm bone;the collarbone|Its medical name is the femur.
1|What is the kneecap called in medicine?|patella|scapula;ulna;sternum|It protects the knee joint.
1|What joins muscles to bones?|tendons|ligaments;nerves;veins|Ligaments join bones to other bones.
1|Which organ breaks food down with strong acid?|the stomach|the liver;the bladder;the large intestine|Its lining renews itself every few days.
1|How many bones does a grown person usually have?|206|106;306;412|Babies are born with more; some grow together later.
1|Which vessels carry blood away from the heart?|arteries|veins;nerves;tendons|Veins bring it back.
2|What is the collarbone called in medicine?|clavicle|scapula;sternum;fibula|The word means “little key”.
2|What is the shoulder blade called in medicine?|scapula|clavicle;patella;sacrum|Many muscles of the shoulder start there.
2|Which two bones are in the forearm?|radius and ulna|tibia and fibula;femur and patella;humerus and scapula|The radius is on the thumb side.
2|Which two bones are in the lower leg?|tibia and fibula|radius and ulna;femur and tibia;talus and ulna|The tibia, the shin bone, carries most of the weight.
2|Which organ makes insulin?|the pancreas|the liver;the thyroid;the spleen|Insulin lets cells take sugar from the blood.
2|Which organ makes bile?|the liver|the gallbladder;the pancreas;the stomach|The gallbladder only stores it.
2|Where is the smallest bone of the body?|in the ear|in the nose;in the little toe;in the wrist|The stirrup is about 3 mm long.
2|What is the breastbone called in medicine?|sternum|sacrum;ilium;hyoid|The upper ribs join it in front.
2|What is the main job of red blood cells?|to carry oxygen|to fight germs;to stop bleeding;to digest fat|Platelets stop bleeding, white cells fight germs.
2|Which muscle does most of the work when you breathe?|the diaphragm|the biceps;the trapezius;the abdominals|It lies under the lungs. Hiccups are its cramps.
2|Which gland in the neck sets the speed of the metabolism?|the thyroid|the adrenal gland;the pineal gland;the thymus|It needs iodine to work.
2|Where in the body are most nutrients taken up?|the small intestine|the stomach;the large intestine;the liver|It is about six metres long.
2|How many chambers does the human heart have?|four|two;three;six|Two atria above, two ventricles below.
2|What is the upper arm bone called?|humerus|radius;femur;ulna|The “funny bone” is really a nerve running along it.
3|What are the eight small bones of the wrist called?|carpals|tarsals;phalanges;metatarsals|Tarsals are in the ankle.
3|Which bone isn’t connected to any other bone?|the hyoid|the patella;the coccyx;the vomer|It sits in the throat and holds the tongue.
3|What is the first neck vertebra called?|atlas|axis;coccyx;sacrum|It carries the head, like the Titan in the myth.
3|What are the filtering units of the kidney called?|nephrons|alveoli;neurons;villi|Each kidney has roughly a million.
3|Which part of the brain keeps balance and fine movement?|the cerebellum|the hypothalamus;the amygdala;the frontal lobe|The name means “little brain”.
3|Which valve lies between the left atrium and the left ventricle?|the mitral valve|the tricuspid valve;the aortic valve;the pulmonary valve|It is named after a bishop’s hat, the mitre.
3|What are the finger and toe bones called?|phalanges|carpals;metacarpals;sesamoids|Two in each thumb and big toe, three in the others.
3|Which bone is the heel?|calcaneus|talus;cuboid;navicular|It takes the first shock of every step.
3|Which blood vessel brings blood from the lungs to the heart?|the pulmonary vein|the pulmonary artery;the aorta;the vena cava|It is the vein that carries oxygen-rich blood.
3|Which part of the brain is central to forming new memories?|the hippocampus|the cerebellum;the medulla;the pons|It is named after the seahorse, for its shape.
3|Where are red blood cells made in adults?|in the bone marrow|in the liver;in the spleen;in the kidneys|About two million every second.
3|What covers the ends of bones in a joint?|cartilage|enamel;periosteum;keratin|It has no blood vessels, so it heals slowly.
3|Which gland sits on top of each kidney?|the adrenal gland|the thymus;the pituitary gland;the parathyroid gland|It makes adrenaline and cortisol.`);
export const makeQuestions = (rng, d) => askFacts(rng, FACTS, d, COUNT);
