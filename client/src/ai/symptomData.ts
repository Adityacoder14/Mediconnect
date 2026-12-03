/**
 * Knowledge base for the AI Symptom Checker.
 *
 * Mock mode: a weighted symptom -> condition model that runs in the browser.
 * With the real backend, the same inputs go to the Python FastAPI service, where a trained
 * scikit-learn model returns the predictions in the same format.
 *
 * Educational use only. It is not a medical diagnosis.
 */

export interface SymptomDef {
  id: string
  label: string
  category: string
  /** Words people type for this symptom, used to read free text */
  synonyms: string[]
}

export type Urgency = 'self_care' | 'see_doctor' | 'urgent' | 'emergency'

export interface ConditionDef {
  id: string
  name: string
  description: string
  /** symptom id -> weight (3 = key symptom, 2 = common, 1 = sometimes) */
  symptoms: Record<string, number>
  specialist: string
  departmentId?: string
  urgency: Urgency
  precautions: string[]
  gender?: 'male' | 'female'
  /** 'acute' = usually days, 'chronic' = weeks or longer */
  course?: 'acute' | 'chronic'
}

export const SYMPTOM_CATEGORIES = [
  'General',
  'Head & nerves',
  'Ear, nose, throat & eyes',
  'Chest & breathing',
  'Stomach & digestion',
  'Urinary & reproductive',
  'Skin & hair',
  'Bones & muscles',
  'Mind & sleep',
]

export const SYMPTOMS: SymptomDef[] = [
  // General
  { id: 'fever', label: 'Fever', category: 'General', synonyms: ['fever', 'high fever', 'temperature', 'feverish', 'high temp', 'bukhar'] },
  { id: 'chills', label: 'Chills or shivering', category: 'General', synonyms: ['chills', 'shivering', 'rigor', 'shaking'] },
  { id: 'fatigue', label: 'Tiredness', category: 'General', synonyms: ['tired', 'tiredness', 'fatigue', 'exhausted', 'low energy'] },
  { id: 'weakness', label: 'Weakness', category: 'General', synonyms: ['weakness', 'weak', 'no strength'] },
  { id: 'body_ache', label: 'Body ache', category: 'General', synonyms: ['body ache', 'body pain', 'muscle pain', 'muscle ache', 'aching'] },
  { id: 'weight_loss', label: 'Unexplained weight loss', category: 'General', synonyms: ['weight loss', 'losing weight', 'lost weight'] },
  { id: 'weight_gain', label: 'Weight gain', category: 'General', synonyms: ['weight gain', 'gaining weight', 'gained weight'] },
  { id: 'night_sweats', label: 'Night sweats', category: 'General', synonyms: ['night sweats', 'sweating at night'] },
  { id: 'sweating', label: 'Heavy sweating', category: 'General', synonyms: ['sweating', 'sweaty', 'cold sweat'] },
  { id: 'loss_of_appetite', label: 'Loss of appetite', category: 'General', synonyms: ['loss of appetite', 'not hungry', 'no appetite', 'cannot eat'] },
  { id: 'swollen_glands', label: 'Swollen neck glands', category: 'General', synonyms: ['swollen glands', 'swollen lymph', 'neck swelling'] },
  { id: 'pale_skin', label: 'Pale skin', category: 'General', synonyms: ['pale', 'pale skin', 'pallor'] },
  { id: 'excessive_thirst', label: 'Excessive thirst', category: 'General', synonyms: ['thirsty', 'excessive thirst', 'very thirsty'] },
  { id: 'excessive_hunger', label: 'Excessive hunger', category: 'General', synonyms: ['always hungry', 'excessive hunger'] },
  { id: 'cold_intolerance', label: 'Feeling cold all the time', category: 'General', synonyms: ['feel cold', 'cold intolerance', 'always cold'] },

  // Head & nerves
  { id: 'headache', label: 'Headache', category: 'Head & nerves', synonyms: ['headache', 'head ache', 'head pain', 'head hurts'] },
  { id: 'dizziness', label: 'Dizziness', category: 'Head & nerves', synonyms: ['dizzy', 'dizziness', 'giddiness', 'spinning', 'lightheaded', 'vertigo'] },
  { id: 'fainting', label: 'Fainting', category: 'Head & nerves', synonyms: ['fainted', 'fainting', 'passed out', 'blackout', 'unconscious'] },
  { id: 'confusion', label: 'Confusion', category: 'Head & nerves', synonyms: ['confused', 'confusion', 'disoriented'] },
  { id: 'seizures', label: 'Seizures or fits', category: 'Head & nerves', synonyms: ['seizure', 'seizures', 'fits', 'convulsion'] },
  { id: 'numbness', label: 'Numbness', category: 'Head & nerves', synonyms: ['numb', 'numbness'] },
  { id: 'tingling', label: 'Tingling in hands or feet', category: 'Head & nerves', synonyms: ['tingling', 'pins and needles', 'burning feet'] },
  { id: 'one_sided_weakness', label: 'Weakness on one side of the body', category: 'Head & nerves', synonyms: ['one side weak', 'one sided weakness', 'face drooping', 'arm weakness'] },
  { id: 'slurred_speech', label: 'Slurred speech', category: 'Head & nerves', synonyms: ['slurred speech', 'difficulty speaking', 'cannot speak'] },
  { id: 'light_sensitivity', label: 'Sensitivity to light', category: 'Head & nerves', synonyms: ['light hurts', 'sensitive to light', 'photophobia'] },

  // ENT & eyes
  { id: 'sore_throat', label: 'Sore throat', category: 'Ear, nose, throat & eyes', synonyms: ['sore throat', 'throat pain', 'painful swallowing', 'throat infection'] },
  { id: 'runny_nose', label: 'Runny nose', category: 'Ear, nose, throat & eyes', synonyms: ['runny nose', 'running nose', 'cold', 'nose running'] },
  { id: 'blocked_nose', label: 'Blocked nose', category: 'Ear, nose, throat & eyes', synonyms: ['blocked nose', 'stuffy nose', 'nasal congestion', 'congestion'] },
  { id: 'sneezing', label: 'Sneezing', category: 'Ear, nose, throat & eyes', synonyms: ['sneeze', 'sneezing'] },
  { id: 'loss_of_smell', label: 'Loss of smell or taste', category: 'Ear, nose, throat & eyes', synonyms: ['loss of smell', 'no smell', 'loss of taste', 'cannot smell'] },
  { id: 'facial_pain', label: 'Pain around eyes or cheeks', category: 'Ear, nose, throat & eyes', synonyms: ['facial pain', 'sinus pain', 'cheek pain', 'face pain'] },
  { id: 'ear_pain', label: 'Ear pain', category: 'Ear, nose, throat & eyes', synonyms: ['ear pain', 'earache', 'ear ache'] },
  { id: 'hearing_loss', label: 'Reduced hearing', category: 'Ear, nose, throat & eyes', synonyms: ['hearing loss', 'cannot hear', 'blocked ear'] },
  { id: 'hoarse_voice', label: 'Hoarse voice', category: 'Ear, nose, throat & eyes', synonyms: ['hoarse', 'hoarseness', 'voice change', 'lost voice'] },
  { id: 'red_eyes', label: 'Red eyes', category: 'Ear, nose, throat & eyes', synonyms: ['red eye', 'red eyes', 'pink eye', 'eye flu'] },
  { id: 'itchy_eyes', label: 'Itchy or watery eyes', category: 'Ear, nose, throat & eyes', synonyms: ['itchy eyes', 'watery eyes', 'eye itching'] },
  { id: 'eye_discharge', label: 'Sticky eye discharge', category: 'Ear, nose, throat & eyes', synonyms: ['eye discharge', 'sticky eyes'] },
  { id: 'eye_pain', label: 'Pain behind the eyes', category: 'Ear, nose, throat & eyes', synonyms: ['pain behind eyes', 'pain behind my eyes', 'pain behind the eyes', 'behind my eyes', 'eye pain'] },
  { id: 'blurred_vision', label: 'Blurred vision', category: 'Ear, nose, throat & eyes', synonyms: ['blurred vision', 'blurry vision', 'vision problem'] },

  // Chest & breathing
  { id: 'cough', label: 'Cough', category: 'Chest & breathing', synonyms: ['cough', 'coughing'] },
  { id: 'dry_cough', label: 'Dry cough', category: 'Chest & breathing', synonyms: ['dry cough'] },
  { id: 'wet_cough', label: 'Cough with phlegm', category: 'Chest & breathing', synonyms: ['phlegm', 'sputum', 'mucus', 'wet cough', 'productive cough'] },
  { id: 'coughing_blood', label: 'Coughing up blood', category: 'Chest & breathing', synonyms: ['coughing blood', 'blood in cough', 'blood in sputum'] },
  { id: 'breathlessness', label: 'Shortness of breath', category: 'Chest & breathing', synonyms: ['breathless', 'breathlessness', 'short of breath', 'difficulty breathing', 'cannot breathe'] },
  { id: 'wheezing', label: 'Wheezing', category: 'Chest & breathing', synonyms: ['wheeze', 'wheezing', 'whistling breath'] },
  { id: 'chest_tightness', label: 'Chest tightness', category: 'Chest & breathing', synonyms: ['chest tightness', 'tight chest'] },
  { id: 'chest_pain', label: 'Chest pain', category: 'Chest & breathing', synonyms: ['chest pain', 'pain in chest', 'chest hurts', 'chest pressure'] },
  { id: 'arm_jaw_pain', label: 'Pain spreading to left arm or jaw', category: 'Chest & breathing', synonyms: ['left arm pain', 'jaw pain', 'pain in left arm'] },
  { id: 'palpitations', label: 'Racing or pounding heartbeat', category: 'Chest & breathing', synonyms: ['palpitations', 'heart racing', 'fast heartbeat', 'pounding heart'] },
  { id: 'leg_swelling', label: 'Swollen feet or legs', category: 'Chest & breathing', synonyms: ['swollen legs', 'swollen feet', 'leg swelling', 'ankle swelling'] },

  // Stomach & digestion
  { id: 'nausea', label: 'Nausea', category: 'Stomach & digestion', synonyms: ['nausea', 'nauseous', 'feel like vomiting', 'queasy'] },
  { id: 'vomiting', label: 'Vomiting', category: 'Stomach & digestion', synonyms: ['vomit', 'vomiting', 'throwing up', 'puking'] },
  { id: 'diarrhoea', label: 'Loose motions', category: 'Stomach & digestion', synonyms: ['diarrhoea', 'diarrhea', 'loose motion', 'loose motions', 'loose stools'] },
  { id: 'constipation', label: 'Constipation', category: 'Stomach & digestion', synonyms: ['constipation', 'constipated', 'hard stools'] },
  { id: 'abdominal_pain', label: 'Stomach pain', category: 'Stomach & digestion', synonyms: ['stomach pain', 'abdominal pain', 'stomach ache', 'tummy pain', 'belly pain'] },
  { id: 'right_lower_pain', label: 'Pain in lower right belly', category: 'Stomach & digestion', synonyms: ['lower right abdomen', 'right side belly pain', 'right lower abdominal pain'] },
  { id: 'heartburn', label: 'Heartburn or acidity', category: 'Stomach & digestion', synonyms: ['acidity', 'heartburn', 'acid reflux', 'burning chest after food', 'gas'] },
  { id: 'bloating', label: 'Bloating', category: 'Stomach & digestion', synonyms: ['bloating', 'bloated', 'gassy'] },
  { id: 'blood_in_stool', label: 'Blood in stool or black stool', category: 'Stomach & digestion', synonyms: ['blood in stool', 'black stool', 'bloody stool'] },
  { id: 'jaundice', label: 'Yellow eyes or skin', category: 'Stomach & digestion', synonyms: ['yellow eyes', 'yellow skin', 'jaundice'] },
  { id: 'dark_urine', label: 'Dark urine', category: 'Stomach & digestion', synonyms: ['dark urine', 'dark yellow urine'] },

  // Urinary & reproductive
  { id: 'burning_urination', label: 'Burning while passing urine', category: 'Urinary & reproductive', synonyms: ['burning urination', 'burning urine', 'painful urination', 'burning while urinating'] },
  { id: 'frequent_urination', label: 'Frequent urination', category: 'Urinary & reproductive', synonyms: ['frequent urination', 'urinating often', 'peeing a lot'] },
  { id: 'blood_in_urine', label: 'Blood in urine', category: 'Urinary & reproductive', synonyms: ['blood in urine', 'red urine'] },
  { id: 'flank_pain', label: 'Pain in the side or lower back', category: 'Urinary & reproductive', synonyms: ['flank pain', 'side pain', 'kidney pain'] },
  { id: 'irregular_periods', label: 'Irregular periods', category: 'Urinary & reproductive', synonyms: ['irregular periods', 'missed periods', 'late periods'] },
  { id: 'painful_periods', label: 'Painful periods', category: 'Urinary & reproductive', synonyms: ['painful periods', 'period pain', 'menstrual cramps'] },
  { id: 'pelvic_pain', label: 'Lower belly (pelvic) pain', category: 'Urinary & reproductive', synonyms: ['pelvic pain', 'lower abdominal pain'] },

  // Skin & hair
  { id: 'rash', label: 'Rash', category: 'Skin & hair', synonyms: ['rash', 'rashes', 'spots on skin'] },
  { id: 'itching', label: 'Itching', category: 'Skin & hair', synonyms: ['itch', 'itching', 'itchy skin'] },
  { id: 'red_patches', label: 'Red, ring-shaped patches', category: 'Skin & hair', synonyms: ['ring patches', 'red patches', 'ringworm', 'circular rash'] },
  { id: 'blisters', label: 'Fluid-filled blisters', category: 'Skin & hair', synonyms: ['blisters', 'blister', 'water bubbles on skin'] },
  { id: 'hives', label: 'Raised itchy welts (hives)', category: 'Skin & hair', synonyms: ['hives', 'welts', 'urticaria'] },
  { id: 'acne', label: 'Pimples or acne', category: 'Skin & hair', synonyms: ['acne', 'pimples', 'breakouts'] },
  { id: 'dry_skin', label: 'Dry or scaly skin', category: 'Skin & hair', synonyms: ['dry skin', 'scaly skin', 'flaky skin'] },
  { id: 'hair_loss', label: 'Hair fall', category: 'Skin & hair', synonyms: ['hair loss', 'hair fall', 'hair thinning'] },
  { id: 'slow_healing', label: 'Wounds healing slowly', category: 'Skin & hair', synonyms: ['slow healing', 'wounds not healing'] },
  { id: 'excess_hair', label: 'Excess facial or body hair', category: 'Skin & hair', synonyms: ['excess hair', 'facial hair'] },

  // Bones & muscles
  { id: 'joint_pain', label: 'Joint pain', category: 'Bones & muscles', synonyms: ['joint pain', 'knee pain', 'joints hurt', 'arthritis'] },
  { id: 'joint_swelling', label: 'Swollen joints', category: 'Bones & muscles', synonyms: ['swollen joint', 'joint swelling', 'swollen knee'] },
  { id: 'stiffness', label: 'Morning stiffness', category: 'Bones & muscles', synonyms: ['stiffness', 'stiff', 'morning stiffness'] },
  { id: 'back_pain', label: 'Back pain', category: 'Bones & muscles', synonyms: ['back pain', 'backache', 'lower back pain'] },
  { id: 'neck_pain', label: 'Neck pain', category: 'Bones & muscles', synonyms: ['neck pain', 'stiff neck', 'neck stiffness'] },

  // Mind & sleep
  { id: 'anxiety', label: 'Feeling anxious or nervous', category: 'Mind & sleep', synonyms: ['anxious', 'anxiety', 'nervous', 'panic'] },
  { id: 'excessive_worry', label: 'Constant worrying', category: 'Mind & sleep', synonyms: ['worry', 'worrying', 'overthinking', 'stress', 'stressed'] },
  { id: 'low_mood', label: 'Low mood or sadness', category: 'Mind & sleep', synonyms: ['sad', 'low mood', 'depressed', 'hopeless', 'crying'] },
  { id: 'loss_of_interest', label: 'Loss of interest in things', category: 'Mind & sleep', synonyms: ['loss of interest', 'no interest', 'nothing feels good'] },
  { id: 'insomnia', label: 'Trouble sleeping', category: 'Mind & sleep', synonyms: ['insomnia', 'cannot sleep', "can't sleep", 'trouble sleeping', 'sleepless'] },
  { id: 'irritability', label: 'Irritability', category: 'Mind & sleep', synonyms: ['irritable', 'irritability', 'angry easily'] },
]

export const CONDITIONS: ConditionDef[] = [
  {
    id: 'common_cold', name: 'Common cold', course: 'acute',
    description: 'A viral infection of the nose and throat that usually settles in 5 to 7 days.',
    symptoms: { runny_nose: 3, sneezing: 3, blocked_nose: 2, sore_throat: 2, cough: 1, fever: 1, headache: 1 },
    specialist: 'General Physician', departmentId: 'dep_gen', urgency: 'self_care',
    precautions: ['Rest and drink warm fluids', 'Steam inhalation twice a day', 'Gargle with warm salt water for a sore throat', 'See a doctor if fever lasts more than 3 days'],
  },
  {
    id: 'influenza', name: 'Influenza (flu)', course: 'acute',
    description: 'A viral infection that causes sudden fever, body ache and tiredness.',
    symptoms: { fever: 3, body_ache: 3, chills: 2, fatigue: 2, headache: 2, dry_cough: 2, cough: 1, sore_throat: 1, runny_nose: 1 },
    specialist: 'General Physician', departmentId: 'dep_gen', urgency: 'see_doctor',
    precautions: ['Rest at home and avoid crowded places', 'Drink plenty of fluids', 'Paracetamol can reduce fever and pain', 'Get help quickly if breathing becomes difficult'],
  },
  {
    id: 'covid19', name: 'COVID-19', course: 'acute',
    description: 'A viral respiratory infection; loss of smell and dry cough are typical.',
    symptoms: { dry_cough: 3, loss_of_smell: 3, fever: 2, fatigue: 2, breathlessness: 2, cough: 1, sore_throat: 1, body_ache: 1, headache: 1 },
    specialist: 'General Physician', departmentId: 'dep_gen', urgency: 'see_doctor',
    precautions: ['Isolate and wear a mask around others', 'Check oxygen saturation with a pulse oximeter', 'Seek care if SpO2 falls below 94%', 'Take a rapid antigen or RT-PCR test'],
  },
  {
    id: 'dengue', name: 'Dengue fever', course: 'acute',
    description: 'A mosquito-borne viral fever with severe body and joint pain; platelets can fall.',
    symptoms: { fever: 3, body_ache: 3, eye_pain: 3, headache: 2, joint_pain: 2, rash: 2, nausea: 1, vomiting: 1, fatigue: 1 },
    specialist: 'General Physician', departmentId: 'dep_gen', urgency: 'urgent',
    precautions: ['Drink plenty of fluids such as ORS and coconut water', 'Take only paracetamol; avoid ibuprofen and aspirin', 'Get a CBC (platelet count) and dengue NS1 test', 'Go to hospital for bleeding gums, black stools or severe stomach pain'],
  },
  {
    id: 'malaria', name: 'Malaria', course: 'acute',
    description: 'A mosquito-borne infection with fever that comes with chills and sweating.',
    symptoms: { fever: 3, chills: 3, sweating: 2, headache: 2, nausea: 1, vomiting: 1, body_ache: 1, fatigue: 1 },
    specialist: 'General Physician', departmentId: 'dep_gen', urgency: 'urgent',
    precautions: ['Get a malaria antigen test today', 'Do not self-medicate with leftover tablets', 'Use mosquito nets and repellents', 'Drink plenty of fluids'],
  },
  {
    id: 'typhoid', name: 'Typhoid fever', course: 'acute',
    description: 'A bacterial infection from contaminated food or water, with long-lasting fever.',
    symptoms: { fever: 3, abdominal_pain: 2, weakness: 2, loss_of_appetite: 2, headache: 1, constipation: 1, diarrhoea: 1 },
    specialist: 'General Physician', departmentId: 'dep_gen', urgency: 'see_doctor',
    precautions: ['Drink boiled or filtered water only', 'Eat freshly cooked, soft food', 'Complete the full antibiotic course if prescribed', 'Get a blood test (Widal or blood culture)'],
  },
  {
    id: 'gastroenteritis', name: 'Acute gastroenteritis', course: 'acute',
    description: 'A stomach infection that causes loose motions and vomiting.',
    symptoms: { diarrhoea: 3, vomiting: 3, nausea: 2, abdominal_pain: 2, fever: 1, weakness: 1 },
    specialist: 'General Physician', departmentId: 'dep_gen', urgency: 'see_doctor',
    precautions: ['Sip ORS after every loose motion', 'Eat light food such as rice, curd and bananas', 'Avoid street food and milk for a few days', 'See a doctor if you cannot keep fluids down'],
  },
  {
    id: 'gerd', name: 'Acidity (GERD)', course: 'chronic',
    description: 'Stomach acid flowing back into the food pipe, causing burning after meals.',
    symptoms: { heartburn: 3, bloating: 2, nausea: 1, abdominal_pain: 1, chest_pain: 1, hoarse_voice: 1 },
    specialist: 'Gastroenterologist', departmentId: 'dep_gastro', urgency: 'self_care',
    precautions: ['Eat smaller meals and avoid lying down for 2 hours after eating', 'Cut down on spicy, oily food, tea and coffee', 'Raise the head of your bed slightly', 'See a doctor if it happens more than twice a week'],
  },
  {
    id: 'ibs', name: 'Irritable bowel syndrome', course: 'chronic',
    description: 'A long-term gut condition with bloating and changing bowel habits.',
    symptoms: { bloating: 3, abdominal_pain: 2, constipation: 2, diarrhoea: 2 },
    specialist: 'Gastroenterologist', departmentId: 'dep_gastro', urgency: 'see_doctor',
    precautions: ['Keep a food diary to find triggers', 'Eat regular meals with enough fibre', 'Manage stress with exercise or breathing', 'See a doctor if you notice weight loss or blood in stool'],
  },
  {
    id: 'appendicitis', name: 'Appendicitis (possible)', course: 'acute',
    description: 'Inflammation of the appendix; pain usually settles in the lower right belly.',
    symptoms: { right_lower_pain: 3, abdominal_pain: 2, nausea: 2, vomiting: 2, loss_of_appetite: 2, fever: 1 },
    specialist: 'Emergency care (General Surgeon)', urgency: 'emergency',
    precautions: ['Go to the emergency room now', 'Do not eat or drink until a doctor examines you', 'Do not take painkillers that may hide the pain', 'Call 108 if the pain is severe'],
  },
  {
    id: 'hepatitis', name: 'Jaundice (hepatitis)', course: 'acute',
    description: 'Liver inflammation that turns the eyes and skin yellow.',
    symptoms: { jaundice: 3, dark_urine: 3, loss_of_appetite: 2, fatigue: 2, nausea: 1, abdominal_pain: 1, fever: 1 },
    specialist: 'Gastroenterologist', departmentId: 'dep_gastro', urgency: 'urgent',
    precautions: ['Get a liver function test (LFT)', 'Avoid alcohol and unnecessary medicines', 'Drink boiled water and eat simple home food', 'Rest until the doctor advises'],
  },
  {
    id: 'uti', name: 'Urinary tract infection', course: 'acute',
    description: 'A bacterial infection of the bladder or urinary tract.',
    symptoms: { burning_urination: 3, frequent_urination: 3, pelvic_pain: 1, fever: 1, blood_in_urine: 1 },
    specialist: 'Urologist', departmentId: 'dep_uro', urgency: 'see_doctor',
    precautions: ['Drink 2 to 3 litres of water a day', 'Do not hold urine for long', 'Get a urine routine test', 'See a doctor quickly if you have fever or back pain'],
  },
  {
    id: 'kidney_stone', name: 'Kidney stone', course: 'acute',
    description: 'A hard deposit in the kidney or ureter that causes sharp side pain.',
    symptoms: { flank_pain: 3, blood_in_urine: 2, nausea: 1, vomiting: 1, burning_urination: 1 },
    specialist: 'Urologist', departmentId: 'dep_uro', urgency: 'urgent',
    precautions: ['Drink plenty of water', 'An ultrasound can confirm the stone', 'Go to emergency for unbearable pain or fever', 'Limit salt and packaged food'],
  },
  {
    id: 'hypertension', name: 'High blood pressure', course: 'chronic',
    description: 'Blood pressure that stays above normal; often has no symptoms at all.',
    symptoms: { headache: 2, dizziness: 2, blurred_vision: 1, palpitations: 1, fatigue: 1 },
    specialist: 'Cardiologist', departmentId: 'dep_card', urgency: 'see_doctor',
    precautions: ['Check your blood pressure on 3 different days', 'Reduce salt, pickles and papad', 'Walk 30 minutes a day', 'Do not stop BP medicines without advice'],
  },
  {
    id: 'heart_attack', name: 'Heart attack (possible)', course: 'acute',
    description: 'Blocked blood flow to the heart. Every minute matters.',
    symptoms: { chest_pain: 3, arm_jaw_pain: 3, breathlessness: 2, sweating: 2, nausea: 1, dizziness: 1 },
    specialist: 'Emergency care (Cardiologist)', departmentId: 'dep_card', urgency: 'emergency',
    precautions: ['Call 108 now', 'Sit down and stay calm; do not walk or drive', 'Chew an aspirin only if the 108 operator or a doctor advises it', 'Unlock the door and keep your phone near you'],
  },
  {
    id: 'diabetes', name: 'Type 2 diabetes', course: 'chronic',
    description: 'High blood sugar because the body does not use insulin well.',
    symptoms: { excessive_thirst: 3, frequent_urination: 3, excessive_hunger: 2, fatigue: 2, slow_healing: 2, blurred_vision: 1, weight_loss: 1, tingling: 1 },
    specialist: 'Endocrinologist', departmentId: 'dep_endo', urgency: 'see_doctor',
    precautions: ['Test fasting blood sugar and HbA1c', 'Cut down on sugar, sweets and white rice', 'Walk after meals', 'Check your feet daily for cuts'],
  },
  {
    id: 'hypothyroidism', name: 'Hypothyroidism', course: 'chronic',
    description: 'An under-active thyroid gland that slows the body down.',
    symptoms: { weight_gain: 3, cold_intolerance: 3, fatigue: 2, dry_skin: 2, hair_loss: 2, constipation: 1, low_mood: 1 },
    specialist: 'Endocrinologist', departmentId: 'dep_endo', urgency: 'see_doctor',
    precautions: ['Get a thyroid profile (TSH) test', 'Take thyroid tablets on an empty stomach if prescribed', 'Keep regular follow-ups', 'Eat a balanced diet with iodised salt'],
  },
  {
    id: 'anaemia', name: 'Anaemia', course: 'chronic',
    description: 'Low haemoglobin, often due to iron deficiency.',
    symptoms: { pale_skin: 3, fatigue: 3, weakness: 2, dizziness: 2, breathlessness: 1, palpitations: 1, hair_loss: 1 },
    specialist: 'General Physician', departmentId: 'dep_gen', urgency: 'see_doctor',
    precautions: ['Get a complete blood count (CBC)', 'Eat iron-rich food: leafy greens, jaggery, dates, pulses', 'Take vitamin C with meals to absorb iron', 'Do not start iron tablets without a test'],
  },
  {
    id: 'asthma', name: 'Asthma', course: 'chronic',
    description: 'Narrowed airways that cause wheezing and breathlessness.',
    symptoms: { wheezing: 3, breathlessness: 3, chest_tightness: 3, dry_cough: 2, cough: 1 },
    specialist: 'Pulmonologist', departmentId: 'dep_pulmo', urgency: 'see_doctor',
    precautions: ['Avoid dust, smoke and strong smells', 'Keep your reliever inhaler with you if prescribed', 'Seek emergency care if speaking is difficult', 'Get a lung function test'],
  },
  {
    id: 'bronchitis', name: 'Acute bronchitis', course: 'acute',
    description: 'Inflamed airways in the lungs, usually after a cold.',
    symptoms: { wet_cough: 3, cough: 2, chest_tightness: 1, fever: 1, fatigue: 1, sore_throat: 1, wheezing: 1 },
    specialist: 'Pulmonologist', departmentId: 'dep_pulmo', urgency: 'see_doctor',
    precautions: ['Drink warm fluids and rest', 'Steam inhalation helps loosen phlegm', 'Avoid smoking and smoke exposure', 'See a doctor if cough lasts more than 3 weeks'],
  },
  {
    id: 'pneumonia', name: 'Pneumonia', course: 'acute',
    description: 'A lung infection that causes fever, phlegm and difficulty breathing.',
    symptoms: { fever: 3, wet_cough: 3, breathlessness: 3, chest_pain: 2, chills: 2, fatigue: 1 },
    specialist: 'Pulmonologist', departmentId: 'dep_pulmo', urgency: 'urgent',
    precautions: ['See a doctor today; a chest X-ray may be needed', 'Check oxygen saturation if possible', 'Drink fluids and rest', 'Go to emergency if lips turn bluish or breathing is fast'],
  },
  {
    id: 'tuberculosis', name: 'Tuberculosis (TB)', course: 'chronic',
    description: 'A bacterial lung infection; cough lasting more than 2 weeks is a warning sign.',
    symptoms: { night_sweats: 3, weight_loss: 3, coughing_blood: 3, wet_cough: 2, fever: 2, fatigue: 1, loss_of_appetite: 1 },
    specialist: 'Pulmonologist', departmentId: 'dep_pulmo', urgency: 'urgent',
    precautions: ['Get a sputum test and chest X-ray', 'Cover your mouth when you cough', 'TB treatment is free at government DOTS centres', 'Complete the full treatment course'],
  },
  {
    id: 'sinusitis', name: 'Sinusitis', course: 'acute',
    description: 'Swollen sinuses that cause facial pain and a blocked nose.',
    symptoms: { facial_pain: 3, blocked_nose: 3, headache: 2, runny_nose: 1, loss_of_smell: 1, fever: 1 },
    specialist: 'ENT Specialist', departmentId: 'dep_ent', urgency: 'see_doctor',
    precautions: ['Steam inhalation 2 to 3 times a day', 'Saline nasal spray can help', 'Drink warm fluids', 'See an ENT doctor if it lasts more than 10 days'],
  },
  {
    id: 'tonsillitis', name: 'Tonsillitis', course: 'acute',
    description: 'Infection of the tonsils causing a painful throat and fever.',
    symptoms: { sore_throat: 3, fever: 2, swollen_glands: 2, hoarse_voice: 1, ear_pain: 1, headache: 1 },
    specialist: 'ENT Specialist', departmentId: 'dep_ent', urgency: 'see_doctor',
    precautions: ['Gargle with warm salt water', 'Eat soft food and drink warm fluids', 'Rest your voice', 'See a doctor if you cannot swallow or open your mouth'],
  },
  {
    id: 'ear_infection', name: 'Ear infection', course: 'acute',
    description: 'Infection of the middle or outer ear.',
    symptoms: { ear_pain: 3, hearing_loss: 2, fever: 1, dizziness: 1 },
    specialist: 'ENT Specialist', departmentId: 'dep_ent', urgency: 'see_doctor',
    precautions: ['Keep the ear dry', 'Do not put oil or buds inside the ear', 'Paracetamol can reduce pain', 'See an ENT doctor if there is discharge'],
  },
  {
    id: 'allergic_rhinitis', name: 'Allergic rhinitis', course: 'chronic',
    description: 'An allergy to dust or pollen that causes sneezing and a runny nose.',
    symptoms: { sneezing: 3, runny_nose: 3, itchy_eyes: 3, blocked_nose: 2 },
    specialist: 'ENT Specialist', departmentId: 'dep_ent', urgency: 'self_care',
    precautions: ['Avoid dust and pollen; keep windows closed on windy days', 'Wash bedsheets weekly in hot water', 'Wear a mask while cleaning', 'Antihistamines can help; ask a doctor'],
  },
  {
    id: 'migraine', name: 'Migraine', course: 'chronic',
    description: 'Recurring headaches, often one-sided, with nausea and light sensitivity.',
    symptoms: { headache: 3, light_sensitivity: 3, nausea: 2, vomiting: 1, blurred_vision: 1, dizziness: 1 },
    specialist: 'Neurologist', departmentId: 'dep_neuro', urgency: 'see_doctor',
    precautions: ['Rest in a dark, quiet room during an attack', 'Keep a headache diary to find triggers', 'Sleep and eat at regular times', 'Limit screen time and caffeine'],
  },
  {
    id: 'tension_headache', name: 'Tension headache', course: 'acute',
    description: 'A band-like headache linked to stress, posture and poor sleep.',
    symptoms: { headache: 3, neck_pain: 2, excessive_worry: 1, insomnia: 1 },
    specialist: 'General Physician', departmentId: 'dep_gen', urgency: 'self_care',
    precautions: ['Take regular breaks from screens', 'Gentle neck stretches and good posture', 'Drink enough water', 'Sleep 7 to 8 hours'],
  },
  {
    id: 'stroke', name: 'Stroke (possible)', course: 'acute',
    description: 'Interrupted blood supply to the brain. Use the FAST test: Face, Arms, Speech, Time.',
    symptoms: { one_sided_weakness: 3, slurred_speech: 3, numbness: 2, confusion: 2, blurred_vision: 1, dizziness: 1, headache: 1 },
    specialist: 'Emergency care (Neurologist)', departmentId: 'dep_neuro', urgency: 'emergency',
    precautions: ['Call 108 immediately', 'Note the time symptoms started', 'Do not give food, water or medicines', 'Keep the person lying on their side if drowsy'],
  },
  {
    id: 'vertigo', name: 'Vertigo (BPPV)', course: 'acute',
    description: 'Brief spinning sensations when you move your head, from the inner ear.',
    symptoms: { dizziness: 3, nausea: 2, vomiting: 1 },
    specialist: 'Neurologist', departmentId: 'dep_neuro', urgency: 'see_doctor',
    precautions: ['Get up slowly from bed', 'Avoid sudden head movements', 'Do not drive during spinning spells', 'Ask a doctor about the Epley manoeuvre'],
  },
  {
    id: 'conjunctivitis', name: 'Conjunctivitis (eye flu)', course: 'acute',
    description: 'An infection of the eye surface that spreads easily.',
    symptoms: { red_eyes: 3, eye_discharge: 3, itchy_eyes: 2 },
    specialist: 'Ophthalmologist', departmentId: 'dep_eye', urgency: 'see_doctor',
    precautions: ['Wash hands often and do not touch your eyes', 'Do not share towels or pillows', 'Avoid contact lenses until healed', 'Use eye drops only as prescribed'],
  },
  {
    id: 'fungal_skin', name: 'Fungal skin infection (ringworm)', course: 'acute',
    description: 'A common skin infection with itchy, red, ring-shaped patches.',
    symptoms: { red_patches: 3, itching: 3, rash: 2 },
    specialist: 'Dermatologist', departmentId: 'dep_derm', urgency: 'see_doctor',
    precautions: ['Keep skin folds dry; dry well after bathing', 'Wear loose cotton clothes', 'Do not share towels', 'Avoid steroid creams from the chemist'],
  },
  {
    id: 'eczema', name: 'Eczema (dermatitis)', course: 'chronic',
    description: 'Dry, itchy, inflamed skin that comes and goes.',
    symptoms: { dry_skin: 3, itching: 3, rash: 2, red_patches: 1 },
    specialist: 'Dermatologist', departmentId: 'dep_derm', urgency: 'self_care',
    precautions: ['Moisturise twice a day', 'Use mild soap and lukewarm water', 'Avoid scratching; keep nails short', 'See a dermatologist if it spreads or oozes'],
  },
  {
    id: 'urticaria', name: 'Hives (urticaria)', course: 'acute',
    description: 'Raised itchy welts, often from an allergy.',
    symptoms: { hives: 3, itching: 3, rash: 2 },
    specialist: 'Dermatologist', departmentId: 'dep_derm', urgency: 'self_care',
    precautions: ['Note any new food or medicine you took', 'A cool compress eases itching', 'Antihistamines can help; ask a doctor', 'Go to emergency if lips or throat swell'],
  },
  {
    id: 'chickenpox', name: 'Chickenpox', course: 'acute',
    description: 'A viral infection with itchy fluid-filled blisters all over the body.',
    symptoms: { blisters: 3, rash: 2, fever: 2, itching: 2, fatigue: 1 },
    specialist: 'General Physician', departmentId: 'dep_gen', urgency: 'see_doctor',
    precautions: ['Stay home until all blisters crust over', 'Calamine lotion soothes itching', 'Avoid contact with pregnant women and newborns', 'Do not take aspirin'],
  },
  {
    id: 'acne', name: 'Acne', course: 'chronic',
    description: 'Blocked skin pores that cause pimples on the face, chest or back.',
    symptoms: { acne: 3 },
    specialist: 'Dermatologist', departmentId: 'dep_derm', urgency: 'self_care',
    precautions: ['Wash your face twice a day with a gentle cleanser', 'Do not squeeze pimples', 'Use oil-free products', 'See a dermatologist for painful or scarring acne'],
  },
  {
    id: 'osteoarthritis', name: 'Osteoarthritis', course: 'chronic',
    description: 'Wear and tear of the joints, common in knees after age 45.',
    symptoms: { joint_pain: 3, stiffness: 3, joint_swelling: 2 },
    specialist: 'Orthopedic Surgeon', departmentId: 'dep_ortho', urgency: 'see_doctor',
    precautions: ['Do gentle strengthening exercises daily', 'Keep a healthy weight', 'Hot fomentation eases stiffness', 'Avoid sitting cross-legged and squatting'],
  },
  {
    id: 'back_strain', name: 'Back strain', course: 'acute',
    description: 'A pulled muscle or ligament in the back.',
    symptoms: { back_pain: 3, stiffness: 2 },
    specialist: 'Orthopedic Surgeon', departmentId: 'dep_ortho', urgency: 'self_care',
    precautions: ['Stay gently active; avoid bed rest for long', 'Use hot fomentation', 'Lift with your knees, not your back', 'See a doctor if leg numbness or weakness appears'],
  },
  {
    id: 'cervical_spondylosis', name: 'Neck strain (cervical spondylosis)', course: 'chronic',
    description: 'Neck pain from posture or wear of the neck bones.',
    symptoms: { neck_pain: 3, stiffness: 2, headache: 1, numbness: 1, tingling: 1 },
    specialist: 'Orthopedic Surgeon', departmentId: 'dep_ortho', urgency: 'see_doctor',
    precautions: ['Keep screens at eye level', 'Use one firm pillow', 'Do neck stretches every hour at work', 'See a doctor if arms feel numb or weak'],
  },
  {
    id: 'anxiety', name: 'Anxiety disorder', course: 'chronic',
    description: 'Ongoing worry and nervousness that affects daily life.',
    symptoms: { anxiety: 3, excessive_worry: 3, palpitations: 2, insomnia: 2, irritability: 1, sweating: 1, breathlessness: 1 },
    specialist: 'Psychiatrist', departmentId: 'dep_psych', urgency: 'see_doctor',
    precautions: ['Try slow breathing: in for 4 seconds, out for 6', 'Limit caffeine and late-night screens', 'Talk to someone you trust', 'Tele-MANAS helpline: 14416 (free, 24x7)'],
  },
  {
    id: 'depression', name: 'Depression', course: 'chronic',
    description: 'Persistent low mood and loss of interest lasting two weeks or more.',
    symptoms: { low_mood: 3, loss_of_interest: 3, insomnia: 2, fatigue: 2, loss_of_appetite: 1, weight_loss: 1 },
    specialist: 'Psychiatrist', departmentId: 'dep_psych', urgency: 'see_doctor',
    precautions: ['Reach out to a doctor or counsellor; it is treatable', 'Keep a simple daily routine', 'Tele-MANAS helpline: 14416 (free, 24x7)', 'Call 112 if you have thoughts of harming yourself'],
  },
  {
    id: 'pcos', name: 'PCOS', course: 'chronic', gender: 'female',
    description: 'A hormonal condition causing irregular periods, acne and weight gain.',
    symptoms: { irregular_periods: 3, acne: 2, weight_gain: 2, excess_hair: 2, hair_loss: 1 },
    specialist: 'Gynecologist', departmentId: 'dep_gyn', urgency: 'see_doctor',
    precautions: ['Regular exercise and a balanced diet help a lot', 'Track your periods in a calendar', 'An ultrasound and hormone tests confirm it', 'Follow up every 3 to 6 months'],
  },
  {
    id: 'dysmenorrhea', name: 'Painful periods', course: 'acute', gender: 'female',
    description: 'Cramping pain in the lower belly during periods.',
    symptoms: { painful_periods: 3, pelvic_pain: 2, nausea: 1 },
    specialist: 'Gynecologist', departmentId: 'dep_gyn', urgency: 'self_care',
    precautions: ['A hot water bag on the lower belly helps', 'Light exercise and stretching', 'Drink warm fluids', 'See a gynecologist if pain stops daily activities'],
  },
]

/** Symptoms that push the risk up because they can mean something serious */
export const RED_FLAGS: Record<string, string> = {
  chest_pain: 'Chest pain',
  arm_jaw_pain: 'Pain spreading to the arm or jaw',
  breathlessness: 'Shortness of breath',
  one_sided_weakness: 'Weakness on one side of the body',
  slurred_speech: 'Slurred speech',
  seizures: 'Seizures',
  fainting: 'Fainting',
  confusion: 'Confusion',
  coughing_blood: 'Coughing up blood',
  blood_in_stool: 'Blood in stool',
  right_lower_pain: 'Pain in the lower right belly',
  jaundice: 'Yellow eyes or skin',
}

export const SYMPTOM_BY_ID: Record<string, SymptomDef> = Object.fromEntries(SYMPTOMS.map((s) => [s.id, s]))
