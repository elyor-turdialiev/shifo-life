/* Shifo Academy data: lessons, homework (with photo and audio hand-ins) and payments.
   Storage: Netlify Blobs (store "academy"), strong consistency so every read sees the latest save.
   Access: the caller's Netlify Identity token is checked on every request.
     student          -> own lessons, homework (hand in), package balance and payments (read only)
     teacher          -> students assigned to them (or not yet assigned): lessons, homework, marking; no money
     manager          -> every student; payments; choose each student's teacher
     admin, ceo       -> everything, plus teachers' hours and the package list
   Lesson checks: every lesson of the ShifoLife books has a short auto-marked check. The answers
   (KEYS) stay on the server; a student's results are saved, a teacher's tries are not.        */
import { getStore } from '@netlify/blobs';
const LESSONS = {"b1": [{"n": 1, "week": 1, "type": "A", "title": "Introductions and nursing goals", "cando": "give a 60-second introduction about my nursing goals", "hw": "Learn the 8 words (say each in a sentence); listen to the teacher's model voice note twice and write 3 facts.", "review": false, "units": [{"n": 3, "title": "Articles: a, an, the"}, {"n": 4, "title": "Pronouns and possessives"}, {"n": 6, "title": "To be (am, is, are · was, were · will be)"}, {"n": 10, "title": "Present Continuous (Present Progressive)"}], "q": [{"k": "gap", "p": "The _____ is waiting in room 4.", "o": ["healthcare", "experience", "nursing assistant", "patient"], "hint": ""}, {"k": "def", "p": "something you want to achieve", "o": ["nursing school", "appointment", "goal", "degree"]}, {"k": "gap", "p": "I don't have hospital _____ yet.", "o": ["pharmacist", "insurance card", "experience", "date of birth"], "hint": ""}, {"k": "def", "p": "a nurse who has finished a nursing degree and passed the licensing exam", "o": ["registered nurse (RN)", "shift", "unit", "emergency department (ED)"]}, {"k": "gap", "p": "I want to work in _____.", "o": ["registered nurse", "healthcare", "nursing assistant", "date of birth"], "hint": ""}, {"k": "def", "p": "a college or program where people study to become nurses", "o": ["degree", "shift", "nursing school", "experience"]}, {"k": "gram", "p": "I have _____ appointment.", "unit": 3}, {"k": "gram", "p": "She needs _____ MRI.", "unit": 3}]}, {"n": 2, "week": 1, "type": "B", "title": "Healthcare roles and workplaces", "cando": "explain who works where in a hospital", "hw": "Record 3 role descriptions using who and where (60 seconds in total).", "review": false, "units": [{"n": 3, "title": "Articles: a, an, the"}, {"n": 9, "title": "Present Simple (Present Indefinite)"}, {"n": 18, "title": "Relative clauses: who, which, where"}], "q": [{"k": "gap", "p": "The _____ is on the first floor.", "o": ["pharmacy", "physician", "date of birth", "degree"], "hint": ""}, {"k": "def", "p": "a person trained to prepare and give out medicines", "o": ["career", "pharmacy", "pharmacist", "registered nurse (RN)"]}, {"k": "def", "p": "the hospital area for urgent and serious problems", "o": ["date of birth", "goal", "emergency department (ED)", "experience"]}, {"k": "def", "p": "one department or area of a hospital", "o": ["goal", "unit", "date of birth", "healthcare"]}, {"k": "gap", "p": "A _____ helped him walk.", "o": ["appointment", "patient", "pharmacist", "nursing assistant"], "hint": ""}, {"k": "def", "p": "a medical doctor", "o": ["emergency department (ED)", "physician", "nursing assistant", "appointment"]}, {"k": "gram", "p": "She needs _____ MRI.", "unit": 3}, {"k": "gram", "p": "_____ pharmacy is on the first floor.", "unit": 3}]}, {"n": 3, "week": 1, "type": "C", "title": "Appointments and asking for help", "cando": "check in for an appointment and ask someone to repeat", "hw": "Weekly voice note (60–90 seconds): introduce yourself, then explain how to check in at a clinic (60–90 seconds).", "review": false, "units": [{"n": 1, "title": "Grammar words and the alphabet"}, {"n": 5, "title": "Numbers, dates and times"}, {"n": 15, "title": "Modal verbs"}], "q": [{"k": "gap", "p": "Do you have your _____?", "o": ["goal", "insurance card", "healthcare", "patient"], "hint": ""}, {"k": "def", "p": "to tell the front desk that you have arrived", "o": ["emergency department (ED)", "career", "check in", "goal"]}, {"k": "gap", "p": "I have an _____ at ten thirty.", "o": ["healthcare", "registered nurse", "nursing assistant", "appointment"], "hint": ""}, {"k": "def", "p": "the day, month and year you were born", "o": ["healthcare", "registered nurse (RN)", "pharmacist", "date of birth"]}, {"k": "gram", "p": "Say aloud: 15", "unit": 5}, {"k": "gram", "p": "Say aloud: 38.2 °C", "unit": 5}]}, {"n": 4, "week": 2, "type": "A", "title": "Body parts", "cando": "name and locate 16 body parts", "hw": "Label the front and back diagrams and say each word aloud; listen to the teacher's 16-word voice note.", "review": false, "units": [{"n": 2, "title": "Nouns: singular and plural"}, {"n": 4, "title": "Pronouns and possessives"}, {"n": 8, "title": "There is / there are and prepositions of place"}], "q": [{"k": "gap", "p": "The _____ is between the shoulder and the wrist.", "o": ["heart", "shoulder", "wrist", "elbow"], "hint": ""}, {"k": "def", "p": "the front part of the body between the chest and the hips", "o": ["abdomen", "pancreas", "knee", "wrist"]}, {"k": "gap", "p": "Put your hand on your _____.", "o": ["elbow", "pancreas", "chest", "liver"], "hint": ""}, {"k": "def", "p": "the joint where the leg joins the body", "o": ["hip", "intestines", "pancreas", "knee"]}, {"k": "gap", "p": "Can you bend your _____?", "o": ["bladder", "knee", "hip", "elbow"], "hint": ""}, {"k": "def", "p": "the joint between the foot and the leg", "o": ["ankle", "shoulder", "pancreas", "wrist"]}, {"k": "gram", "p": "Make plural: injury.", "unit": 2}, {"k": "gram", "p": "Make plural: knee", "unit": 2}]}, {"n": 5, "week": 2, "type": "B", "title": "Organs and what they do", "cando": "explain what 8 organs do", "hw": "Record 4 organ-and-function sentences (60 seconds).", "review": false, "units": [{"n": 2, "title": "Nouns: singular and plural"}, {"n": 9, "title": "Present Simple (Present Indefinite)"}], "q": [{"k": "gap", "p": "The _____ make urine.", "o": ["chest", "intestines", "heart", "kidneys"], "hint": ""}, {"k": "def", "p": "the two organs in the chest that take in oxygen", "o": ["wrist", "abdomen", "liver", "lungs"]}, {"k": "gap", "p": "The _____ produces insulin.", "o": ["bladder", "pancreas", "liver", "intestines"], "hint": ""}, {"k": "def", "p": "the organ that pumps blood around the body", "o": ["hip", "liver", "heart", "bladder"]}, {"k": "gap", "p": "The _____ cleans the blood.", "o": ["brain", "knee", "liver", "bladder"], "hint": ""}, {"k": "def", "p": "the organ that stores urine", "o": ["bladder", "abdomen", "pancreas", "elbow"]}, {"k": "gram", "p": "Make plural: knee", "unit": 2}, {"k": "gram", "p": "Make plural: diagnosis", "unit": 2}]}, {"n": 6, "week": 2, "type": "C", "title": "Where exactly? Location words", "cando": "describe exactly where pain is", "hw": "Weekly voice note (60–90 seconds): name 8 body parts and 4 organs with their jobs, then describe one pain location.", "review": false, "units": [], "q": [{"k": "gap", "p": "Place the stethoscope on the _____ chest.", "o": ["upper", "lower", "anterior", "posterior"], "hint": ""}, {"k": "def", "p": "nearer the head", "o": ["anterior", "posterior", "upper", "lower"]}, {"k": "gap", "p": "I have _____ back pain.", "o": ["posterior", "anterior", "lower", "upper"], "hint": ""}, {"k": "def", "p": "at the back of the body", "o": ["anterior", "posterior", "lower", "upper"]}]}, {"n": 7, "week": 3, "type": "A", "title": "Common symptoms", "cando": "describe 8 common symptoms", "hw": "Learn the 8 words; record 4 symptom sentences.", "review": false, "units": [{"n": 6, "title": "To be (am, is, are · was, were · will be)"}, {"n": 7, "title": "Have / have got"}], "q": [{"k": "gap", "p": "He has _____ in both legs.", "o": ["chills", "weakness", "dizziness", "fever"], "hint": ""}, {"k": "def", "p": "something a patient feels that may show illness", "o": ["symptom", "weakness", "onset", "nausea"]}, {"k": "gap", "p": "She has been _____ since morning.", "o": ["vomiting", "dizziness", "duration", "fatigue"], "hint": ""}, {"k": "def", "p": "feeling cold and shaking, often with a fever", "o": ["nausea", "duration", "fatigue", "chills"]}, {"k": "gap", "p": "She has had a _____ since last night.", "o": ["pain scale", "fever", "duration", "nausea"], "hint": ""}, {"k": "def", "p": "the feeling that you are going to vomit", "o": ["vomiting", "pain scale", "symptom", "nausea"]}, {"k": "gram", "p": "_____ you allergic to anything?", "unit": 6}, {"k": "gram", "p": "He _____ (not) in pain.", "unit": 6}]}, {"n": 8, "week": 3, "type": "B", "title": "Describing pain", "cando": "ask about pain location, type and score", "hw": "Write 5 pain questions and record yourself asking them.", "review": false, "units": [{"n": 13, "title": "Questions"}], "q": [{"k": "gap", "p": "On the _____, it's a 6.", "o": ["symptom", "pain scale", "chills", "dizziness"], "hint": ""}, {"k": "def", "p": "(pain) strong and sudden, like a cut", "o": ["aching", "throbbing", "dull", "sharp"]}, {"k": "gap", "p": "The pain _____.", "o": ["comes and goes", "onset", "constant", "symptom"], "hint": ""}, {"k": "def", "p": "(pain) hot, like a burn", "o": ["constant", "burning", "throbbing", "sharp"]}, {"k": "gap", "p": "I have a _____ headache.", "o": ["constant", "sharp", "throbbing", "burning"], "hint": ""}, {"k": "def", "p": "there all the time", "o": ["aching", "constant", "sharp", "burning"]}, {"k": "gram", "p": "Make questions: (where / the pain / be)", "unit": 13}]}, {"n": 9, "week": 3, "type": "C", "title": "When did it start?", "cando": "say when a symptom started and how long it has lasted", "hw": "Weekly voice note (60–90 seconds): tell the story of a fictional symptom: what, where, type, score, when it started and how long you've had it.", "review": false, "units": [{"n": 11, "title": "Past Simple (Past Indefinite)"}, {"n": 12, "title": "Present Perfect"}], "q": [{"k": "gap", "p": "The _____ was sudden.", "o": ["vomiting", "onset", "fatigue", "nausea"], "hint": ""}, {"k": "def", "p": "very quickly and without warning", "o": ["dizziness", "weakness", "suddenly", "gradually"]}, {"k": "gap", "p": "The swelling went down _____.", "o": ["onset", "suddenly", "constant", "gradually"], "hint": ""}, {"k": "def", "p": "how long something lasts", "o": ["duration", "symptom", "weakness", "dizziness"]}, {"k": "gram", "p": "He _____ (break) his wrist in 2019.", "unit": 11}, {"k": "gram", "p": "The pain _____ (begin) two days ago.", "unit": 11}]}, {"n": 10, "week": 4, "type": "A", "title": "Common medical conditions", "cando": "ask about long-term conditions", "hw": "Make 8 everyday-to-medical word pairs and say them aloud.", "review": false, "units": [{"n": 7, "title": "Have / have got"}, {"n": 12, "title": "Present Perfect"}], "q": [{"k": "gap", "p": "He takes a tablet for _____.", "o": ["reaction", "hypertension", "surgery", "asthma"], "hint": ""}, {"k": "def", "p": "a condition that makes the airways narrow and breathing difficult", "o": ["rash", "asthma", "recovery", "family history"]}, {"k": "gap", "p": "She had a kidney _____ last spring.", "o": ["rash", "infection", "recovery", "hypertension"], "hint": ""}, {"k": "def", "p": "a condition in which blood sugar is too high", "o": ["scar", "hypertension", "surgery", "diabetes"]}, {"k": "gap", "p": "Let's go over your _____.", "o": ["surgery", "hypertension", "medical history", "reaction"], "hint": ""}, {"k": "def", "p": "an illness or health problem", "o": ["operation", "condition", "diabetes", "injury"]}, {"k": "gram", "p": "They _____ an appointment last week.", "unit": 7}, {"k": "gram", "p": "She _____ got a cough.", "unit": 7}]}, {"n": 11, "week": 4, "type": "B", "title": "Surgeries and past health events", "cando": "describe past surgeries and injuries with dates", "hw": "Record a 60-second past-health history for card S2.", "review": false, "units": [{"n": 11, "title": "Past Simple (Past Indefinite)"}, {"n": 12, "title": "Present Perfect"}], "q": [{"k": "gap", "p": "The X-ray shows a _____.", "o": ["recovery", "injury", "fracture", "diabetes"], "hint": ""}, {"k": "def", "p": "the process of getting well again", "o": ["injury", "recovery", "diabetes", "hospital stay"]}, {"k": "gap", "p": "The _____ took two hours.", "o": ["surgery", "hospital stay", "family history", "operation"], "hint": ""}, {"k": "def", "p": "damage to the body, e.g. from a fall", "o": ["injury", "fracture", "diabetes", "rash"]}, {"k": "gap", "p": "There is a small _____ on my abdomen.", "o": ["fracture", "asthma", "scar", "recovery"], "hint": ""}, {"k": "def", "p": "the time a patient spends in hospital", "o": ["operation", "diabetes", "medical history", "hospital stay"]}, {"k": "gram", "p": "She _____ (not / sleep) well last night.", "unit": 11}, {"k": "gram", "p": "He _____ (break) his wrist in 2019.", "unit": 11}]}, {"n": 12, "week": 4, "type": "C", "title": "Allergies, medicines, family history", "cando": "take a basic health history", "hw": "Weekly voice note (60–90 seconds): give the full health-history summary of the patient you interviewed in Lesson 12 (card M2), from your notes.", "review": false, "units": [], "q": [{"k": "gap", "p": "I'm _____ penicillin.", "o": ["allergic to", "diabetes", "chronic", "family history"], "hint": ""}, {"k": "def", "p": "the way the body responds to something", "o": ["condition", "reaction", "family history", "scar"]}, {"k": "gap", "p": "Is there a _____ of diabetes?", "o": ["surgery", "family history", "diabetes", "hypertension"], "hint": ""}, {"k": "def", "p": "an area of red spots on the skin", "o": ["condition", "procedure", "infection", "rash"]}]}, {"n": 13, "week": 5, "type": "A", "title": "Numbers, units and spelling", "cando": "hear, say and check numbers and units", "hw": "Record the 10 numbers in the Student Edition Week 5 practice list, with units; listen to the teacher's teen/ty voice note.", "review": false, "units": [{"n": 1, "title": "Grammar words and the alphabet"}, {"n": 5, "title": "Numbers, dates and times"}], "q": [{"k": "gap", "p": "Her temperature is 38 _____s.", "o": ["inch", "degree", "unit", "reading"], "hint": "s"}, {"k": "def", "p": "a metric unit of weight (1,000 grams)", "o": ["vital signs", "kilogram (kg)", "oxygen saturation (SpO2)", "pulse / heart rate (HR)"]}, {"k": "gap", "p": "Oxygen saturation is 98 _____.", "o": ["percent", "baseline", "decimal point", "centimeter"], "hint": ""}, {"k": "def", "p": "a US unit of length (about 2.5 cm)", "o": ["centimeter (cm)", "percent (%)", "degree", "inch (in)"]}, {"k": "gap", "p": "The cut is 2 _____s long.", "o": ["centimeter", "kilogram", "inch", "oxygen saturation"], "hint": "s"}, {"k": "def", "p": "a US unit of weight (about 0.45 kg)", "o": ["pound (lb)", "respiratory rate (RR)", "temperature (T)", "percent (%)"]}, {"k": "gram", "p": "Say aloud: 15", "unit": 5}, {"k": "gram", "p": "Say aloud: 38.2 °C", "unit": 5}]}, {"n": 14, "week": 5, "type": "B", "title": "Vital signs", "cando": "read a vital-signs chart aloud", "hw": "Record yourself reading charts V1 and V2 with units.", "review": false, "units": [{"n": 5, "title": "Numbers, dates and times"}], "q": [{"k": "def", "p": "the percentage of hemoglobin in the blood that is carrying oxygen", "o": ["oxygen saturation (SpO2)", "degree", "pulse / heart rate (HR)", "kilogram (kg)"]}, {"k": "def", "p": "the force of blood against the walls of the arteries", "o": ["vital signs", "centimeter (cm)", "unit", "blood pressure (BP)"]}, {"k": "gap", "p": "Her _____ is 16.", "o": ["decimal point", "reading", "pulse / heart rate", "respiratory rate"], "hint": ""}, {"k": "def", "p": "breaths counted in one minute", "o": ["pound (lb)", "breaths per minute", "beats per minute (bpm)", "increase"]}, {"k": "gap", "p": "I need to check your _____.", "o": ["pulse / heart rate", "unit", "percent", "vital signs"], "hint": ""}, {"k": "def", "p": "how hot the body is", "o": ["temperature (T)", "oxygen saturation (SpO2)", "percent (%)", "pulse / heart rate (HR)"]}, {"k": "gram", "p": "Say aloud: 38.2 °C", "unit": 5}, {"k": "gram", "p": "Say aloud: 15", "unit": 5}]}, {"n": 15, "week": 5, "type": "C", "title": "Reporting measurements", "cando": "report a change in measurements", "hw": "Weekly voice note (60–90 seconds): report how the vital signs changed from chart V1 to chart V2. Include every unit.", "review": false, "units": [{"n": 16, "title": "Comparatives and describing change"}], "q": [{"k": "gap", "p": "The first _____ was 118 over 76.", "o": ["inch", "oxygen saturation", "reading", "decimal point"], "hint": ""}, {"k": "def", "p": "a first or usual measurement used for comparison", "o": ["baseline", "blood pressure (BP)", "kilogram (kg)", "degree"]}, {"k": "gap", "p": "Her oxygen saturation has _____d.", "o": ["decrease", "increase", "percent", "respiratory rate"], "hint": "d"}, {"k": "def", "p": "to go up; a rise", "o": ["pound (lb)", "increase", "baseline", "decrease"]}, {"k": "gram", "p": "His weight dropped _____ 3 kg.", "unit": 16}, {"k": "gram", "p": "Her pain is _____ (bad) than yesterday.", "unit": 16}]}, {"n": 16, "week": 6, "type": "A", "title": "Heart and circulation", "cando": "ask about chest symptoms", "hw": "Label a heart diagram; record two chest-symptom descriptions.", "review": false, "units": [{"n": 10, "title": "Present Continuous (Present Progressive)"}], "q": [{"k": "def", "p": "a blood vessel that carries blood away from the heart", "o": ["heartbeat", "palpitations", "circulation", "artery"]}, {"k": "def", "p": "one beat of the heart", "o": ["wheezing", "vein", "heartbeat", "sputum (phlegm)"]}, {"k": "gap", "p": "The nurse took blood from a _____.", "o": ["circulation", "breath", "shortness of breath", "vein"], "hint": ""}, {"k": "def", "p": "pain anywhere in the chest", "o": ["shortness of breath", "vein", "chest pain", "artery"]}, {"k": "gap", "p": "Her heartbeat is _____.", "o": ["wheezing", "artery", "vein", "irregular"], "hint": ""}, {"k": "def", "p": "the movement of blood around the body", "o": ["vein", "circulation", "artery", "palpitations"]}, {"k": "gram", "p": "Be quiet: the baby _____ (sleep).", "unit": 10}, {"k": "gram", "p": "She _____ (not / breathe) normally.", "unit": 10}]}, {"n": 17, "week": 6, "type": "B", "title": "Breathing", "cando": "ask about breathing and give breathing directions", "hw": "Record 5 breathing sentences and the breathing directions.", "review": false, "units": [{"n": 10, "title": "Present Continuous (Present Progressive)"}], "q": [{"k": "gap", "p": "_____ in slowly.", "o": ["exhale", "breathe", "wheezing", "inhale"], "hint": ""}, {"k": "def", "p": "a sudden noisy push of air from the lungs; to do this", "o": ["exhale", "palpitations", "inhale", "cough"]}, {"k": "gap", "p": "Do you cough up any _____?", "o": ["vein", "circulation", "sputum", "swelling"], "hint": ""}, {"k": "def", "p": "to breathe out", "o": ["palpitations", "exhale", "inhale", "breathe"]}, {"k": "gap", "p": "I can hear _____.", "o": ["wheezing", "chest pain", "shortness of breath", "breath"], "hint": ""}, {"k": "def", "p": "difficulty getting enough air", "o": ["shortness of breath", "artery", "sputum (phlegm)", "circulation"]}, {"k": "gram", "p": "She _____ (not / breathe) normally.", "unit": 10}, {"k": "gram", "p": "I _____ (understand) the instructions.", "unit": 10}]}, {"n": 18, "week": 6, "type": "C", "title": "Midpoint check", "cando": "do an interview, read a chart and give a 1-minute report on my own", "hw": "Weekly voice note (60–90 seconds): record your midpoint report again, with your 2 improvements.", "review": true, "units": [], "q": [{"k": "gap", "p": "The _____ will see you soon.", "o": ["physician", "shortness of breath", "vein", "wheezing"], "hint": ""}, {"k": "def", "p": "a blood vessel that carries blood back to the heart", "o": ["shortness of breath", "chest pain", "vein", "palpitations"]}, {"k": "gap", "p": "Exercise helps _____.", "o": ["circulation", "wheezing", "swelling", "chest pain"], "hint": ""}, {"k": "def", "p": "an organ that makes insulin and helps digestion", "o": ["artery", "vein", "wheezing", "pancreas"]}, {"k": "gap", "p": "She has had a _____ since last night.", "o": ["wheezing", "swelling", "breath", "fever"], "hint": ""}, {"k": "def", "p": "the start of a symptom or illness", "o": ["heartbeat", "wheezing", "palpitations", "onset"]}]}, {"n": 19, "week": 7, "type": "A", "title": "Food, fluids and swallowing", "cando": "ask about eating and drinking", "hw": "Record a 60-second food-and-fluid description of your own day.", "review": false, "units": [{"n": 17, "title": "Countable and uncountable; how much / how many"}], "q": [{"k": "gap", "p": "I have a poor _____ this week.", "o": ["appetite", "fluids", "frequency", "hydration"], "hint": ""}, {"k": "def", "p": "to move food or drink from the mouth to the stomach", "o": ["usual", "swallow", "urinate", "regular"]}, {"k": "gap", "p": "Good _____ helps recovery.", "o": ["urgency", "frequency", "intake", "nutrition"], "hint": ""}, {"k": "def", "p": "not having enough water in the body", "o": ["constipation", "nutrition", "fluids", "dehydration"]}, {"k": "gap", "p": "What is your daily fluid _____?", "o": ["intake", "diet", "stool", "urgency"], "hint": ""}, {"k": "def", "p": "drinks and other liquids", "o": ["nutrition", "intake", "fluids", "diet"]}, {"k": "gram", "p": "I have _____ questions.", "unit": 17}, {"k": "gram", "p": "She ate only _____ food.", "unit": 17}]}, {"n": 20, "week": 7, "type": "B", "title": "Bowel habits", "cando": "ask personal questions respectfully", "hw": "Practice 5 bowel-history questions aloud and record them.", "review": false, "units": [{"n": 11, "title": "Past Simple (Past Indefinite)"}], "q": [{"k": "gap", "p": "He has had _____ since yesterday.", "o": ["burning", "diarrhea", "hydration", "dehydration"], "hint": ""}, {"k": "def", "p": "normal for this person", "o": ["usual", "diet", "diarrhea", "regular"]}, {"k": "gap", "p": "Was the _____ hard or soft?", "o": ["stool", "bloating", "urgency", "bowel movement"], "hint": ""}, {"k": "def", "p": "passing waste from the bowels", "o": ["appetite", "stool", "diet", "bowel movement"]}, {"k": "gap", "p": "I've had _____ for four days.", "o": ["cramps", "bloating", "appetite", "constipation"], "hint": ""}, {"k": "def", "p": "sudden painful tightening of muscles, e.g. in the abdomen", "o": ["cramps", "bloating", "hydration", "diet"]}, {"k": "gram", "p": "She _____ (not / sleep) well last night.", "unit": 11}, {"k": "gram", "p": "He _____ (break) his wrist in 2019.", "unit": 11}]}, {"n": 21, "week": 7, "type": "C", "title": "Urinary symptoms", "cando": "combine a digestion and urinary interview", "hw": "Weekly voice note (60–90 seconds): give your 30-second summary of the patient you interviewed in Lesson 21 (card U2), from your notes, then say 3 respectful questions you would ask any patient.", "review": false, "units": [{"n": 9, "title": "Present Simple (Present Indefinite)"}], "q": [{"k": "gap", "p": "She has _____ and urgency.", "o": ["frequency", "fluids", "bowel movement", "dehydration"], "hint": ""}, {"k": "def", "p": "to pass urine", "o": ["swallow", "dehydration", "regular", "urinate"]}, {"k": "gap", "p": "_____ means you can't wait.", "o": ["fluids", "cramps", "diarrhea", "urgency"], "hint": ""}, {"k": "def", "p": "a hot, painful feeling, e.g. when passing urine", "o": ["appetite", "constipation", "bowel movement", "burning"]}, {"k": "gram", "p": "The kidneys _____ (filter) the blood.", "unit": 9}, {"k": "gram", "p": "My mother _____ (have) diabetes.", "unit": 9}]}, {"n": 22, "week": 8, "type": "A", "title": "Movement and mobility", "cando": "give polite movement directions", "hw": "Describe 3 mobility situations in a voice note.", "review": false, "units": [{"n": 15, "title": "Modal verbs"}], "q": [{"k": "gap", "p": "Would you like a _____?", "o": ["wheelchair", "numbness", "mobility", "joint"], "hint": ""}, {"k": "def", "p": "the ability to move around", "o": ["redness", "mobility", "tingling", "cane"]}, {"k": "gap", "p": "She walks with a _____.", "o": ["cane", "redness", "walker", "muscle"], "hint": ""}, {"k": "def", "p": "hard to bend or move", "o": ["itchy", "stiff", "confused", "alert"]}, {"k": "gap", "p": "The knee is a _____.", "o": ["tingling", "joint", "cane", "drainage"], "hint": ""}, {"k": "def", "p": "a metal frame a person holds while walking", "o": ["dressing", "wheelchair", "mobility", "walker"]}, {"k": "gram", "p": "She _____ (not / can) sleep last night.", "unit": 15}, {"k": "gram", "p": "You _____ smoke in the hospital.", "unit": 15}]}, {"n": 23, "week": 8, "type": "B", "title": "Skin and wounds", "cando": "describe a wound without guessing", "hw": "Write and record 4 card descriptions.", "review": false, "units": [{"n": 8, "title": "There is / there are and prepositions of place"}], "q": [{"k": "gap", "p": "There is a 2 cm _____ on his palm.", "o": ["walker", "cut", "dressing", "joint"], "hint": ""}, {"k": "def", "p": "whole, not broken", "o": ["confused", "intact", "stiff", "itchy"]}, {"k": "gap", "p": "The _____ is on her left arm.", "o": ["numbness", "wound", "dressing", "drainage"], "hint": ""}, {"k": "def", "p": "making you want to scratch", "o": ["intact", "alert", "itchy", "stiff"]}, {"k": "gap", "p": "I can see some _____.", "o": ["redness", "numbness", "mobility", "tingling"], "hint": ""}, {"k": "def", "p": "a dark mark on the skin after a hit", "o": ["mobility", "bruise", "numbness", "cut"]}, {"k": "gram", "p": "The pain is _____ my lower back.", "unit": 8}, {"k": "gram", "p": "There _____ (not) any visitors yesterday.", "unit": 8}]}, {"n": 24, "week": 8, "type": "C", "title": "Sensation and orientation", "cando": "ask about feeling, name, place and time", "hw": "Weekly voice note (60–90 seconds): give the 1-minute factual summary of card N1, then 3 polite movement directions.", "review": false, "units": [{"n": 13, "title": "Questions"}], "q": [{"k": "gap", "p": "He seems _____ about the day.", "o": ["intact", "alert", "stiff", "confused"], "hint": ""}, {"k": "def", "p": "awake and aware of what is happening", "o": ["confused", "itchy", "intact", "alert"]}, {"k": "gap", "p": "I feel _____ in my feet.", "o": ["tingling", "redness", "walker", "numbness"], "hint": ""}, {"k": "def", "p": "loss of feeling in part of the body", "o": ["cane", "cut", "numbness", "wheelchair"]}, {"k": "gram", "p": "Make questions: (where / the pain / be)", "unit": 13}]}, {"n": 25, "week": 9, "type": "A", "title": "Medicine forms and routes", "cando": "name medicine forms and routes", "hw": "Make 8 picture or audio flashcards.", "review": false, "units": [{"n": 22, "title": "The passive"}], "q": [{"k": "gap", "p": "This medicine is a _____.", "o": ["dose", "capsule", "liquid", "cream"], "hint": ""}, {"k": "def", "p": "medicine inside a small soft or hard shell", "o": ["dose", "cream", "side effect", "capsule"]}, {"k": "gap", "p": "Insulin is given by _____.", "o": ["refill", "cream", "teach-back", "injection"], "hint": ""}, {"k": "def", "p": "a device for breathing medicine into the lungs", "o": ["injection", "inhaler", "refill", "milliliter (mL)"]}, {"k": "gap", "p": "Apply the _____ twice daily.", "o": ["milliliter", "missed dose", "injection", "cream"], "hint": ""}, {"k": "def", "p": "swallowed", "o": ["once daily", "by mouth (oral, PO)", "twice daily", "as needed (PRN)"]}]}, {"n": 26, "week": 9, "type": "B", "title": "Dose, timing and labels", "cando": "read a medicine label correctly", "hw": "Record yourself reading labels L1 and L2 with exact units.", "review": false, "units": [], "q": [{"k": "gap", "p": "Apply it _____.", "o": ["twice daily", "once daily", "every 8 hours", "by mouth"], "hint": ""}, {"k": "def", "p": "a small unit of weight (1/1,000 of a gram)", "o": ["inhaler", "milligram (mg)", "cream", "liquid"]}, {"k": "gap", "p": "What is the _____?", "o": ["milliliter", "refill", "milligram", "dose"], "hint": ""}, {"k": "def", "p": "three times in 24 hours, with 8 hours between doses", "o": ["once daily", "by mouth (oral, PO)", "every 8 hours", "twice daily"]}, {"k": "gap", "p": "Use it _____ for pain.", "o": ["with food", "every 8 hours", "as needed", "by mouth"], "hint": ""}, {"k": "def", "p": "a small unit of liquid (1/1,000 of a liter)", "o": ["dose", "capsule", "milliliter (mL)", "teach-back"]}]}, {"n": 27, "week": 9, "type": "C", "title": "Medicine questions and teach-back", "cando": "check that a patient understood", "hw": "Weekly voice note (60–90 seconds): explain label L2 to a patient, then ask for teach-back.", "review": false, "units": [{"n": 14, "title": "The future: will, going to, present continuous"}], "q": [{"k": "gap", "p": "Tell the nurse about any _____.", "o": ["refill", "side effect", "milligram", "missed dose"], "hint": ""}, {"k": "def", "p": "asking the patient to explain instructions in their own words", "o": ["inhaler", "teach-back", "capsule", "tablet"]}, {"k": "gap", "p": "Sleepiness is a _____.", "o": ["injection", "side effect", "refill", "inhaler"], "hint": ""}, {"k": "def", "p": "a new supply of the same prescription", "o": ["refill", "capsule", "liquid", "teach-back"]}, {"k": "gram", "p": "I'll call you when the results _____ (come).", "unit": 14}, {"k": "gram", "p": "Wait, I _____ (help) you.", "unit": 14}]}, {"n": 28, "week": 10, "type": "A", "title": "Lab tests and samples", "cando": "explain a sample instruction card", "hw": "Record one explanation from card T2.", "review": false, "units": [{"n": 15, "title": "Modal verbs"}], "q": [{"k": "def", "p": "a place where samples are tested", "o": ["laboratory (lab)", "MRI", "mask", "container"]}, {"k": "def", "p": "a small amount of urine collected for testing", "o": ["isolation", "contrast (dye)", "result", "urine sample"]}, {"k": "gap", "p": "You have a _____ tomorrow.", "o": ["specimen", "blood test", "CT scan", "imaging"], "hint": ""}, {"k": "def", "p": "to take and keep a sample", "o": ["CT scan", "mask", "blood test", "collect"]}, {"k": "gap", "p": "This is a _____ blood test.", "o": ["result", "fasting", "procedure", "consent form"], "hint": ""}, {"k": "def", "p": "a box or cup that holds something", "o": ["gloves", "CT scan", "container", "imaging"]}, {"k": "gram", "p": "She _____ (not / can) sleep last night.", "unit": 15}, {"k": "gram", "p": "You _____ smoke in the hospital.", "unit": 15}]}, {"n": 29, "week": 10, "type": "B", "title": "Imaging and procedures", "cando": "explain an imaging test from a card", "hw": "Make 4 imaging-term flashcards and record an I2 explanation.", "review": false, "units": [{"n": 14, "title": "The future: will, going to, present continuous"}], "q": [{"k": "gap", "p": "The _____ doesn't hurt.", "o": ["procedure", "imaging", "MRI", "consent form"], "hint": ""}, {"k": "def", "p": "a detailed X-ray picture made by a computer", "o": ["urine sample", "contrast (dye)", "hand hygiene", "CT scan"]}, {"k": "gap", "p": "_____ is on the first floor.", "o": ["isolation", "contrast", "imaging", "MRI"], "hint": ""}, {"k": "def", "p": "a liquid that makes parts of the body clearer on a scan", "o": ["hand hygiene", "contrast (dye)", "isolation", "laboratory (lab)"]}, {"k": "gap", "p": "Please sign the _____.", "o": ["procedure", "imaging", "gloves", "consent form"], "hint": ""}, {"k": "def", "p": "a picture of the inside of the body, especially bones", "o": ["X-ray", "container", "mask", "contrast (dye)"]}, {"k": "gram", "p": "We _____ (meet) the surgeon at 9 tomorrow.", "unit": 14}, {"k": "gram", "p": "I'll call you when the results _____ (come).", "unit": 14}]}, {"n": 30, "week": 10, "type": "C", "title": "Infection prevention", "cando": "explain a handwashing sequence and give a polite reminder", "hw": "Weekly voice note (60–90 seconds): explain card T1 or card I1, then give the isolation reminder.", "review": false, "units": [], "q": [{"k": "gap", "p": "This patient is in _____.", "o": ["isolation", "procedure", "X-ray", "consent form"], "hint": ""}, {"k": "def", "p": "cleaning the hands to stop germs spreading", "o": ["MRI", "hand hygiene", "X-ray", "urine sample"]}, {"k": "gap", "p": "Put on _____ before you start.", "o": ["blood test", "CT scan", "isolation", "gloves"], "hint": ""}, {"k": "def", "p": "a covering over the nose and mouth", "o": ["hand hygiene", "contrast (dye)", "mask", "result"]}]}, {"n": 31, "week": 11, "type": "A", "title": "Empathy, privacy, interpreters", "cando": "respond kindly to a worried patient", "hw": "Record 3 caring responses to E1–E3.", "review": false, "units": [], "q": [{"k": "gap", "p": "Do you have any _____s?", "o": ["recommendation", "assessment", "concern", "handoff"], "hint": "s"}, {"k": "def", "p": "a person who changes speech from one language into another", "o": ["recommendation", "report", "handoff", "interpreter"]}, {"k": "gap", "p": "I tried to _____ her.", "o": ["document", "assessment", "reassure", "confirm"], "hint": ""}, {"k": "def", "p": "to be kept secret and shared only with those who need it", "o": ["confidential", "reported", "worried", "uncomfortable"]}, {"k": "gap", "p": "We treat every patient with _____.", "o": ["respect", "read-back", "report", "update"], "hint": ""}, {"k": "def", "p": "feeling that something bad may happen", "o": ["uncomfortable", "confidential", "worried", "reported"]}]}, {"n": 32, "week": 11, "type": "B", "title": "SBAR reports", "cando": "give a short SBAR report", "hw": "Record one SBAR report from card SB2.", "review": false, "units": [], "q": [{"k": "gap", "p": "Let me give you a quick _____.", "o": ["report", "background", "read-back", "respect"], "hint": ""}, {"k": "def", "p": "(SBAR) what is happening now", "o": ["recommendation", "respect", "situation", "read-back"]}, {"k": "gap", "p": "I'm calling with an _____.", "o": ["assessment", "interpreter", "update", "privacy"], "hint": ""}, {"k": "def", "p": "repeating information to check it is correct", "o": ["handoff", "report", "assessment", "read-back"]}, {"k": "gap", "p": "I'm giving the _____ to the night nurse.", "o": ["handoff", "read-back", "situation", "concern"], "hint": ""}, {"k": "def", "p": "(SBAR) what you are asking for", "o": ["recommendation", "assessment", "handoff", "privacy"]}]}, {"n": 33, "week": 11, "type": "C", "title": "Clarifying and writing a note", "cando": "confirm a handoff and write a short note", "hw": "Weekly voice note (60–90 seconds): give the SBAR report for card SB2, then read your 3-sentence note aloud.", "review": false, "units": [{"n": 23, "title": "Reported speech"}], "q": [{"k": "gap", "p": "Please _____ the time.", "o": ["reassure", "confirm", "interpreter", "document"], "hint": ""}, {"k": "def", "p": "seen or measured by the nurse", "o": ["worried", "observed", "confidential", "reported"]}, {"k": "gap", "p": "Write down _____ symptoms, such as pain.", "o": ["observed", "reported", "uncomfortable", "confidential"], "hint": ""}, {"k": "def", "p": "to check that something is correct", "o": ["reassure", "document", "background", "confirm"]}]}, {"n": 34, "week": 12, "type": "A", "title": "Classroom and assignments", "cando": "ask an instructor about an assignment", "hw": "Record an instructor-help request for card A1.", "review": false, "units": [{"n": 13, "title": "Questions"}], "q": [{"k": "gap", "p": "The dates are in the _____.", "o": ["care plan", "syllabus", "lecture", "assignment"], "hint": ""}, {"k": "def", "p": "the times a teacher is available to meet students", "o": ["rubric", "syllabus", "assignment", "office hours"]}, {"k": "gap", "p": "The _____ starts at 9 a.m.", "o": ["due date", "simulation", "rubric", "lecture"], "hint": ""}, {"k": "def", "p": "one section of a book", "o": ["chapter", "assignment", "care plan", "lecture"]}, {"k": "gap", "p": "The _____ is Friday.", "o": ["simulation", "quiz", "lecture", "due date"], "hint": ""}, {"k": "def", "p": "a guide that shows how work will be scored", "o": ["assignment", "lecture", "rubric", "due date (deadline)"]}, {"k": "gram", "p": "Make questions: (where / the pain / be)", "unit": 13}]}, {"n": 35, "week": 12, "type": "B", "title": "Skills lab and simulation", "cando": "follow and question lab instructions", "hw": "Prepare and record your final introduction (90 seconds); review the words you find hardest.", "review": false, "units": [{"n": 24, "title": "Conditionals: zero, first, second, third"}], "q": [{"k": "gap", "p": "The instructor will _____ first.", "o": ["simulation", "demonstrate", "rubric", "chapter"], "hint": ""}, {"k": "def", "p": "time a student spends working and learning in a hospital or clinic", "o": ["skills lab", "clinical placement", "preceptor", "due date (deadline)"]}, {"k": "gap", "p": "Take the vital signs on the _____.", "o": ["mannequin", "assignment", "skills lab", "clinical placement"], "hint": ""}, {"k": "def", "p": "an experienced nurse who guides a student on placement", "o": ["simulation", "preceptor", "due date (deadline)", "quiz"]}, {"k": "gap", "p": "Today we have a _____.", "o": ["care plan", "chapter", "simulation", "assignment"], "hint": ""}, {"k": "def", "p": "comments on how well you did", "o": ["feedback", "clinical placement", "preceptor", "assignment"]}, {"k": "gram", "p": "If she _____ (have) more time, she would study more.", "unit": 24}, {"k": "gram", "p": "Water _____ (boil) if you heat it to 100 °C.", "unit": 24}]}, {"n": 36, "week": 12, "type": "C", "title": "Final assessment", "cando": "complete five speaking tasks", "hw": "Final voice note (90 seconds): listen to your Week 1 voice note, then record what you can do now that you could not do in Week 1. Name three things and give one example of each.", "review": true, "units": [], "q": [{"k": "gap", "p": "Insulin is given by _____.", "o": ["rubric", "injection", "care plan", "syllabus"], "hint": ""}, {"k": "def", "p": "sudden painful tightening of muscles, e.g. in the abdomen", "o": ["simulation", "feedback", "syllabus", "cramps"]}, {"k": "gap", "p": "I have _____ after meals.", "o": ["care plan", "lecture", "bloating", "clinical placement"], "hint": ""}, {"k": "def", "p": "the plan of a course, with topics, dates and rules", "o": ["care plan", "clinical placement", "syllabus", "chapter"]}, {"k": "gap", "p": "Would you like some _____?", "o": ["syllabus", "preceptor", "privacy", "lecture"], "hint": ""}, {"k": "def", "p": "to help someone feel less worried", "o": ["demonstrate", "mannequin", "reassure", "quiz"]}]}], "b2": [{"n": 1, "week": 1, "type": "A", "title": "Intake and the chief complaint", "cando": "open an interview and get the main problem without leading", "hw": "Record a 90-second interview opening with card K2.", "review": false, "units": [], "q": [{"k": "gap", "p": "\"Is it sharp?\" is a _____.", "o": ["intake", "social history", "pertinent negative", "leading question"], "hint": ""}, {"k": "def", "p": "why the patient has come", "o": ["tobacco", "aggravating factor", "social history", "reason for visit"]}, {"k": "gap", "p": "Which symptom is most _____?", "o": ["bothersome", "social history", "aggravating factor", "character"], "hint": ""}, {"k": "def", "p": "to make something clearer", "o": ["verify", "preferred language", "clarify", "radiate"]}, {"k": "gap", "p": "Her _____ is fatigue.", "o": ["tobacco", "chief complaint", "intake", "social history"], "hint": ""}, {"k": "def", "p": "to check that information is true or correct", "o": ["radiate", "alcohol", "clarify", "verify"]}]}, {"n": 2, "week": 1, "type": "B", "title": "Detailed symptom history", "cando": "take a full symptom history with OLDCARTS", "hw": "Write 6 follow-up questions and record them.", "review": false, "units": [{"n": 20, "title": "Present Perfect Continuous"}], "q": [{"k": "gap", "p": "How would you describe the _____ of the pain?", "o": ["occupation", "associated symptoms", "character", "pertinent negative"], "hint": ""}, {"k": "def", "p": "the place where something is", "o": ["alcohol", "location", "aggravating factor", "character"]}, {"k": "gap", "p": "Any _____, like nausea?", "o": ["tobacco", "associated symptoms", "occupation", "character"], "hint": ""}, {"k": "def", "p": "when and how often a symptom happens", "o": ["relieving factor", "associated symptoms", "preferred language", "timing"]}, {"k": "gap", "p": "\"No diarrhea\" is a _____.", "o": ["relieving factor", "pertinent negative", "location", "preferred language"], "hint": ""}, {"k": "def", "p": "something that makes a symptom better", "o": ["relieving factor", "aggravating factor", "location", "alcohol"]}, {"k": "gram", "p": "I _____ (have) diabetes for ten years.", "unit": 20}, {"k": "gram", "p": "He _____ (take) four tablets so far today.", "unit": 20}]}, {"n": 3, "week": 1, "type": "C", "title": "History review and summary", "cando": "interview for 5 minutes and summarize in 60 seconds", "hw": "Weekly voice note (60–90 seconds): a 60-second history summary, then 3 open questions you would ask next.", "review": false, "units": [], "q": [{"k": "gap", "p": "How much _____ do you drink in a week?", "o": ["chief complaint", "timing", "alcohol", "character"], "hint": ""}, {"k": "def", "p": "information about work, habits, home and lifestyle", "o": ["character", "pertinent negative", "reason for visit", "social history"]}, {"k": "gap", "p": "What is your _____?", "o": ["intake", "aggravating factor", "occupation", "reason for visit"], "hint": ""}, {"k": "def", "p": "the plant in cigarettes and other smoking products", "o": ["tobacco", "timing", "character", "occupation"]}]}, {"n": 4, "week": 2, "type": "A", "title": "Headache and neurological symptoms", "cando": "ask about neurological symptoms and exact timing", "hw": "Record 5 neuro questions and their N1 answers.", "review": false, "units": [], "q": [{"k": "gap", "p": "She has _____ with her headaches.", "o": ["slurred speech", "sensitivity to light", "seizure", "strength"], "hint": ""}, {"k": "def", "p": "a sudden attack of uncontrolled shaking or loss of awareness", "o": ["migraine", "seizure", "fainting", "attention"]}, {"k": "gap", "p": "Sudden weakness is a _____.", "o": ["sensitivity to light", "strength", "warning sign", "attention"], "hint": ""}, {"k": "def", "p": "words that are unclear or run together", "o": ["slurred speech", "memory", "double vision", "attention"]}, {"k": "gap", "p": "She has had _____s since she was a teenager.", "o": ["migraine", "warning sign", "double vision", "slurred speech"], "hint": "s"}, {"k": "def", "p": "a feeling that you or the room is spinning", "o": ["attention", "strength", "grip", "vertigo"]}]}, {"n": 5, "week": 2, "type": "B", "title": "Mental status and orientation", "cando": "describe mental status in neutral words", "hw": "Describe 2 mental-status cards in writing, then read them aloud.", "review": false, "units": [{"n": 26, "title": "Hedging and deduction"}], "q": [{"k": "gap", "p": "She is _____ but wakes to voice.", "o": ["awake", "disoriented", "oriented", "drowsy"], "hint": ""}, {"k": "def", "p": "restless, upset and unable to stay calm", "o": ["unequal", "agitated", "drowsy", "oriented"]}, {"k": "gap", "p": "He _____ his name.", "o": ["responds to", "unequal", "agitated", "disoriented"], "hint": ""}, {"k": "def", "p": "knowing who you are, where you are and what day it is", "o": ["agitated", "drowsy", "disoriented", "oriented"]}, {"k": "gap", "p": "She can't keep her _____ on the question.", "o": ["vertigo", "strength", "attention", "warning sign"], "hint": ""}, {"k": "def", "p": "confused about who, where or when", "o": ["awake", "oriented", "disoriented", "drowsy"]}, {"k": "gram", "p": "You've worked 12 hours. You _____ be tired.", "unit": 26}, {"k": "gram", "p": "The box is full. She _____ have taken any tablets.", "unit": 26}]}, {"n": 6, "week": 2, "type": "C", "title": "Reporting neurological changes", "cando": "report side, time and change", "hw": "Weekly voice note (60–90 seconds): a change report with side and both times, then describe a patient's mental status.", "review": false, "units": [], "q": [{"k": "gap", "p": "His _____ is equal on both sides.", "o": ["strength", "migraine", "vertigo", "grip"], "hint": ""}, {"k": "def", "p": "the way a person walks", "o": ["vertigo", "warning sign", "seizure", "gait"]}, {"k": "gap", "p": "Her left _____ is weaker.", "o": ["sensitivity to light", "gait", "grip", "fainting"], "hint": ""}, {"k": "def", "p": "not the same on both sides", "o": ["disoriented", "unequal", "awake", "oriented"]}]}, {"n": 7, "week": 3, "type": "A", "title": "Chest symptoms and cardiac history", "cando": "ask about chest symptoms clearly", "hw": "Record 8 chest-symptom questions.", "review": false, "units": [], "q": [{"k": "gap", "p": "She started _____.", "o": ["tightness", "heart attack", "cuff", "sweating"], "hint": ""}, {"k": "def", "p": "(chest) a heavy, pushing feeling", "o": ["exertion", "pressure", "cardiac history", "cuff"]}, {"k": "gap", "p": "His father had a _____ at 50.", "o": ["heart attack", "echocardiogram", "electrode", "exertion"], "hint": ""}, {"k": "def", "p": "an unpleasant feeling that is not quite pain", "o": ["electrocardiogram (ECG / EKG)", "discomfort", "echocardiogram", "cuff"]}, {"k": "gap", "p": "Does it _____ to your arm or jaw?", "o": ["electrocardiogram", "lying", "diastolic", "spread"], "hint": ""}, {"k": "def", "p": "a squeezing feeling", "o": ["discomfort", "tightness", "cuff", "electrocardiogram (ECG / EKG)"]}]}, {"n": 8, "week": 3, "type": "B", "title": "Blood pressure and circulation", "cando": "report readings with position and time", "hw": "Record the orthostatic report.", "review": false, "units": [{"n": 22, "title": "The passive"}], "q": [{"k": "gap", "p": "_____ can cause dizziness.", "o": ["hypotension", "cuff", "electrode", "discomfort"], "hint": ""}, {"k": "def", "p": "standing up", "o": ["orthostatic", "diastolic", "lightheaded", "standing"]}, {"k": "gap", "p": "_____: 132 over 80.", "o": ["standing", "lightheaded", "diastolic", "lying"], "hint": ""}, {"k": "def", "p": "the band put around the arm to measure blood pressure", "o": ["sweating", "exertion", "rhythm", "cuff"]}, {"k": "gap", "p": "_____ is the top number.", "o": ["systolic", "diastolic", "orthostatic", "standing"], "hint": ""}, {"k": "def", "p": "related to standing up", "o": ["lightheaded", "orthostatic", "diastolic", "lying"]}]}, {"n": 9, "week": 3, "type": "C", "title": "Cardiac tests", "cando": "explain an ECG and refer other questions", "hw": "Weekly voice note (60–90 seconds): explain the ECG to a patient, then report a lying and standing blood pressure.", "review": false, "units": [{"n": 22, "title": "The passive"}], "q": [{"k": "gap", "p": "The ECG shows the heart's _____.", "o": ["hypotension", "electrocardiogram", "rhythm", "pressure"], "hint": ""}, {"k": "def", "p": "an ultrasound picture of the heart", "o": ["electrode", "electrocardiogram (ECG / EKG)", "cardiac history", "echocardiogram"]}, {"k": "gap", "p": "Small _____s are placed on your chest.", "o": ["echocardiogram", "electrode", "cuff", "sweating"], "hint": "s"}, {"k": "def", "p": "a test that records the heart's electrical activity", "o": ["pressure", "discomfort", "electrocardiogram (ECG / EKG)", "exertion"]}]}, {"n": 10, "week": 4, "type": "A", "title": "Breathing history", "cando": "take a detailed breathing history", "hw": "Record a full breathing interview with Rb2.", "review": false, "units": [{"n": 20, "title": "Present Perfect Continuous"}], "q": [{"k": "gap", "p": "She is having an asthma _____.", "o": ["flare-up", "effort", "oxygen mask", "rapid response"], "hint": ""}, {"k": "def", "p": "a cough that brings up sputum", "o": ["productive cough", "peak flow", "rapid response", "rescue inhaler"]}, {"k": "gap", "p": "I have chest _____.", "o": ["congestion", "effort", "N95 respirator", "flare-up"], "hint": ""}, {"k": "def", "p": "a measure of how fast a person can breathe out", "o": ["peak flow", "dry cough", "distress", "allergen"]}, {"k": "gap", "p": "How often do you use your _____?", "o": ["rescue inhaler", "flare-up", "effort", "dry cough"], "hint": ""}, {"k": "def", "p": "a cough that brings nothing up", "o": ["peak flow", "dry cough", "flare-up", "allergen"]}, {"k": "gram", "p": "She _____ (wait) since 9 a.m.", "unit": 20}, {"k": "gram", "p": "I _____ (have) diabetes for ten years.", "unit": 20}]}, {"n": 11, "week": 4, "type": "B", "title": "Oxygen, observations and isolation", "cando": "report oxygen readings and explain isolation", "hw": "Record 5 observation sentences.", "review": false, "units": [], "q": [{"k": "gap", "p": "Her breathing is _____.", "o": ["allergen", "effort", "shallow", "deteriorating"], "hint": ""}, {"k": "def", "p": "infection rules for germs spread by coughs and sneezes", "o": ["nasal cannula", "droplet precautions", "allergen", "flare-up"]}, {"k": "gap", "p": "SpO2 is 95% on _____.", "o": ["room air", "nebulizer", "distress", "rescue inhaler"], "hint": ""}, {"k": "def", "p": "infection rules for germs that stay in the air", "o": ["effort", "N95 respirator", "oxygen mask", "airborne precautions"]}, {"k": "gap", "p": "Staff wear an _____.", "o": ["rapid response", "allergen", "productive cough", "N95 respirator"], "hint": ""}, {"k": "def", "p": "how much oxygen flows each minute", "o": ["peak flow", "liters per minute (L/min)", "droplet precautions", "N95 respirator"]}]}, {"n": 12, "week": 4, "type": "C", "title": "Urgent respiratory communication", "cando": "call for help clearly and calmly", "hw": "Weekly voice note (60–90 seconds): an urgent call in 30 seconds, then explain droplet precautions to a visitor.", "review": false, "units": [], "q": [{"k": "gap", "p": "We will _____ in 15 minutes.", "o": ["room air", "nasal cannula", "reassess", "droplet precautions"], "hint": ""}, {"k": "def", "p": "a hospital team called quickly when a patient gets worse", "o": ["airborne precautions", "N95 respirator", "productive cough", "rapid response"]}, {"k": "gap", "p": "His breathing is _____.", "o": ["reassess", "deteriorating", "nasal cannula", "shallow"], "hint": ""}, {"k": "def", "p": "serious difficulty or suffering", "o": ["peak flow", "rapid response", "distress", "nasal cannula"]}]}, {"n": 13, "week": 5, "type": "A", "title": "Diabetes: words and symptoms", "cando": "ask about diabetes symptoms and routines", "hw": "Record a 1-minute diabetes interview with card D2.", "review": false, "units": [{"n": 24, "title": "Conditionals: zero, first, second, third"}], "q": [{"k": "gap", "p": "I feel _____ and sweaty.", "o": ["glucose", "hypoglycemia", "thirsty", "shaky"], "hint": ""}, {"k": "def", "p": "diabetes in which the body does not use insulin well", "o": ["continuous glucose monitor (CGM)", "hypoglycemia", "cold / heat intolerance", "type 2 (diabetes)"]}, {"k": "gap", "p": "When did you take your _____?", "o": ["fasting glucose", "insulin", "hormone", "glucose"], "hint": ""}, {"k": "def", "p": "blood sugar that is too low", "o": ["thyroid", "hypoglycemia", "type 2 (diabetes)", "insulin"]}, {"k": "gap", "p": "Thirst can be a sign of _____.", "o": ["insulin", "hyperglycemia", "glucose", "hypoglycemia"], "hint": ""}, {"k": "def", "p": "the amount of glucose in the blood", "o": ["blood sugar", "cold / heat intolerance", "hypoglycemia", "thyroid"]}, {"k": "gram", "p": "If you _____ (feel) dizzy, sit down.", "unit": 24}, {"k": "gram", "p": "If she _____ (have) more time, she would study more.", "unit": 24}]}, {"n": 14, "week": 5, "type": "B", "title": "Glucose monitoring and numbers", "cando": "report glucose values with the right unit", "hw": "Read 10 log entries aloud and record them.", "review": false, "units": [{"n": 16, "title": "Comparatives and describing change"}], "q": [{"k": "gap", "p": "The _____ is going up.", "o": ["type 1", "cold / heat intolerance", "fingerstick", "trend"], "hint": ""}, {"k": "def", "p": "soon after eating", "o": ["after meals", "fasting glucose", "thyroid", "before meals"]}, {"k": "def", "p": "a small sensor that measures glucose all day", "o": ["thyroid", "continuous glucose monitor (CGM)", "insulin", "trend"]}, {"k": "def", "p": "a test using a drop of blood from the finger", "o": ["fingerstick", "trend", "unexplained weight change", "glucose"]}, {"k": "gap", "p": "That is about 7.2 _____.", "o": ["mg/dL", "fingerstick", "type 1", "mmol/L"], "hint": ""}, {"k": "def", "p": "just before eating", "o": ["before meals", "unexplained weight change", "after meals", "fingerstick"]}, {"k": "gram", "p": "This is the _____ (comfortable) chair.", "unit": 16}, {"k": "gram", "p": "His weight dropped _____ 3 kg.", "unit": 16}]}, {"n": 15, "week": 5, "type": "C", "title": "Thyroid and endocrine", "cando": "summarize symptoms without diagnosing", "hw": "Weekly voice note (60–90 seconds): a glucose trend report, then a neutral 45-second endocrine summary.", "review": false, "units": [{"n": 26, "title": "Hedging and deduction"}], "q": [{"k": "def", "p": "feeling much colder or hotter than other people", "o": ["unexplained weight change", "hormone", "cold / heat intolerance", "fasting glucose"]}, {"k": "def", "p": "a chemical made by the body that controls how organs work", "o": ["hormone", "insulin", "glucose", "trend"]}, {"k": "gap", "p": "Any _____ this year?", "o": ["hormone", "hypoglycemia", "unexplained weight change", "hyperglycemia"], "hint": ""}, {"k": "def", "p": "a gland in the neck that makes hormones", "o": ["thyroid", "hypoglycemia", "type 2 (diabetes)", "fingerstick"]}, {"k": "gram", "p": "Her fever _____ come back tonight, so check it at 10 p.m.", "unit": 26}, {"k": "gram", "p": "He _____ (appear) confused.", "unit": 26}]}, {"n": 16, "week": 6, "type": "A", "title": "Abdominal symptoms", "cando": "ask detailed stomach questions respectfully", "hw": "Record a 90-second GI history with card GI1.", "review": false, "units": [], "q": [{"k": "gap", "p": "_____ is worse when lying flat.", "o": ["tenderness", "black stools", "catheter", "reflux"], "hint": ""}, {"k": "def", "p": "discomfort in the stomach after eating", "o": ["urine output", "indigestion", "change in bowel habit", "tenderness"]}, {"k": "gap", "p": "There is _____ on the right side.", "o": ["catheter", "IV fluids", "tenderness", "oral intake"], "hint": ""}, {"k": "def", "p": "yellow color of the skin or eyes", "o": ["urinary tract infection (UTI)", "IV fluids", "jaundice", "indigestion"]}, {"k": "gap", "p": "I get _____ at night.", "o": ["heartburn", "negative balance", "cramping", "tenderness"], "hint": ""}, {"k": "def", "p": "stool that is black, which can be a warning sign", "o": ["black stools", "change in bowel habit", "positive balance", "dialysis"]}]}, {"n": 17, "week": 6, "type": "B", "title": "Fluid balance", "cando": "read and total an intake-and-output chart", "hw": "Record the F1 fluid-balance report.", "review": false, "units": [{"n": 22, "title": "The passive"}], "q": [{"k": "gap", "p": "_____ was 1,100 mL today.", "o": ["oral intake", "catheter", "change in bowel habit", "urinary tract infection"], "hint": ""}, {"k": "def", "p": "the difference between fluid in and fluid out", "o": ["catheter", "change in bowel habit", "fluid balance", "tenderness"]}, {"k": "gap", "p": "A _____ may mean dehydration.", "o": ["negative balance", "reflux", "tenderness", "indigestion"], "hint": ""}, {"k": "def", "p": "fluids given into a vein", "o": ["IV fluids", "catheter", "indigestion", "intake and output (I&O)"]}, {"k": "gap", "p": "He has a _____ of 800 mL.", "o": ["change in bowel habit", "oral intake", "jaundice", "positive balance"], "hint": ""}, {"k": "def", "p": "a record of all fluid in and all fluid out", "o": ["urinary tract infection (UTI)", "dialysis", "positive balance", "intake and output (I&O)"]}]}, {"n": 18, "week": 6, "type": "C", "title": "Kidney and urinary · Midpoint check", "cando": "interview, report and SBAR on my own", "hw": "Weekly voice note (60–90 seconds): re-record your midpoint SBAR with 2 improvements.", "review": false, "units": [], "q": [{"k": "gap", "p": "She has right _____.", "o": ["tenderness", "flank pain", "urine output", "dialysis"], "hint": ""}, {"k": "def", "p": "a thin tube put into the body, e.g. to drain urine", "o": ["jaundice", "catheter", "IV fluids", "indigestion"]}, {"k": "def", "p": "an infection of the bladder, urethra or kidneys", "o": ["urine output", "urinary tract infection (UTI)", "cramping", "reflux"]}, {"k": "def", "p": "a treatment that cleans the blood when the kidneys fail", "o": ["jaundice", "dialysis", "reflux", "indigestion"]}]}, {"n": 19, "week": 7, "type": "A", "title": "Arrival and triage language", "cando": "take a short arrival history", "hw": "Record an arrival conversation with card E2.", "review": false, "units": [{"n": 19, "title": "Past Continuous (Past Progressive)"}], "q": [{"k": "gap", "p": "She is a _____ patient.", "o": ["arrival", "walk-in", "collision", "triage"], "hint": ""}, {"k": "def", "p": "the exact time a symptom started", "o": ["loss of consciousness", "time of onset", "callback", "priority"]}, {"k": "gap", "p": "He arrived _____.", "o": ["head injury", "by ambulance", "time of onset", "laceration"], "hint": ""}, {"k": "def", "p": "the last time the patient was seen to be normal", "o": ["reassessment", "callback", "walk-in", "last known well"]}, {"k": "gap", "p": "What time was his _____?", "o": ["last known well", "loss of consciousness", "arrival", "waiting area"], "hint": ""}, {"k": "def", "p": "deciding the order in which patients are seen, by urgency", "o": ["closed-loop communication", "triage", "waiting area", "last known well"]}, {"k": "gram", "p": "She _____ (not / sleep) when the nurse came in.", "unit": 19}]}, {"n": 20, "week": 7, "type": "B", "title": "Injuries and accidents", "cando": "tell what happened in order", "hw": "Record a 60-second incident summary for card I2.", "review": false, "units": [{"n": 21, "title": "Past Perfect and narrative tenses"}], "q": [{"k": "gap", "p": "It was a _____ with a car door.", "o": ["priority", "loss of consciousness", "head injury", "collision"], "hint": ""}, {"k": "def", "p": "coming down to the ground suddenly", "o": ["loss of consciousness", "mechanism of injury", "by ambulance", "fall"]}, {"k": "gap", "p": "The fall was _____ by her daughter.", "o": ["stable", "witnessed", "by ambulance", "unstable"], "hint": ""}, {"k": "def", "p": "a deep cut or tear in the skin", "o": ["laceration", "reassessment", "walk-in", "callback"]}, {"k": "gap", "p": "Was there any _____?", "o": ["time of onset", "arrival", "loss of consciousness", "mechanism of injury"], "hint": ""}, {"k": "def", "p": "any injury to the head", "o": ["collision", "arrival", "reassessment", "head injury"]}, {"k": "gram", "p": "She _____ (not / sleep) for two days before the seizure.", "unit": 21}, {"k": "gram", "p": "He _____ (work) for 10 hours when he collapsed.", "unit": 21}]}, {"n": 21, "week": 7, "type": "C", "title": "Escalation and handoff", "cando": "give an urgent SBAR", "hw": "Weekly voice note (60–90 seconds): an urgent SBAR, then an injury story in order.", "review": false, "units": [], "q": [{"k": "gap", "p": "Please give me a _____ in 10 minutes.", "o": ["time of onset", "mechanism of injury", "arrival", "callback"], "hint": ""}, {"k": "def", "p": "saying a message, hearing it repeated, and confirming it", "o": ["arrival", "mechanism of injury", "closed-loop communication", "last known well"]}, {"k": "gap", "p": "Her vital signs are _____.", "o": ["stable", "unstable", "last known well", "witnessed"], "hint": ""}, {"k": "def", "p": "changing or getting worse", "o": ["waiting area", "unstable", "witnessed", "stable"]}]}, {"n": 22, "week": 8, "type": "A", "title": "Before surgery", "cando": "check a preoperative checklist", "hw": "Record an explanation of checklist P1.", "review": false, "units": [{"n": 27, "title": "Other future forms"}], "q": [{"k": "gap", "p": "Please check your _____.", "o": ["checklist", "dentures", "drain", "ID band"], "hint": ""}, {"k": "def", "p": "medicine that stops pain or puts a patient to sleep for surgery", "o": ["anesthesia", "follow-up appointment", "orientation", "incision"]}, {"k": "gap", "p": "Do you wear _____?", "o": ["ID band", "pain relief", "dentures", "recovery room"], "hint": ""}, {"k": "def", "p": "rings, necklaces, earrings and similar items", "o": ["orientation", "drain", "checklist", "jewelry"]}, {"k": "gap", "p": "Every item on the _____ is checked.", "o": ["recovery room", "incision", "call button", "checklist"], "hint": ""}, {"k": "def", "p": "the part of the body to be operated on", "o": ["staples", "incision", "surgical site", "call button"]}, {"k": "gram", "p": "By 2028 she _____ (graduate).", "unit": 27}, {"k": "gram", "p": "The ambulance _____ (about / arrive).", "unit": 27}]}, {"n": 23, "week": 8, "type": "B", "title": "After surgery", "cando": "ask about postoperative symptoms", "hw": "Record a postoperative report for card PO1.", "review": false, "units": [], "q": [{"k": "gap", "p": "We will help you _____ today.", "o": ["pain relief", "anesthesia", "mobilize", "follow-up appointment"], "hint": ""}, {"k": "def", "p": "the area where patients wake up after surgery", "o": ["jewelry", "recovery room", "checklist", "drain"]}, {"k": "gap", "p": "The _____ has 40 mL.", "o": ["recovery room", "dressing change", "jewelry", "drain"], "hint": ""}, {"k": "def", "p": "the cut made by the surgeon", "o": ["dressing change", "incision", "drain", "surgical site"]}, {"k": "gap", "p": "She is day 1 _____.", "o": ["recovery room", "postoperative", "preoperative", "surgical site"], "hint": ""}, {"k": "def", "p": "small metal clips used to close a wound", "o": ["teach-back", "pain relief", "dentures", "staples"]}]}, {"n": 24, "week": 8, "type": "C", "title": "Admission, discharge and teach-back", "cando": "orient a patient and teach back discharge advice", "hw": "Weekly voice note (60–90 seconds): an admission orientation, then the discharge warning signs.", "review": false, "units": [{"n": 24, "title": "Conditionals: zero, first, second, third"}], "q": [{"k": "gap", "p": "We use _____ to check that you understand.", "o": ["orientation", "call button", "teach-back", "surgical site"], "hint": ""}, {"k": "def", "p": "a button a patient presses to call a nurse", "o": ["call button", "teach-back", "drain", "staples"]}, {"k": "gap", "p": "Your _____ is on Tuesday.", "o": ["jewelry", "orientation", "follow-up appointment", "ID band"], "hint": ""}, {"k": "def", "p": "showing a new patient around and explaining how things work", "o": ["anesthesia", "site marking", "orientation", "pain relief"]}, {"k": "gram", "p": "Water _____ (boil) if you heat it to 100 °C.", "unit": 24}, {"k": "gram", "p": "If you _____ (feel) dizzy, sit down.", "unit": 24}]}, {"n": 25, "week": 9, "type": "A", "title": "Medication reconciliation", "cando": "find differences in a medication list", "hw": "Record a medication-list interview with ML1.", "review": false, "units": [{"n": 25, "title": "Question tags"}], "q": [{"k": "gap", "p": "Let's check your _____.", "o": ["supplement", "medication list", "prescriber", "prescription"], "hint": ""}, {"k": "def", "p": "a doctor's written order for a medicine", "o": ["reconciliation", "herbal remedy", "prescriber", "prescription"]}, {"k": "gap", "p": "What are your _____?", "o": ["prescriber", "medication error", "home medications", "herbal remedy"], "hint": ""}, {"k": "def", "p": "a vitamin or other product taken to support health", "o": ["prescription", "interaction", "expiration date", "supplement"]}, {"k": "gap", "p": "When was your _____?", "o": ["adverse reaction", "discrepancy", "last dose taken", "home medications"], "hint": ""}, {"k": "def", "p": "comparing a patient's medicine list with what they really take", "o": ["medication list", "expiration date", "herbal remedy", "reconciliation"]}, {"k": "gram", "p": "You live alone, _____?", "unit": 25}, {"k": "gram", "p": "She hasn't had surgery, _____?", "unit": 25}]}, {"n": 26, "week": 9, "type": "B", "title": "Label instructions and clarification", "cando": "spot unclear labels and ask", "hw": "Record two label read-backs.", "review": false, "units": [{"n": 23, "title": "Reported speech"}], "q": [{"k": "gap", "p": "Don't crush _____ tablets.", "o": ["prescription", "chewable", "over-the-counter", "extended-release"], "hint": ""}, {"k": "def", "p": "the date after which a medicine should not be used", "o": ["reconciliation", "last dose taken", "adverse reaction", "expiration date"]}, {"k": "gap", "p": "The _____ is 8 tablets in 24 hours.", "o": ["home medications", "supplement", "reconciliation", "maximum dose"], "hint": ""}, {"k": "def", "p": "can make you sleepy", "o": ["may cause drowsiness", "avoid alcohol", "on an empty stomach", "shake well"]}, {"k": "gap", "p": "_____ before use.", "o": ["may cause drowsiness", "on an empty stomach", "shake well", "avoid alcohol"], "hint": ""}, {"k": "def", "p": "made to be chewed", "o": ["extended-release", "over-the-counter (OTC)", "discrepancy", "chewable"]}]}, {"n": 27, "week": 9, "type": "C", "title": "Side effects and safe referral", "cando": "answer medicine questions safely", "hw": "Weekly voice note (60–90 seconds): a medication-list report with discrepancies, then answer two patient questions safely.", "review": false, "units": [], "q": [{"k": "gap", "p": "Please ask your _____.", "o": ["reconciliation", "maximum dose", "discrepancy", "prescriber"], "hint": ""}, {"k": "def", "p": "a harmful reaction to a medicine that must be reported", "o": ["interaction", "adverse reaction", "prescription", "expiration date"]}, {"k": "gap", "p": "Report any _____ at once.", "o": ["maximum dose", "medication error", "medication list", "supplement"], "hint": ""}, {"k": "def", "p": "one medicine changing how another works", "o": ["interaction", "maximum dose", "expiration date", "adverse reaction"]}]}, {"n": 28, "week": 10, "type": "A", "title": "Emotions and supportive language", "cando": "respond with empathy", "hw": "Record 3 supportive responses.", "review": false, "units": [{"n": 26, "title": "Hedging and deduction"}], "q": [{"k": "gap", "p": "She has been in a _____ this week.", "o": ["low mood", "preference", "safety concern", "stress"], "hint": ""}, {"k": "def", "p": "pressure or worry", "o": ["stress", "permission", "boundary", "behavior"]}, {"k": "gap", "p": "Who can _____ you at home?", "o": ["low mood", "dignity", "support", "notify"], "hint": ""}, {"k": "def", "p": "dealing with a difficult situation", "o": ["safety concern", "dignity", "coping", "boundary"]}, {"k": "gap", "p": "He feels _____ by the new diet.", "o": ["overwhelmed", "anxious", "tearful", "culturally sensitive"], "hint": ""}, {"k": "def", "p": "crying or close to crying", "o": ["private", "frustrated", "culturally sensitive", "tearful"]}, {"k": "gram", "p": "He _____ (appear) confused.", "unit": 26}, {"k": "gram", "p": "You've worked 12 hours. You _____ be tired.", "unit": 26}]}, {"n": 29, "week": 10, "type": "B", "title": "Sensitive conversations", "cando": "ask permission and respect preferences", "hw": "Write and record a short privacy-focused dialogue.", "review": false, "units": [], "q": [{"k": "gap", "p": "May I have your _____ to examine you?", "o": ["permission", "boundary", "preference", "safety concern"], "hint": ""}, {"k": "def", "p": "what someone would like more", "o": ["preference", "boundary", "dignity", "low mood"]}, {"k": "gap", "p": "Ask in a _____ way.", "o": ["private", "frustrated", "culturally sensitive", "anxious"], "hint": ""}, {"k": "def", "p": "being treated with respect and value", "o": ["safety concern", "preference", "stress", "dignity"]}, {"k": "gap", "p": "Would you like to talk somewhere _____?", "o": ["private", "anxious", "culturally sensitive", "tearful"], "hint": ""}, {"k": "def", "p": "a limit on what is acceptable", "o": ["stress", "low mood", "preference", "boundary"]}]}, {"n": 30, "week": 10, "type": "C", "title": "Reporting mental-health concerns", "cando": "report exact words and observations", "hw": "Weekly voice note (60–90 seconds): two supportive responses, then a concern report with an exact quote.", "review": false, "units": [{"n": 23, "title": "Reported speech"}], "q": [{"k": "gap", "p": "_____ the nurse right away.", "o": ["stated", "validate", "notify", "preference"], "hint": ""}, {"k": "def", "p": "a worry that someone may be at risk of harm", "o": ["dignity", "coping", "safety concern", "behavior"]}, {"k": "gap", "p": "The patient _____, \"I can't sleep.\"", "o": ["notify", "stated", "coping", "validate"], "hint": ""}, {"k": "def", "p": "the way a person acts", "o": ["dignity", "permission", "chaperone", "behavior"]}]}, {"n": 31, "week": 11, "type": "A", "title": "Subjective and objective", "cando": "write a 4-sentence factual note", "hw": "Write a 4-sentence mock note for card GI1 (Week 6) and record it.", "review": false, "units": [{"n": 23, "title": "Reported speech"}], "q": [{"k": "gap", "p": "The time must be _____.", "o": ["accurate", "pending", "outstanding", "documented"], "hint": ""}, {"k": "def", "p": "correct in every detail", "o": ["concise", "subjective", "accurate", "outstanding"]}, {"k": "gap", "p": "_____: patient reports pain 5/10.", "o": ["outstanding", "concise", "subjective", "documented"], "hint": ""}, {"k": "def", "p": "a note written after the time it describes, and marked as late", "o": ["late entry", "phonetic alphabet", "extension", "recipient"]}, {"k": "gap", "p": "She _____ the pain as burning.", "o": ["describes", "chart", "escalate", "denies"], "hint": ""}, {"k": "def", "p": "(information) measured or seen", "o": ["documented", "objective", "concise", "relevant"]}]}, {"n": 32, "week": 11, "type": "B", "title": "Professional SBAR", "cando": "give a 1-minute end-of-shift SBAR", "hw": "Record a 1-minute SBAR for SH1.", "review": false, "units": [], "q": [{"k": "gap", "p": "Give only _____ information.", "o": ["pending", "relevant", "objective", "documented"], "hint": ""}, {"k": "def", "p": "not yet done", "o": ["relevant", "accurate", "outstanding", "objective"]}, {"k": "gap", "p": "Blood results are _____.", "o": ["objective", "outstanding", "pending", "subjective"], "hint": ""}, {"k": "def", "p": "short and clear", "o": ["subjective", "end-of-shift", "concise", "relevant"]}, {"k": "gap", "p": "Please _____ the handoff.", "o": ["denies", "escalate", "chart", "acknowledge"], "hint": ""}, {"k": "def", "p": "a handoff given at the patient's bed, with the patient", "o": ["voicemail", "late entry", "bedside handoff", "phonetic alphabet"]}]}, {"n": 33, "week": 11, "type": "C", "title": "Phone calls and messages", "cando": "leave a voicemail and take a message", "hw": "Weekly voice note (60–90 seconds): a voicemail, then read a 4-sentence note aloud.", "review": false, "units": [{"n": 1, "title": "Grammar words and the alphabet"}], "q": [{"k": "gap", "p": "Call me on _____ 2241.", "o": ["abbreviation", "extension", "recipient", "phonetic alphabet"], "hint": ""}, {"k": "def", "p": "a recorded phone message", "o": ["late entry", "extension", "abbreviation", "voicemail"]}, {"k": "gap", "p": "Who is the _____ of this message?", "o": ["abbreviation", "extension", "voicemail", "recipient"], "hint": ""}, {"k": "def", "p": "code words for letters, e.g. K for Kilo", "o": ["phonetic alphabet", "recipient", "extension", "abbreviation"]}]}, {"n": 34, "week": 12, "type": "A", "title": "Assignments and clinical instructions", "cando": "understand assignment instructions and ask for help", "hw": "Record a request for clarification about AS1.", "review": false, "units": [], "q": [{"k": "gap", "p": "_____ it as a PDF.", "o": ["prioritize", "reflect", "academic integrity", "submit"], "hint": ""}, {"k": "def", "p": "what a student should be able to do after a lesson", "o": ["extension (2nd meaning)", "academic integrity", "learning objective", "plagiarism"]}, {"k": "gap", "p": "Schools take _____ seriously.", "o": ["citation", "academic integrity", "time limit", "plagiarism"], "hint": ""}, {"k": "def", "p": "extra time to finish work", "o": ["criteria", "APA format", "extension (2nd meaning)", "plagiarism"]}, {"k": "gap", "p": "Every source needs a _____.", "o": ["academic integrity", "citation", "time limit", "extension"], "hint": ""}, {"k": "def", "p": "using someone else's words or ideas without citing them", "o": ["sequence", "word count", "plagiarism", "extension (2nd meaning)"]}]}, {"n": 35, "week": 12, "type": "B", "title": "Integrated patient simulation", "cando": "complete a 5-stage simulation", "hw": "Review your recordings and write 3 improvements.", "review": false, "units": [], "q": [{"k": "gap", "p": "The _____ is 15 minutes.", "o": ["extension", "sequence", "time limit", "plagiarism"], "hint": ""}, {"k": "def", "p": "the most important facts", "o": ["extension (2nd meaning)", "standardized patient", "critical information", "APA format"]}, {"k": "gap", "p": "A _____ is an actor.", "o": ["criteria", "standardized patient", "citation", "plagiarism"], "hint": ""}, {"k": "def", "p": "the order in which things happen", "o": ["academic integrity", "critical information", "sequence", "scenario"]}, {"k": "gap", "p": "We _____ after every simulation.", "o": ["debrief", "APA format", "criteria", "critical information"], "hint": ""}, {"k": "def", "p": "a described situation used for practice", "o": ["sequence", "standardized patient", "scenario", "criteria"]}]}, {"n": 36, "week": 12, "type": "C", "title": "Final assessment", "cando": "complete five tasks on my own", "hw": "Final voice note (90 seconds): listen to your Week 1 voice note, then record what you can do now that you could not do in Week 1. Name three things and give one example of each.", "review": true, "units": [], "q": [{"k": "gap", "p": "Use _____ for orders.", "o": ["closed-loop communication", "plagiarism", "sequence", "citation"], "hint": ""}, {"k": "def", "p": "annoyed because something is not working", "o": ["APA format", "learning objective", "submit", "frustrated"]}, {"k": "gap", "p": "Was there any _____?", "o": ["standardized patient", "loss of consciousness", "academic integrity", "extension"], "hint": ""}, {"k": "def", "p": "dealing with a difficult situation", "o": ["time limit", "academic integrity", "scenario", "coping"]}, {"k": "gap", "p": "The fall was _____ by her daughter.", "o": ["plagiarism", "witnessed", "debrief", "extension"], "hint": ""}, {"k": "def", "p": "medicine or care that reduces pain", "o": ["learning objective", "scenario", "pain relief", "extension (2nd meaning)"]}]}], "c1": [{"n": 1, "week": 1, "type": "A", "title": "Lecture signposting", "cando": "follow the structure of a lecture", "hw": "Listen to the teacher's ML1 voice note again and write the outline in 5 lines.", "review": false, "units": [{"n": 28, "title": "Discourse markers"}], "q": [{"k": "gap", "p": "_____, infections fell.", "o": ["consequently", "takeaway", "to illustrate", "furthermore"], "hint": ""}, {"k": "def", "p": "in addition (formal)", "o": ["outline", "furthermore", "consequently", "symbol"]}, {"k": "gap", "p": "Infection control is a _____.", "o": ["Cornell notes", "abbreviation", "symbol", "key concept"], "hint": ""}, {"k": "def", "p": "showing a difference", "o": ["to illustrate", "furthermore", "to sum up", "in contrast"]}, {"k": "gap", "p": "Let me _____ for a moment.", "o": ["emphasize", "digress", "synthesize", "reconstruct"], "hint": ""}, {"k": "def", "p": "a word or phrase that shows where a talk is going", "o": ["signpost", "supporting detail", "abbreviation", "key concept"]}, {"k": "gram", "p": "The test is painless. _____, it takes an hour.", "unit": 28}, {"k": "gram", "p": "_____ the leaflet is short, it is hard to read.", "unit": 28}]}, {"n": 2, "week": 1, "type": "B", "title": "Note-taking from lectures", "cando": "take notes and rebuild the lecture", "hw": "Make Cornell notes on C1 Week 1 in the Vocabulary Book: each word in the cue column, its meaning in the notes column, and a 2-line summary at the bottom.", "review": false, "units": [], "q": [{"k": "gap", "p": "Write key terms in the _____.", "o": ["abbreviation", "key term", "main idea", "cue column"], "hint": ""}, {"k": "def", "p": "a note-taking layout with notes, key words and a summary", "o": ["Cornell notes", "abbreviation", "outline", "main idea"]}, {"k": "gap", "p": "_____ the lecture from your notes.", "o": ["synthesize", "reconstruct", "condense", "emphasize"], "hint": ""}, {"k": "def", "p": "an important word in a subject", "o": ["outline", "key concept", "key term", "cue column"]}, {"k": "gap", "p": "Add one _____.", "o": ["signpost", "key concept", "supporting detail", "cue column"], "hint": ""}, {"k": "def", "p": "a sign that stands for an idea, e.g. ↑ for increase", "o": ["symbol", "key term", "cue column", "abbreviation"]}]}, {"n": 3, "week": 1, "type": "C", "title": "Summarizing and asking in class", "cando": "summarize a lecture and ask academic questions", "hw": "Weekly voice note (60–90 seconds): your own 1-minute mini-lecture with 5 signposts.", "review": false, "units": [], "q": [{"k": "gap", "p": "Could you _____ on that point?", "o": ["reconstruct", "condense", "emphasize", "elaborate"], "hint": ""}, {"k": "def", "p": "a question; to ask", "o": ["cue column", "to illustrate", "to sum up", "query"]}, {"k": "gap", "p": "The _____ is that prevention works.", "o": ["key term", "supporting detail", "takeaway", "key concept"], "hint": ""}, {"k": "def", "p": "to combine ideas from different sources", "o": ["digress", "emphasize", "synthesize", "elaborate"]}]}, {"n": 4, "week": 2, "type": "A", "title": "Academic words in nursing texts", "cando": "use key textbook vocabulary", "hw": "Read RT1 aloud and record it; mark the stressed syllables in the 10 words.", "review": false, "units": [{"n": 34, "title": "Academic grammar: reporting verbs and the passive"}], "q": [{"k": "gap", "p": "Lifestyle _____s can delay onset.", "o": ["intervention", "etiology", "rationale", "original wording"], "hint": "s"}, {"k": "def", "p": "a sign or symptom of a disease", "o": ["quotation", "clinical manifestation", "pathophysiology", "original wording"]}, {"k": "gap", "p": "The _____ is insulin resistance.", "o": ["pathophysiology", "intervention", "complication", "rationale"], "hint": ""}, {"k": "def", "p": "a new problem caused by a disease or treatment", "o": ["intervention", "original wording", "complication", "rationale"]}, {"k": "gap", "p": "An allergy is a _____.", "o": ["quotation", "etiology", "original wording", "contraindication"], "hint": ""}, {"k": "def", "p": "based on good research", "o": ["cite", "outcome", "evidence-based", "original wording"]}]}, {"n": 5, "week": 2, "type": "B", "title": "Medical word building", "cando": "decode unfamiliar medical terms", "hw": "Make 20 word-part flashcards and record 10 terms with their meanings.", "review": false, "units": [], "q": [{"k": "def", "p": "fast", "o": ["hyper-", "brady-", "tachy-", "hypo-"]}, {"k": "def", "p": "pain", "o": ["-itis", "-ectomy", "-emia", "-algia"]}, {"k": "def", "p": "below or less than normal", "o": ["brady-", "tachy-", "hypo-", "hyper-"]}, {"k": "def", "p": "surgical removal", "o": ["-algia", "-ostomy", "-ectomy", "-emia"]}, {"k": "def", "p": "inflammation", "o": ["-algia", "-ectomy", "-itis", "-ostomy"]}, {"k": "def", "p": "above or more than normal", "o": ["brady-", "hyper-", "tachy-", "hypo-"]}]}, {"n": 6, "week": 2, "type": "C", "title": "Paraphrase and summary", "cando": "summarize a text in my own words", "hw": "Weekly voice note (60–90 seconds): one fact told to a doctor, a patient, a family member, and in Uzbek.", "review": false, "units": [{"n": 34, "title": "Academic grammar: reporting verbs and the passive"}], "q": [{"k": "gap", "p": "_____ every source you use.", "o": ["-algia", "cite", "risk factor", "outcome"], "hint": ""}, {"k": "def", "p": "to say the same meaning in different words", "o": ["paraphrase", "contraindication", "-itis", "evidence-based"]}, {"k": "gap", "p": "Use a _____ only when the wording matters.", "o": ["quotation", "contraindication", "etiology", "outcome"], "hint": ""}, {"k": "def", "p": "the exact words used by the author", "o": ["original wording", "etiology", "contraindication", "intervention"]}]}, {"n": 7, "week": 3, "type": "A", "title": "Case presentation structure", "cando": "order a case presentation", "hw": "Record the CP2 presentation (2 minutes).", "review": false, "units": [{"n": 29, "title": "Nominalization and compact clinical style"}, {"n": 30, "title": "-ing and -ed forms; reduced clauses"}], "q": [{"k": "gap", "p": "The _____ is blood tests and review.", "o": ["plan", "review of systems", "pertinent positive", "past medical history"], "hint": ""}, {"k": "def", "p": "the story of the current problem", "o": ["pertinent positive", "history of present illness (HPI)", "plan", "review of systems"]}, {"k": "gap", "p": "_____ was otherwise negative.", "o": ["review of systems", "pertinent positive", "findings", "identifying data"], "hint": ""}, {"k": "def", "p": "earlier illnesses and treatments", "o": ["past medical history (PMH)", "identifying data", "case presentation", "clarifying question"]}, {"k": "gap", "p": "The plan, _____, is an X-ray.", "o": ["x-day history", "as documented", "onset of", "in summary"], "hint": ""}, {"k": "def", "p": "name, age, sex and other basic facts", "o": ["identifying data", "pertinent positive", "review of systems", "findings"]}, {"k": "gram", "p": "Compress: The patient is 47 years old.", "unit": 29}, {"k": "gram", "p": "She stopped _____ (smoke) last year.", "unit": 30}]}, {"n": 8, "week": 3, "type": "B", "title": "Concise clinical language", "cando": "speak in compact clinical style", "hw": "Write the 120-word CP2 case summary.", "review": false, "units": [{"n": 29, "title": "Nominalization and compact clinical style"}], "q": [{"k": "gap", "p": "Exam _____ wheeze.", "o": ["significant for", "notable for", "otherwise well", "associated with"], "hint": ""}, {"k": "def", "p": "happening together with", "o": ["otherwise well", "notable for", "associated with", "presents with"]}, {"k": "def", "p": "a problem that has lasted a number of days", "o": ["otherwise well", "x-day history", "associated with", "as documented"]}, {"k": "def", "p": "getting worse", "o": ["worsening", "ongoing", "notable for", "unremarkable"]}, {"k": "gap", "p": "She has _____ back pain.", "o": ["worsening", "unremarkable", "defer", "ongoing"], "hint": ""}, {"k": "def", "p": "healthy apart from the stated problem", "o": ["as documented", "presents with", "onset of", "otherwise well"]}, {"k": "gram", "p": "Compress: The patient is 47 years old.", "unit": 29}]}, {"n": 9, "week": 3, "type": "C", "title": "Presenting a case", "cando": "present a 3-minute case and answer questions", "hw": "Weekly voice note (60–90 seconds): a 3-minute case presentation.", "review": false, "units": [], "q": [{"k": "gap", "p": "The _____ asked a question.", "o": ["attending physician", "findings", "pertinent positive", "clarifying question"], "hint": ""}, {"k": "def", "p": "a question to make something clearer", "o": ["clarifying question", "pertinent positive", "case presentation", "attending physician"]}, {"k": "gap", "p": "_____, she is stable.", "o": ["as documented", "otherwise well", "presents with", "in summary"], "hint": ""}, {"k": "def", "p": "to leave a decision to someone else", "o": ["pertinent positive", "defer", "presents with", "notable for"]}]}, {"n": 10, "week": 4, "type": "A", "title": "Chronic illness and polypharmacy", "cando": "discuss complex long-term conditions", "hw": "Record a description of CI1 in complex noun phrases.", "review": false, "units": [], "q": [{"k": "gap", "p": "_____ improved with a pill box.", "o": ["adherence", "multimorbidity", "routine", "transport"], "hint": ""}, {"k": "def", "p": "another illness a patient has at the same time", "o": ["comorbidity", "multimorbidity", "motivation", "transport"]}, {"k": "gap", "p": "He has _____ in his feet.", "o": ["neuropathy", "chronic disease", "motivation", "comorbidity"], "hint": ""}, {"k": "def", "p": "taking many medicines at once", "o": ["readiness", "polypharmacy", "retinopathy", "multimorbidity"]}, {"k": "gap", "p": "_____ can affect vision.", "o": ["motivation", "social support", "barrier", "retinopathy"], "hint": ""}, {"k": "def", "p": "having two or more long-term conditions", "o": ["affordability", "multimorbidity", "glycemic control", "foot care"]}]}, {"n": 11, "week": 4, "type": "B", "title": "Lifestyle, barriers and motivation", "cando": "ask about barriers without judging", "hw": "Record 5 non-judgmental barrier questions.", "review": false, "units": [{"n": 32, "title": "Tentative and diplomatic language"}], "q": [{"k": "gap", "p": "_____ about change is normal.", "o": ["neuropathy", "self-management", "ambivalence", "social support"], "hint": ""}, {"k": "def", "p": "not criticizing or blaming", "o": ["salient", "non-judgmental", "glycemic control", "overarching"]}, {"k": "gap", "p": "She has good _____.", "o": ["chronic disease", "multimorbidity", "transport", "social support"], "hint": ""}, {"k": "def", "p": "how prepared someone is to change", "o": ["collateral history", "readiness", "chronic disease", "social support"]}, {"k": "gap", "p": "Cost is the main _____.", "o": ["barrier", "collateral history", "routine", "polypharmacy"], "hint": ""}, {"k": "def", "p": "a way of traveling somewhere", "o": ["transport", "retinopathy", "chronic disease", "ambivalence"]}]}, {"n": 12, "week": 4, "type": "C", "title": "The complex history", "cando": "run a 10-minute history and prioritize", "hw": "Weekly voice note (60–90 seconds): your prioritized summary of a complex case.", "review": false, "units": [{"n": 31, "title": "Cleft sentences and emphasis"}], "q": [{"k": "gap", "p": "The _____ problem is cost.", "o": ["salient", "collateral history", "overarching", "non-judgmental"], "hint": ""}, {"k": "def", "p": "to put things in order of importance", "o": ["ambivalence", "retinopathy", "prioritize", "chronic disease"]}, {"k": "gap", "p": "Give only the _____ points.", "o": ["non-judgmental", "chronic disease", "overarching", "salient"], "hint": ""}, {"k": "def", "p": "information from family or carers", "o": ["adherence", "collateral history", "readiness", "affordability"]}]}, {"n": 13, "week": 5, "type": "A", "title": "Plain language", "cando": "turn jargon into plain English", "hw": "Write the LF1 plain-language version (30–50 words).", "review": false, "units": [], "q": [{"k": "gap", "p": "A common _____ is that insulin causes blindness.", "o": ["misconception", "glucose tablets", "sharps container", "health literacy"], "hint": ""}, {"k": "def", "p": "to give someone the confidence and ability to act", "o": ["empower", "reinforce", "simplify", "rotate"]}, {"k": "gap", "p": "_____ the instructions.", "o": ["reinforce", "simplify", "empower", "rotate"], "hint": ""}, {"k": "def", "p": "a common word with the same meaning as a technical one", "o": ["glucose tablets", "health literacy", "everyday equivalent", "sharps container"]}, {"k": "gap", "p": "Use a _____ for the injection sites.", "o": ["regimen", "return demonstration", "everyday equivalent", "visual aid"], "hint": ""}, {"k": "def", "p": "the ability to find, understand and use health information", "o": ["health literacy", "jargon", "injection site", "glucose tablets"]}]}, {"n": 14, "week": 5, "type": "B", "title": "Chunk and check", "cando": "teach a complex routine with teach-back", "hw": "Record the LF2 teaching (3 minutes).", "review": false, "units": [], "q": [{"k": "gap", "p": "Ask for a _____.", "o": ["glucose tablets", "visual aid", "storage", "return demonstration"], "hint": ""}, {"k": "def", "p": "the place on the body where an injection is given", "o": ["sharps container", "injection site", "return demonstration", "everyday equivalent"]}, {"k": "gap", "p": "_____ the teaching at discharge.", "o": ["simplify", "empower", "rotate", "reinforce"], "hint": ""}, {"k": "def", "p": "how and where something is kept", "o": ["everyday equivalent", "storage", "regimen", "glucose tablets"]}, {"k": "gap", "p": "Put the needle in the _____.", "o": ["everyday equivalent", "briefing", "jargon", "sharps container"], "hint": ""}, {"k": "def", "p": "checking the feet for cuts, color changes or sores", "o": ["pacing", "foot inspection", "return demonstration", "cultural broker"]}]}, {"n": 15, "week": 5, "type": "C", "title": "Teaching through an interpreter", "cando": "teach a patient through an interpreter", "hw": "Weekly voice note (60–90 seconds): your plain-language version, then an interpreter briefing.", "review": false, "units": [], "q": [{"k": "gap", "p": "Use _____ with the patient.", "o": ["health literacy", "first-person address", "everyday equivalent", "cultural broker"], "hint": ""}, {"k": "def", "p": "someone who explains cultural meaning between two sides", "o": ["foot inspection", "cultural broker", "visual aid", "sharps container"]}, {"k": "gap", "p": "Good _____ helps the interpreter.", "o": ["first-person address", "injection site", "regimen", "pacing"], "hint": ""}, {"k": "def", "p": "a short meeting to prepare someone before a task", "o": ["everyday equivalent", "numeracy", "plain language", "briefing"]}]}, {"n": 16, "week": 6, "type": "A", "title": "Consent and patient rights", "cando": "explain consent and confidentiality", "hw": "Record the CF1 plain explanation.", "review": false, "units": [], "q": [{"k": "gap", "p": "Consent must be _____.", "o": ["advance directive", "confidentiality", "voluntary", "autonomy"], "hint": ""}, {"k": "def", "p": "to take back or stop", "o": ["beneficence", "withdraw", "justify", "concede"]}, {"k": "gap", "p": "She has an _____.", "o": ["autonomy", "counter-argument", "advance directive", "dilemma"], "hint": ""}, {"k": "def", "p": "the US law that protects patient health information", "o": ["non-maleficence", "HIPAA", "beneficence", "justify"]}, {"k": "gap", "p": "_____ protects patients.", "o": ["capacity", "stance", "health care proxy", "confidentiality"], "hint": ""}, {"k": "def", "p": "the mental ability to make a decision", "o": ["confidentiality", "capacity", "cultural norms", "beneficence"]}]}, {"n": 17, "week": 6, "type": "B", "title": "Ethics seminar", "cando": "argue politely in a seminar", "hw": "Write the 150-word position paragraph.", "review": false, "units": [{"n": 28, "title": "Discourse markers"}, {"n": 33, "title": "Mixed and formal conditionals"}], "q": [{"k": "gap", "p": "What's your _____ on this?", "o": ["dilemma", "beneficence", "stance", "capacity"], "hint": ""}, {"k": "def", "p": "the duty to do good for the patient", "o": ["informed consent", "beneficence", "confidentiality", "advance directive"]}, {"k": "gap", "p": "Consider the _____.", "o": ["dilemma", "confidentiality", "counter-argument", "autonomy"], "hint": ""}, {"k": "def", "p": "the usual beliefs and behavior of a group", "o": ["dilemma", "justice", "cultural norms", "informed consent"]}, {"k": "gap", "p": "_____ your decision.", "o": ["withdraw", "concede", "justify", "capacity"], "hint": ""}, {"k": "def", "p": "the duty to do no harm", "o": ["non-maleficence", "advance directive", "justice", "confidentiality"]}, {"k": "gram", "p": "The test is painless. _____, it takes an hour.", "unit": 28}, {"k": "gram", "p": "_____ the leaflet is short, it is hard to read.", "unit": 28}]}, {"n": 18, "week": 6, "type": "C", "title": "Midpoint check", "cando": "present, explain and discuss on my own", "hw": "Weekly voice note (60–90 seconds): your seminar contribution, improved.", "review": true, "units": [], "q": [{"k": "gap", "p": "She gave a 3-minute _____.", "o": ["advance directive", "capacity", "beneficence", "case presentation"], "hint": ""}, {"k": "def", "p": "the duty to do good for the patient", "o": ["informed consent", "dilemma", "non-maleficence", "beneficence"]}, {"k": "gap", "p": "\"Firstly\" is a _____.", "o": ["autonomy", "non-maleficence", "confidentiality", "signpost"], "hint": ""}, {"k": "def", "p": "a condition of the blood", "o": ["withdraw", "autonomy", "non-maleficence", "-emia"]}, {"k": "gap", "p": "_____ the lecture into five lines.", "o": ["justify", "concede", "condense", "withdraw"], "hint": ""}, {"k": "def", "p": "to combine ideas from different sources", "o": ["justify", "synthesize", "withdraw", "concede"]}]}, {"n": 19, "week": 7, "type": "A", "title": "The language of empathy", "cando": "use all five NURSE statements", "hw": "Record 5 NURSE responses to DN-A.", "review": false, "units": [], "q": [{"k": "gap", "p": "Don't take away _____.", "o": ["hope", "uncertainty", "reflective listening", "grief"], "hint": ""}, {"k": "def", "p": "to ask more to understand better", "o": ["acknowledge (revision)", "absorb", "explore", "legitimize"]}, {"k": "gap", "p": "This is _____ news.", "o": ["compassionate", "understanding", "uncertainty", "distressing"], "hint": ""}, {"k": "def", "p": "staying with someone and giving full attention", "o": ["presence", "therapeutic silence", "self-care", "chaplain"]}, {"k": "gap", "p": "_____ her anger.", "o": ["legitimize", "absorb", "acknowledge", "explore"], "hint": ""}, {"k": "def", "p": "deep sadness, especially after a loss", "o": ["hope", "family meeting", "grief", "presence"]}]}, {"n": 20, "week": 7, "type": "B", "title": "After difficult news", "cando": "support a patient and family", "hw": "Record the response to Am I going to die? and one preference question.", "review": false, "units": [], "q": [{"k": "gap", "p": "Living with _____ is hard.", "o": ["chaplain", "decision-maker", "presence", "uncertainty"], "hint": ""}, {"k": "def", "p": "care that focuses on comfort and quality of life", "o": ["hope", "uncertainty", "chaplain", "palliative care"]}, {"k": "gap", "p": "Our aim is _____.", "o": ["empathic statement", "acknowledge", "self-care", "comfort"], "hint": ""}, {"k": "def", "p": "the person who makes the final choice", "o": ["therapeutic silence", "decision-maker", "empathic statement", "self-care"]}, {"k": "gap", "p": "Would you like _____?", "o": ["hope", "therapeutic silence", "understanding", "spiritual care"], "hint": ""}, {"k": "def", "p": "a religious or spiritual adviser in a hospital", "o": ["grief", "empathic statement", "chaplain", "palliative care"]}]}, {"n": 21, "week": 7, "type": "C", "title": "A supportive conversation", "cando": "find a patient's real concern", "hw": "Weekly voice note (60–90 seconds): a NURSE-based response, then a handoff.", "review": false, "units": [], "q": [{"k": "gap", "p": "Use _____: \"So you feel…\"", "o": ["grief", "spiritual care", "hope", "reflective listening"], "hint": ""}, {"k": "def", "p": "a pause used on purpose to help the patient speak", "o": ["spiritual care", "self-care", "uncertainty", "therapeutic silence"]}, {"k": "gap", "p": "_____ prevents burnout.", "o": ["uncertainty", "empathic statement", "self-care", "hope"], "hint": ""}, {"k": "def", "p": "showing care and kindness for someone's suffering", "o": ["distressing", "compassionate", "hope", "spiritual care"]}]}, {"n": 22, "week": 8, "type": "A", "title": "Complaints and apologies", "cando": "apologize without blaming anyone", "hw": "Record responses to C1 and C2.", "review": false, "units": [{"n": 32, "title": "Tentative and diplomatic language"}], "q": [{"k": "gap", "p": "Don't argue about _____.", "o": ["personal space", "accountability", "fault", "service recovery"], "hint": ""}, {"k": "def", "p": "actions to fix a bad experience for a patient", "o": ["service recovery", "complaint", "grievance", "accountability"]}, {"k": "gap", "p": "I'm sorry for the _____.", "o": ["factual account", "safe distance", "personal space", "inconvenience"], "hint": ""}, {"k": "def", "p": "the hospital team that handles feedback and complaints", "o": ["service recovery", "safe distance", "patient relations", "accountability"]}, {"k": "gap", "p": "We take _____ for the delay.", "o": ["grievance", "accountability", "patient relations", "follow-up action"], "hint": ""}, {"k": "def", "p": "what someone believes will happen", "o": ["expectation", "safe distance", "raised voice", "fault"]}]}, {"n": 23, "week": 8, "type": "B", "title": "De-escalation", "cando": "calm an angry relative and stay safe", "hw": "Record the AR1 de-escalation.", "review": false, "units": [], "q": [{"k": "gap", "p": "Respect _____.", "o": ["inconvenience", "grievance", "raised voice", "personal space"], "hint": ""}, {"k": "def", "p": "speaking loudly, often in anger", "o": ["grievance", "factual account", "raised voice", "patient relations"]}, {"k": "gap", "p": "Keep a _____.", "o": ["safe distance", "factual account", "accountability", "raised voice"], "hint": ""}, {"k": "def", "p": "the staff who keep people safe in a hospital", "o": ["service recovery", "expectation", "security", "personal space"]}, {"k": "gap", "p": "Keep open _____.", "o": ["service recovery", "patient relations", "body language", "safe distance"], "hint": ""}, {"k": "def", "p": "clearly stating what behavior is acceptable", "o": ["limit-setting", "body language", "follow-up action", "fault"]}]}, {"n": 24, "week": 8, "type": "C", "title": "Handling a complaint", "cando": "handle a complaint and write it up", "hw": "Weekly voice note (60–90 seconds): a complaint conversation.", "review": false, "units": [], "q": [{"k": "gap", "p": "Write in _____ order.", "o": ["safe distance", "threatening", "sincere", "chronological"], "hint": ""}, {"k": "def", "p": "what will be done next", "o": ["service recovery", "fault", "limit-setting", "follow-up action"]}, {"k": "gap", "p": "Give a _____.", "o": ["personal space", "factual account", "raised voice", "follow-up action"], "hint": ""}, {"k": "def", "p": "in exactly the same words", "o": ["verbatim", "fault", "safe distance", "body language"]}]}, {"n": 25, "week": 9, "type": "A", "title": "Ward rounds", "cando": "update the team and suggest tactfully", "hw": "Record the RN1 update and 2 suggestions.", "review": false, "units": [{"n": 32, "title": "Tentative and diplomatic language"}], "q": [{"k": "gap", "p": "Any _____?", "o": ["overnight events", "consensus", "case manager", "action point"], "hint": ""}, {"k": "def", "p": "ideas or information someone gives", "o": ["input", "consensus", "case manager", "near miss"]}, {"k": "gap", "p": "_____ start at 9 a.m.", "o": ["dietitian", "rounds", "action point", "social worker"], "hint": ""}, {"k": "def", "p": "careful not to upset or offend", "o": ["overnight events", "assertive", "physiotherapist", "tactful"]}, {"k": "gap", "p": "The _____ is planning discharge.", "o": ["rounds", "input", "case manager", "plan of care"], "hint": ""}, {"k": "def", "p": "a professional who helps with home, money and family problems", "o": ["overnight events", "plan of care", "social worker", "action point"]}]}, {"n": 26, "week": 9, "type": "B", "title": "Read-back and speaking up", "cando": "read back orders and use CUS", "hw": "Record the 3 read-backs and the CUS statement.", "review": false, "units": [], "q": [{"k": "gap", "p": "_____ can stop people speaking up.", "o": ["near miss", "overnight events", "verbal order", "hierarchy"], "hint": ""}, {"k": "def", "p": "an instruction for treatment given by phone", "o": ["hierarchy", "multidisciplinary team", "verbal order", "telephone order"]}, {"k": "gap", "p": "Report the _____.", "o": ["dietitian", "near miss", "input", "consensus"], "hint": ""}, {"k": "def", "p": "Concerned, Uncomfortable, Safety issue: words to speak up", "o": ["two-challenge rule", "speak up", "CUS", "case manager"]}, {"k": "gap", "p": "Follow the _____.", "o": ["two-challenge rule", "hierarchy", "input", "plan of care"], "hint": ""}, {"k": "def", "p": "to say clearly what worries you", "o": ["speak up", "assertive", "hierarchy", "compromise"]}]}, {"n": 27, "week": 9, "type": "C", "title": "Care conference", "cando": "give the nursing view and summarize", "hw": "Weekly voice note (60–90 seconds): a care-conference summary.", "review": false, "units": [], "q": [{"k": "gap", "p": "Each _____ has an owner.", "o": ["action point", "rounds", "safety culture", "near miss"], "hint": ""}, {"k": "def", "p": "a list of topics for a meeting", "o": ["near miss", "multidisciplinary team", "safety culture", "agenda"]}, {"k": "gap", "p": "Let's find a _____.", "o": ["social worker", "compromise", "verbal order", "multidisciplinary team"], "hint": ""}, {"k": "def", "p": "general agreement", "o": ["overnight events", "consensus", "action point", "verbal order"]}]}, {"n": 28, "week": 10, "type": "A", "title": "Nursing care plans", "cando": "write a care-plan entry", "hw": "Write one complete care-plan entry for case CI3.", "review": false, "units": [], "q": [{"k": "gap", "p": "_____: walk alone by discharge.", "o": ["long-term goal", "nursing diagnosis", "just culture", "occurrence"], "hint": ""}, {"k": "def", "p": "an action a nurse takes to reach a goal", "o": ["nursing intervention", "nursing diagnosis", "long-term goal", "just culture"]}, {"k": "gap", "p": "Pain _____ surgery.", "o": ["as evidenced by", "in hindsight", "related to", "on reflection"], "hint": ""}, {"k": "def", "p": "a nurse's statement of a patient's health problem or need", "o": ["no-harm event", "root cause", "Gibbs cycle", "nursing diagnosis"]}, {"k": "gap", "p": "Use a _____ diagnosis.", "o": ["NANDA-I", "just culture", "nursing diagnosis", "as evidenced by"], "hint": ""}, {"k": "def", "p": "an aim to reach in hours or days", "o": ["witness statement", "Gibbs cycle", "short-term goal", "nursing intervention"]}]}, {"n": 29, "week": 10, "type": "B", "title": "Incident reports", "cando": "write an objective report", "hw": "Rewrite the flawed report correctly.", "review": false, "units": [{"n": 34, "title": "Academic grammar: reporting verbs and the passive"}], "q": [{"k": "gap", "p": "It was an _____ fall.", "o": ["time-bound", "measurable", "unwitnessed", "evaluation"], "hint": ""}, {"k": "def", "p": "something that helped cause an event", "o": ["harm", "nursing diagnosis", "contributing factor", "short-term goal"]}, {"k": "gap", "p": "Complete an _____ today.", "o": ["incident report", "learning point", "root cause", "harm"], "hint": ""}, {"k": "def", "p": "an event that happened", "o": ["learning point", "occurrence", "incident report", "no-harm event"]}, {"k": "gap", "p": "Find the _____.", "o": ["harm", "learning point", "just culture", "root cause"], "hint": ""}, {"k": "def", "p": "a system that learns from errors instead of blaming people", "o": ["short-term goal", "just culture", "evaluation", "root cause"]}]}, {"n": 30, "week": 10, "type": "C", "title": "Reflective writing", "cando": "write a 250-word reflection", "hw": "Weekly voice note (60–90 seconds): the oral version of your reflection.", "review": false, "units": [{"n": 33, "title": "Mixed and formal conditionals"}], "q": [{"k": "gap", "p": "_____, I should have asked sooner.", "o": ["on reflection", "as evidenced by", "in hindsight", "related to"], "hint": ""}, {"k": "def", "p": "a six-stage model for writing a reflection", "o": ["nursing intervention", "Gibbs cycle", "no-harm event", "learning point"]}, {"k": "gap", "p": "My main _____ is to read back orders.", "o": ["learning point", "long-term goal", "nursing intervention", "no-harm event"], "hint": ""}, {"k": "def", "p": "looking back after the event", "o": ["as evidenced by", "related to", "in hindsight", "on reflection"]}, {"k": "gram", "p": "Bring water _____ the wait is long.", "unit": 33}, {"k": "gram", "p": "_____ you have any questions, please call.", "unit": 33}]}, {"n": 31, "week": 11, "type": "A", "title": "The interpreter's role", "cando": "follow interpreter ethics", "hw": "Record the 3 Uzbek Bridge lines and the reverse line.", "review": false, "units": [], "q": [{"k": "gap", "p": "Keep your _____.", "o": ["impartiality", "retention", "substitution", "pre-session"], "hint": ""}, {"k": "def", "p": "being open about what you are doing", "o": ["transparency", "substitution", "pre-session", "intervention"]}, {"k": "gap", "p": "Do a _____ of the form.", "o": ["retention", "equivalence", "accuracy check", "sight translation"], "hint": ""}, {"k": "def", "p": "where people sit or stand during an encounter", "o": ["distortion", "positioning", "omission", "ad hoc interpreter"]}, {"k": "gap", "p": "Interpreting for a relative is a _____.", "o": ["conflict of interest", "accuracy check", "retention", "completeness"], "hint": ""}, {"k": "def", "p": "when the interpreter speaks for themself to fix a problem", "o": ["idiom", "addition", "intervention", "sight translation"]}]}, {"n": 32, "week": 11, "type": "B", "title": "Consecutive and sight translation", "cando": "interpret long turns and forms", "hw": "Write an Uzbek translation of LF2.", "review": false, "units": [], "q": [{"k": "gap", "p": "\"Feeling blue\" is an _____.", "o": ["idiom", "completeness", "accuracy check", "transparency"], "hint": ""}, {"k": "def", "p": "leaving something out", "o": ["completeness", "idiom", "consecutive interpreting", "omission"]}, {"k": "gap", "p": "Use symbols in your _____.", "o": ["sight translation", "positioning", "accuracy", "interpreter's notes"], "hint": ""}, {"k": "def", "p": "replacing a word with a different meaning", "o": ["three-way encounter", "transparency", "completeness", "substitution"]}, {"k": "gap", "p": "Notes help _____.", "o": ["consecutive interpreting", "retention", "accuracy", "pre-session"], "hint": ""}, {"k": "def", "p": "adding something that was not said", "o": ["impartiality", "consecutive interpreting", "equivalence", "addition"]}]}, {"n": 33, "week": 11, "type": "C", "title": "The interpreted encounter", "cando": "interpret a full encounter", "hw": "Weekly voice note (60–90 seconds): your pre-session introduction plus 2 interpreted lines.", "review": false, "units": [], "q": [{"k": "gap", "p": "Use the _____ to learn the purpose.", "o": ["completeness", "addition", "substitution", "pre-session"], "hint": ""}, {"k": "def", "p": "confirming that a key point was understood correctly", "o": ["accuracy check", "interpreter's notes", "pre-session", "segment"]}, {"k": "gap", "p": "Manage the _____.", "o": ["omission", "positioning", "accuracy check", "three-way encounter"], "hint": ""}, {"k": "def", "p": "a short meeting with staff after interpreting", "o": ["segment", "idiom", "three-way encounter", "post-session"]}]}, {"n": 34, "week": 12, "type": "A", "title": "Exam question language", "cando": "understand exam-style questions", "hw": "Paraphrase stems ST11–ST20 and choose an answer (Student Edition, Cards and texts · Week 12).", "review": false, "units": [{"n": 27, "title": "Other future forms"}], "q": [{"k": "gap", "p": "All are signs of infection _____…", "o": ["further teaching is needed", "examiner", "most appropriate", "except"], "hint": ""}, {"k": "def", "p": "the most important or urgent thing", "o": ["initial action", "candidate", "global score", "priority (revision)"]}, {"k": "gap", "p": "Which statement shows _____?", "o": ["select all that apply", "most appropriate", "further teaching is needed", "indicates understanding"], "hint": ""}, {"k": "def", "p": "a wrong answer that looks possible", "o": ["initial action", "global score", "distractor", "candidate"]}, {"k": "gap", "p": "The _____ is to check the airway.", "o": ["global score", "station", "initial action", "priority"], "hint": ""}, {"k": "def", "p": "shows the patient has understood", "o": ["select all that apply", "further teaching is needed", "indicates understanding", "most appropriate"]}, {"k": "gram", "p": "By 2028 she _____ (graduate).", "unit": 27}, {"k": "gram", "p": "The ambulance _____ (about / arrive).", "unit": 27}]}, {"n": 35, "week": 12, "type": "B", "title": "OSCE rehearsal", "cando": "work to station instructions and time", "hw": "Review all recordings; practice your final introduction.", "review": false, "units": [], "q": [{"k": "gap", "p": "_____ 3 is patient teaching.", "o": ["option", "priority", "global score", "station"], "hint": ""}, {"k": "def", "p": "the examiner's overall mark for performance", "o": ["global score", "candidate", "option", "reading time"]}, {"k": "gap", "p": "_____s have 8 minutes.", "o": ["option", "station", "candidate", "rotation"], "hint": "s"}, {"k": "def", "p": "with a fixed time limit", "o": ["timed", "initial action", "further teaching is needed", "reading time"]}, {"k": "gap", "p": "The examiner may give a _____.", "o": ["mark scheme", "reading time", "prompt", "examiner"], "hint": ""}, {"k": "def", "p": "time to read the task before starting", "o": ["mark scheme", "priority (revision)", "reading time", "candidate"]}]}, {"n": 36, "week": 12, "type": "C", "title": "Final OSCE", "cando": "complete five timed stations", "hw": "Final voice note (90 seconds): listen to your Week 1 voice note, then record what you can do now that you could not do in Week 1. Name three things and give one example of each.", "review": true, "units": [], "q": [{"k": "gap", "p": "Record threats _____.", "o": ["verbatim", "global score", "distractor", "timed"], "hint": ""}, {"k": "def", "p": "to make a tense situation calmer", "o": ["option", "indicates understanding", "stem", "de-escalate"]}, {"k": "gap", "p": "The _____ will walk with him.", "o": ["stem", "station", "global score", "physiotherapist"], "hint": ""}, {"k": "def", "p": "the person taking the exam", "o": ["station", "candidate", "prompt", "examiner"]}, {"k": "gap", "p": "The _____ is arranging support.", "o": ["distractor", "priority", "station", "social worker"], "hint": ""}, {"k": "def", "p": "the examiner's overall mark for performance", "o": ["global score", "distractor", "mark scheme", "initial action"]}]}]};
const KEYS = {"b1": {"1": [3, 2, 2, 0, 1, 2, ["an"], ["an"]], "2": [0, 2, 2, 1, 3, 1, ["an"], ["The"]], "3": [1, 2, 3, 3, ["fif-TEEN"], ["thirty-eight point two degrees"]], "4": [3, 0, 2, 0, 1, 0, ["injuries"], ["knees"]], "5": [3, 3, 1, 2, 2, 0, ["knees"], ["diagnoses"]], "6": [2, 2, 2, 1], "7": [1, 0, 0, 3, 1, 3, ["Are"], ["isn't", "is not"]], "8": [1, 3, 0, 1, 2, 1, ["Where is the pain?"]], "9": [1, 2, 3, 0, ["broke"], ["began"]], "10": [1, 1, 1, 3, 2, 1, ["had"], ["has"]], "11": [2, 1, 3, 0, 2, 3, ["didn't sleep"], ["broke"]], "12": [0, 1, 1, 3], "13": [1, 1, 0, 3, 0, 0, ["fif-TEEN"], ["thirty-eight point two degrees"]], "14": [0, 3, 3, 1, 3, 0, ["thirty-eight point two degrees"], ["fif-TEEN"]], "15": [2, 0, 0, 1, ["by"], ["worse"]], "16": [3, 2, 3, 2, 3, 1, ["is sleeping"], ["isn't breathing"]], "17": [1, 3, 2, 1, 0, 0, ["isn't breathing"], ["understand"]], "18": [0, 2, 0, 3, 3, 3], "19": [0, 1, 3, 3, 0, 2, ["a few", "some"], ["a little"]], "20": [1, 0, 0, 3, 3, 0, ["didn't sleep"], ["broke"]], "21": [0, 3, 3, 3, ["filter"], ["has"]], "22": [0, 1, 0, 1, 1, 3, ["couldn't"], ["mustn't", "can't"]], "23": [1, 1, 1, 2, 0, 1, ["in"], ["weren't"]], "24": [3, 3, 0, 2, ["Where is the pain?"]], "25": [2, 3, 3, 1, 3, 1], "26": [0, 1, 3, 2, 2, 2], "27": [3, 1, 1, 0, ["come"], ["'ll help"]], "28": [0, 3, 1, 3, 1, 2, ["couldn't"], ["mustn't", "can't"]], "29": [0, 3, 2, 1, 3, 0, ["'re meeting"], ["come"]], "30": [0, 1, 3, 2], "31": [2, 3, 2, 0, 0, 2], "32": [0, 2, 2, 3, 0, 0], "33": [3, 1, 1, 3], "34": [1, 3, 3, 0, 3, 2, ["Where is the pain?"]], "35": [1, 1, 0, 1, 2, 0, ["had"], ["boils"]], "36": [1, 3, 2, 2, 2, 2]}, "b2": {"1": [3, 3, 0, 2, 1, 3], "2": [2, 1, 1, 3, 1, 0, ["have had"], ["has taken"]], "3": [2, 3, 2, 0], "4": [1, 1, 2, 0, 0, 3], "5": [3, 1, 0, 3, 2, 2, ["must"], ["can't"]], "6": [0, 3, 2, 1], "7": [3, 1, 0, 1, 3, 1], "8": [0, 3, 3, 3, 0, 1], "9": [2, 3, 1, 2], "10": [0, 0, 0, 0, 0, 1, ["has been waiting"], ["have had"]], "11": [2, 1, 0, 3, 3, 1], "12": [2, 3, 1, 2], "13": [3, 3, 1, 1, 1, 0, ["feel"], ["had"]], "14": [3, 0, 1, 0, 3, 0, ["most comfortable"], ["by"]], "15": [2, 0, 2, 0, ["may", "might"], ["appears"]], "16": [3, 1, 2, 2, 0, 0], "17": [0, 2, 0, 0, 3, 3], "18": [1, 1, 1, 1], "19": [1, 1, 1, 3, 2, 1, ["wasn't sleeping"]], "20": [3, 3, 1, 0, 2, 3, ["hadn't slept"], ["had been working"]], "21": [3, 2, 0, 1], "22": [3, 0, 2, 3, 3, 2, ["will have graduated"], ["is about to arrive"]], "23": [2, 1, 3, 1, 1, 3], "24": [2, 0, 2, 2, ["boils"], ["feel"]], "25": [1, 3, 2, 3, 2, 3, ["don't you"], ["has she"]], "26": [3, 3, 3, 0, 2, 3], "27": [3, 1, 1, 0], "28": [0, 0, 2, 2, 0, 3, ["appears"], ["must"]], "29": [0, 0, 2, 3, 0, 3], "30": [2, 2, 1, 3], "31": [3, 2, 2, 0, 0, 1], "32": [1, 2, 2, 2, 3, 2], "33": [1, 3, 3, 0], "34": [3, 2, 1, 2, 1, 2], "35": [2, 2, 1, 2, 0, 2], "36": [0, 3, 1, 3, 1, 2]}, "c1": {"1": [0, 1, 3, 3, 1, 0, ["However"], ["Although"]], "2": [3, 0, 1, 2, 2, 0], "3": [3, 3, 2, 2], "4": [0, 1, 0, 2, 3, 2], "5": [2, 3, 2, 2, 2, 1], "6": [1, 0, 0, 0], "7": [0, 1, 0, 0, 1, 0, ["a 47-year-old patient"], ["smoking"]], "8": [0, 2, 1, 0, 3, 3, ["a 47-year-old patient"]], "9": [0, 0, 3, 1], "10": [0, 0, 0, 1, 3, 1], "11": [2, 1, 3, 1, 0, 0], "12": [2, 2, 3, 1], "13": [0, 0, 1, 2, 3, 0], "14": [3, 1, 3, 1, 3, 1], "15": [1, 1, 3, 3], "16": [2, 1, 2, 1, 3, 1], "17": [2, 1, 2, 2, 2, 0, ["However"], ["Although"]], "18": [3, 3, 3, 3, 2, 1], "19": [0, 2, 3, 0, 0, 2], "20": [3, 3, 3, 1, 3, 2], "21": [3, 3, 2, 1], "22": [2, 0, 3, 2, 1, 0], "23": [3, 2, 0, 2, 2, 0], "24": [3, 3, 1, 0], "25": [0, 0, 1, 3, 2, 2], "26": [3, 3, 1, 2, 0, 0], "27": [0, 3, 1, 1], "28": [0, 0, 2, 3, 0, 2], "29": [2, 2, 0, 1, 3, 1], "30": [0, 1, 0, 2, ["in case"], ["Should"]], "31": [0, 0, 3, 1, 0, 2], "32": [0, 3, 3, 3, 1, 3], "33": [3, 0, 3, 3], "34": [3, 3, 2, 2, 2, 2, ["will have graduated"], ["is about to arrive"]], "35": [3, 0, 2, 0, 2, 2], "36": [0, 3, 3, 1, 3, 0]}};

const MAX_FILE = 4.5 * 1024 * 1024;       // per uploaded photo or recording
const MAX_FILES = 12;                     // per homework hand-in
const ID = /^[A-Za-z0-9-]{6,64}$/;

const json = (status, data) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
});
const fail = (status, error) => json(status, { error });
/* grammar answers: compare without case, punctuation or contractions */
const norm = s => ' ' + String(s || '').toLowerCase().replace(/[’‘`]/g, "'")
  .replace(/\bwon't\b/g, 'will not').replace(/\bcan't\b/g, 'can not').replace(/\bcannot\b/g, 'can not').replace(/\bshan't\b/g, 'shall not')
  .replace(/n't\b/g, ' not').replace(/'ll\b/g, ' will').replace(/'re\b/g, ' are').replace(/'ve\b/g, ' have').replace(/'m\b/g, ' am').replace(/'d\b/g, ' would')
  .replace(/[^a-z0-9' -]+/g, ' ').replace(/\s+/g, ' ').trim();
function grade(level, n, answers) {
  const L = (LESSONS[level] || []).find(x => x.n === n), key = KEYS[level] && KEYS[level][n];
  if (!L || !key) return null;
  const given = Array.isArray(answers) ? answers : [];
  const right = key.map((k, i) => Array.isArray(k) ? k.some(a => norm(a) === norm(given[i])) : +given[i] === k);
  return { score: right.filter(Boolean).length, total: key.length, right, key };
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);

async function whoIs(req) {
  const auth = req.headers.get('authorization') || '';
  if (!/^Bearer \S+$/.test(auth)) return null;
  try {
    const res = await fetch(new URL('/.netlify/identity/user', req.url), { headers: { Authorization: auth } });
    if (!res.ok) return null;
    const u = await res.json();
    const roles = ((u.app_metadata && u.app_metadata.roles) || []).map(r => String(r).toLowerCase().trim());
    const boss = roles.includes('admin') || roles.includes('ceo'), manager = roles.includes('manager');
    const staff = boss || manager || roles.includes('teacher');
    return { id: u.id, email: u.email, name: String((u.user_metadata && u.user_metadata.full_name) || '').trim(), roles,
      admin: boss, boss, money: boss || manager, manage: boss || manager, teacher: staff, limited: staff && !boss && !manager,
      level: ['b1', 'b2', 'c1'].find(l => roles.includes(l)) || '' };
  } catch (e) { return null; }
}

/* ---------- CRM: packages, lessons used and left ----------
   A package is bought for a month, or for several months at once (months: 3 = one payment covers
   3 months, the hours are given month by month). A part set to -1 has no limit (e.g. speaking club). Teaching and speaking are counted in hours (lesson length),
   mentoring in sessions. A lesson counts once it is taught, or when the student cancels late or
   does not come ("late"); a lesson cancelled 24h+ before ("cancelled") is not counted.
   Hours left at the end of a paid month carry over to the next month once, then expire. */
const PARTS = ['teach', 'speak', 'mentor'];
const DEFAULT_PACKAGES = [
  { id: 'general', name: 'General English', price: 250, parts: { teach: 8, speak: 2, mentor: 1 } },
  { id: 'medical', name: 'Medical English', price: 300, parts: { teach: 8, speak: 2, mentor: 1 } },
  { id: 'intense', name: 'Medical English Intense', price: 360, parts: { teach: 12, speak: 3, mentor: 2 } },
  { id: 'program-3m', name: '3-Month Program', price: 990, months: 3, parts: { teach: 12, speak: -1, mentor: 1 } },
  { id: 'club', name: 'Speaking Club membership', price: 59.99, parts: { teach: 0, speak: -1, mentor: 0 } },
  { id: 'sat', name: 'SAT Prep', price: 299, parts: { teach: 12, speak: 0, mentor: 0 } },   // 2 English + 1 Math lessons a week
  // add-ons: paid on top of a month's package; their hours are added to that month
  { id: 'extra-lesson', name: 'Add-on: extra lesson', price: 45, addon: true, parts: { teach: 1, speak: 0, mentor: 0 } },
  { id: 'sat-test', name: 'Add-on: SAT practice test + review', price: 49, addon: true, parts: { teach: 1, speak: 0, mentor: 0 } }
];
const ADDED = ['club', 'sat', 'extra-lesson', 'sat-test'];   // packages added after lists were first saved: shown until a list that knows them is saved
const UNL = -1;
/* the student funnel: website applications and leads added by hand */
const STAGES = ['applied', 'reached', 'confirmed', 'trial', 'payinfo', 'paid', 'scheduled', 'lost', 'waitlist', 'access', 'done'];   // trial: trial arranged   // payinfo: payment instructions sent   // done: other questions answered   // access: Speaking Club only (applied, reached, paid, access granted)   // waitlist: waiting for a consultation slot
const OLD_STAGE = { new: 'applied', attempt1: 'applied', attempt2: 'applied', attempt3: 'applied', enrolled: 'scheduled' };
const leadOut = l => l && OLD_STAGE[l.stage] ? { ...l, stage: OLD_STAGE[l.stage], attempts: l.attempts || (+String(l.stage).replace(/\D/g, '') || 0) } : l;
const CLOSED = ['scheduled', 'lost', 'access', 'done'];
const SOURCES = ['website', 'instagram', 'telegram', 'phone', 'referral', 'other'];
const addMonth = (m, i) => { const [y, mo] = m.split('-').map(Number), t = y * 12 + (mo - 1) + i; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
// the next payment date: the same day, n months after the payment was received
const dueAfter = (d, n) => { const x = new Date(d + 'T12:00:00Z'), day = x.getUTCDate(); x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() + n); x.setUTCDate(Math.min(day, new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate())); return x.toISOString().slice(0, 10); };
const lengthOf = P => Math.min(12, Math.max(1, Math.round(+(P && P.months) || 1)));
/* the months each package payment covers: { 'YYYY-MM': { pay, P, i } } */
function coverage(pkgs, payments) {
  const cover = {};
  payments.filter(p => p.pkg).slice().sort((a, b) => a.month.localeCompare(b.month)).forEach(pay => {
    const P = pkgs.find(x => x.id === pay.pkg); if (P && P.addon) return; const n = lengthOf(P);
    for (let i = 0; i < n; i++) { const m = addMonth(pay.month, i); if (!cover[m]) cover[m] = { pay, P, i, n }; }
  });
  return cover;
}
const STATUSES = ['planned', 'taught', 'late', 'cancelled'];
const monthKey = d => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' }).slice(0, 7);
const r2 = n => Math.round(n * 100) / 100;
const counted = l => l.status === 'taught' || l.status === 'late';
const amountOf = l => (l.kind || 'teach') === 'mentor' ? 1 : (l.minutes || 60) / 60;
function balance(pkgs, payments, schedule) {
  const used = {}, cover = coverage(pkgs, payments), months = new Set(Object.keys(cover)), extra = {};
  payments.forEach(pay => { const A = pkgs.find(x => x.id === pay.pkg); if (!A || !A.addon) return; months.add(pay.month); const e = extra[pay.month] || (extra[pay.month] = { teach: 0, speak: 0, mentor: 0, names: [] }); PARTS.forEach(k => { e[k] += Math.max(0, +A.parts[k] || 0); }); e.names.push(A.name); });
  schedule.filter(l => counted(l) && !l.club && !l.trial).forEach(l => { const m = monthKey(l.start); months.add(m); const u = used[m] || (used[m] = { teach: 0, speak: 0, mentor: 0 }); u[l.kind || 'teach'] += amountOf(l); });
  const carry = { teach: 0, speak: 0, mentor: 0 }, out = [];
  [...months].sort().forEach(m => {
    const cv = cover[m], pay = cv && cv.pay, P = cv && cv.P;
    const row = { month: m, pkg: P ? P.id : '', name: P ? P.name : '', status: pay ? pay.status : '', parts: {}, ...(cv && cv.n > 1 ? { part: cv.i + 1, of: cv.n, from: pay.month } : {}), ...(extra[m] ? { addons: extra[m].names } : {}) };
    PARTS.forEach(k => {
      const u = r2((used[m] || {})[k] || 0);
      if (P && +P.parts[k] === UNL) { row.parts[k] = { own: UNL, unl: true, carry: 0, used: u, left: null, over: 0 }; carry[k] = 0; return; }
      const own = (P ? +P.parts[k] || 0 : 0) + ((extra[m] || {})[k] || 0), c = carry[k];
      const fromCarry = Math.min(c, u), fromOwn = u - fromCarry, ownLeft = Math.max(own - fromOwn, 0);
      row.parts[k] = { own, carry: r2(c), used: u, left: r2(ownLeft + c - fromCarry), over: r2(Math.max(fromOwn - own, 0)) };
      carry[k] = r2(ownLeft);
    });
    out.push(row);
  });
  return out.reverse();
}

/* ---------- Speaking club: shared weekly sessions for every student with access ----------
   Times are kept in the club's own time zone (Tashkent); everyone sees them in their own local time.
   Current students (lessons in the last/next 5 weeks, or a package with speaking club this month) join free;
   anyone else needs a paid package that includes speaking club (e.g. the Speaking Club membership).
   Attendance does not use up a student's package hours; the host teacher is counted once per session. */
const CLUB_DEFAULT = { tz: 'America/New_York', minutes: 90, sessions: [{ day: 6, time: '11:00' }, { day: 7, time: '13:00' }], link: '', hosts: [] };
const CLUB_TZS = ['America/New_York', 'Asia/Tashkent'];   // the club's times are set in one of these
const tzOff = (ms, tz) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
};
/* ---------- Mavjuda opa's consultations ----------
   She sets her weekly hours once; Maftuna books a paid, waitlisted lead into one of the free times.
   consult/settings  { tz, minutes, week: {1..7: [[from, to], …]}, off: [YYYY-MM-DD], link }
   consult/b/<id>    one booking;  consult/slot/<startISO>  lock, written only if new, so a time is never taken twice */
const CONSULT_DEFAULT = { tz: 'Asia/Tashkent', minutes: 45, week: { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] }, off: [], link: '' };
const CONSULT_KINDS = ['abroad', 'diploma', 'academy'];
const CONSULT_VIA = ['whatsapp', 'telegram', 'phone', 'link'];
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
const consultClean = S0 => {
  const S = { ...CONSULT_DEFAULT, ...(S0 || {}) };
  const week = {};
  for (let d = 1; d <= 7; d++) week[d] = (Array.isArray(S.week && S.week[d]) ? S.week[d] : []).filter(r => Array.isArray(r) && HM.test(r[0]) && HM.test(r[1]) && r[0] < r[1]).slice(0, 4);
  return { tz: GROUP_TZ.includes(S.tz) ? S.tz : 'Asia/Tashkent', minutes: [30, 45, 60, 90].includes(+S.minutes) ? +S.minutes : 45, week,
    off: (Array.isArray(S.off) ? S.off : []).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)).slice(0, 120), link: /^https:\/\/\S+$/i.test(S.link || '') ? String(S.link).slice(0, 500) : '' };
};
const ymdIn = (ms, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date(ms));
function consultFree(S, taken, now = Date.now()) {          // every start time in the next 21 days, minus booked ones and the next 2 hours
  const out = [];
  for (let k = 0; k <= 21; k++) {
    const date = ymdIn(now + k * 864e5, S.tz);
    if (S.off.includes(date)) continue;
    const wd = ((new Date(date + 'T12:00:00Z').getUTCDay() + 6) % 7) + 1;
    for (const [a, z] of S.week[wd] || []) {
      const end = wallToUtc(date, z, S.tz);
      for (let t = wallToUtc(date, a, S.tz); t + S.minutes * 6e4 <= end; t += S.minutes * 6e4) {
        const iso = new Date(t).toISOString();
        if (t > now + 2 * 36e5 && !taken.has(iso) && !out.includes(iso)) out.push(iso);
      }
    }
  }
  return out.sort();
}
/* ---------- teachers' available times (trials are booked only into these) ----------
   avail/<teacher id>  { tz, week: {1..7: [[from, to], …]}, off: [YYYY-MM-DD] } */
const availClean = A0 => { const c = consultClean({ ...(A0 || {}), minutes: 30 }); return { tz: c.tz, week: c.week, off: c.off }; };
// free starts (every 30 min) where a trial of `minutes` fits inside the teacher's hours and touches none of their lessons
function trialFree(A, busy, minutes, now = Date.now()) {
  const out = [], len = minutes * 6e4;
  for (let k = 0; k <= 21; k++) {
    const date = ymdIn(now + k * 864e5, A.tz);
    if (A.off.includes(date)) continue;
    const wd = ((new Date(date + 'T12:00:00Z').getUTCDay() + 6) % 7) + 1;
    for (const [a, z] of A.week[wd] || []) {
      const end = wallToUtc(date, z, A.tz);
      for (let t = wallToUtc(date, a, A.tz); t + len <= end; t += 30 * 6e4) {
        if (t <= now + 2 * 36e5 || busy.some(([x, y]) => t < y && t + len > x)) continue;
        const iso = new Date(t).toISOString(); if (!out.includes(iso)) out.push(iso);
      }
    }
  }
  return out.sort();
}
/* ---------- email (trial lessons) ----------
   Sent from a Shifo Gmail: Netlify environment variables GMAIL_USER and GMAIL_APP_PASSWORD (a Google app password).
   Without them nothing is sent and the booking says so. Returns 'sent' | 'off' | 'failed'. */
export async function sendMail({ to, subject, text, html, ics }) {
  const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD;
  if (globalThis.__mailer) return globalThis.__mailer({ to, subject, text, html, ics });   // tests
  if (!user || !pass || !to) return 'off';
  try {
    const { default: nodemailer } = await import('nodemailer');
    const tr = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass } });
    await tr.sendMail({ from: `Shifo Life <${user}>`, to, subject, text, html, ...(ics ? { icalEvent: { filename: 'shifo-trial.ics', method: 'PUBLISH', content: ics } } : {}) });
    return 'sent';
  } catch (e) { console.log('mail failed', String(e && e.message || e).slice(0, 200)); return 'failed'; }
}
const escH = x => String(x == null ? '' : x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const whenIn = (iso, tz, loc) => new Intl.DateTimeFormat(loc, { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
const cityOf = tz => ({ 'Asia/Tashkent': 'Tashkent', 'America/New_York': 'New York', 'America/Chicago': 'Chicago', 'America/Los_Angeles': 'Los Angeles' }[tz] || tz);
const icsOf = ({ id, start, minutes, title, link }) => {
  const f = ms => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Shifo Life//Trial//EN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:${id}@shifolife.com`, `DTSTAMP:${f(Date.now())}`,
    `DTSTART:${f(Date.parse(start))}`, `DTEND:${f(Date.parse(start) + minutes * 6e4)}`, `SUMMARY:${title}`, `LOCATION:${link}`, `DESCRIPTION:${title}\\n${link}`, `URL:${link}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
};
const mailBox = (lines, link, btn) => `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#2a1a1f;max-width:520px">${lines.map(l => `<p style="margin:0 0 12px">${l}</p>`).join('')}<p style="margin:18px 0"><a href="${escH(link)}" style="background:#7a1630;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;display:inline-block;font-weight:bold">${btn}</a></p><p style="margin:0;color:#7a6a6f;font-size:13px">${escH(link)}</p><p style="margin:22px 0 0;color:#7a6a6f;font-size:13px">Shifo Life · shifolife.com</p></div>`;
const wallToUtc = (date, time, tz) => { const [y, mo, d] = date.split('-').map(Number), [hh, mm] = time.split(':').map(Number), t0 = Date.UTC(y, mo - 1, d, hh, mm); return t0 - tzOff(t0 - tzOff(t0, tz), tz); };
const WD = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
/* the club's sessions that end after `from`, soonest first */
function clubTimes(club, from, n) {
  const out = [], tz = club.tz || 'Asia/Tashkent', mins = club.minutes || 90;
  for (let k = -1; k < 60 && out.length < n * 3; k++) {
    const ms = from + k * 864e5;
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
    (club.sessions || []).filter(x => x.day === WD[p.weekday]).forEach(x => {
      const [hh, mm] = x.time.split(':').map(Number), t0 = Date.UTC(+p.year, +p.month - 1, +p.day, hh, mm);
      const t = t0 - tzOff(t0 - tzOff(t0, tz), tz);
      if (t + mins * 60000 > from && !out.some(o => o === t)) out.push(t);
    });
  }
  return out.sort((a, b) => a - b).slice(0, n).map(t => ({ start: new Date(t).toISOString(), minutes: mins }));
}
/* group timetable: every start between `from` and `to` for weekly slots [{day 1-7, time 'HH:MM', minutes}] in a time zone */
function groupTimes(slots, tz, from, to) {
  const out = [];
  for (let ms = from - 864e5; ms < to + 864e5; ms += 864e5) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
    slots.filter(x => x.day === WD[p.weekday]).forEach(x => {
      const [hh, mm] = x.time.split(':').map(Number), t0 = Date.UTC(+p.year, +p.month - 1, +p.day, hh, mm);
      const t = t0 - tzOff(t0 - tzOff(t0, tz), tz);
      if (t >= from && t < to && !out.some(o => o.t === t)) out.push({ t, minutes: x.minutes });
    });
  }
  return out.sort((a, b) => a.t - b.t);
}
const GROUP_TZ = ['Asia/Tashkent', 'America/New_York', 'America/Chicago', 'America/Los_Angeles'];

/* ---------- weekly lessons that keep going ----------
   A student's weekly timetable and every group keep their lessons filled 5 weeks ahead: each day
   (scheduled function refill.mjs) and whenever a student's page is opened. `until` records how far
   lessons were already made, so a lesson deleted by hand is not made again. */
const AHEAD = 35 * 864e5;
const bySt = (x, y) => Date.parse(x.start) - Date.parse(y.start);
export async function refillStudent(store, sid, now = Date.now()) {
  const tt = await store.get(`s/${sid}/timetable`, { type: 'json' });
  if (!tt || !Array.isArray(tt.slots) || !tt.slots.length) return 0;
  const list = (await store.get(`s/${sid}/schedule`, { type: 'json' })) || [];
  const last = list.filter(l => l.tt && !l.group).reduce((m, l) => Math.max(m, Date.parse(l.start) || 0), 0);
  const from = Math.max(now, tt.until ? Date.parse(tt.until) : last + 1), to = now + AHEAD;
  if (!(from < to)) return 0;
  const taken = new Set(list.flatMap(l => [Date.parse(l.start), l.ttFrom ? Date.parse(l.ttFrom) : NaN]));
  const fresh = [];
  try {
    tt.slots.forEach(x => groupTimes([{ day: +x.day, time: x.time, minutes: +x.minutes || 60 }], tt.tz || 'Asia/Tashkent', from, to).forEach(o => {
      if (taken.has(o.t)) return; taken.add(o.t);
      fresh.push({ id: uid(), start: new Date(o.t).toISOString(), minutes: o.minutes, title: '', link: '', note: '', kind: PARTS.includes(x.kind) ? x.kind : 'teach', status: 'planned', teacher: tt.teacher || null, tt: true });
    }));
  } catch (e) { return 0; }                         // a time zone the server does not know: leave it
  if (fresh.length) await store.setJSON(`s/${sid}/schedule`, list.concat(fresh).sort(bySt));
  await store.setJSON(`s/${sid}/timetable`, { ...tt, until: new Date(to).toISOString() });
  return fresh.length;
}
async function refillGroup(store, g, now) {
  const from = Math.max(now, g.until ? Date.parse(g.until) : (Date.parse(g.updated) || now) + AHEAD), to = now + AHEAD;
  if (!(from < to)) return 0;
  const times = groupTimes(g.slots, g.tz || 'Asia/Tashkent', from, to);
  let made = 0;
  await Promise.all(g.members.map(async m => {
    const list = (await store.get(`s/${m}/schedule`, { type: 'json' })) || [];
    const taken = new Set(list.filter(l => l.group === g.id).map(l => Date.parse(l.start)));
    const fresh = times.filter(x => !taken.has(x.t)).map(x => ({ id: uid(), start: new Date(x.t).toISOString(), minutes: x.minutes, title: `Group: ${g.name}`, link: '', note: '', kind: 'teach', status: 'planned', teacher: g.teacher, tt: true, group: g.id }));
    if (fresh.length) { made += fresh.length; await store.setJSON(`s/${m}/schedule`, list.concat(fresh).sort(bySt)); }
  }));
  g.until = new Date(to).toISOString();
  return made;
}
/* login invite through Netlify Identity: Netlify gives functions a short-lived admin token.
   A new email gets the usual "You've been invited" email; an email that already has a login just gets
   its roles (student + level) added. Returns { sent, exists, why } — why: 'unavailable' when no token. */
export async function identityInvite(email, roles) {
  const ctx = globalThis.netlifyIdentityContext;
  if (!ctx || !ctx.url || !ctx.token) return { sent: false, exists: false, why: 'unavailable' };
  const H = { Authorization: `Bearer ${ctx.token}`, 'Content-Type': 'application/json' };
  let user = null, sent = false;
  const r = await fetch(`${ctx.url}/invite`, { method: 'POST', headers: H, body: JSON.stringify({ email }) });
  if (r.ok) { user = await r.json(); sent = true; }
  else {
    for (let page = 1; page <= 20 && !user; page++) {
      const lr = await fetch(`${ctx.url}/admin/users?page=${page}&per_page=100`, { headers: H });
      if (!lr.ok) break;
      const users = ((await lr.json()) || {}).users || [];
      user = users.find(u => String(u.email || '').toLowerCase() === email) || null;
      if (users.length < 100) break;
    }
    if (!user) return { sent: false, exists: false, why: 'invite_failed' };
  }
  const had = ((user.app_metadata || {}).roles || []).map(x => String(x).toLowerCase());
  if (!['ceo', 'admin', 'manager', 'teacher'].some(x => had.includes(x))) {   // never touch a staff login
    const next = [...new Set(had.filter(x => !['b1', 'b2', 'c1'].includes(x) || !roles.some(y => ['b1', 'b2', 'c1'].includes(y))).concat(roles))];
    if (user.id) await fetch(`${ctx.url}/admin/users/${user.id}`, { method: 'PUT', headers: H, body: JSON.stringify({ app_metadata: { ...(user.app_metadata || {}), roles: next } }) });
  }
  return { sent, exists: !sent, why: '' };
}
export async function refillAll(store, lister = store, now = Date.now()) {
  const people = (await store.get('crm/people', { type: 'json' })) || {};
  const off = new Set(Object.values(people).filter(p => p && p.active === false).map(p => p.id));
  // trial accounts that never became students: switched off 21 days after their trial (they drop out of every list)
  let switchedOff = 0;
  for (const p of Object.values(people)) {
    if (!p || !p.trialOnly || p.active === false) continue;
    const [sch, pays] = await Promise.all([store.get(`s/${p.id}/schedule`, { type: 'json' }), store.get(`s/${p.id}/payments`, { type: 'json' })]);
    const last = (sch || []).filter(l => l.trial).reduce((m, l) => Math.max(m, Date.parse(l.start) || 0), 0);
    if ((pays || []).length || !last || now - last < 21 * 864e5) continue;
    p.active = false; p.note = ((p.note ? p.note + ' · ' : '') + 'Trial only: switched off after 3 weeks').slice(0, 500); off.add(p.id); switchedOff++;
  }
  if (switchedOff) await store.setJSON('crm/people', people);
  const sids = (await lister.list({ prefix: 's/' })).blobs.map(b => b.key).filter(k => k.endsWith('/timetable')).map(k => k.slice(2, -10)).filter(x => ID.test(x) && !off.has(x));
  let lessons = 0;
  for (const sid of sids) lessons += await refillStudent(store, sid, now).catch(() => 0);
  const groups = (await store.get('crm/groups', { type: 'json' })) || {};
  for (const g of Object.values(groups)) lessons += await refillGroup(store, g, now).catch(() => 0);
  if (Object.keys(groups).length) await store.setJSON('crm/groups', groups);
  return { students: sids.length, groups: Object.keys(groups).length, lessons, switchedOff };
}
const clubClean = (C, old) => ({
  tz: CLUB_TZS.includes(C.tz) ? C.tz : CLUB_TZS.includes(old.tz) ? old.tz : 'Asia/Tashkent', minutes: Math.min(180, Math.max(30, Math.round(+C.minutes || old.minutes || 90))),
  sessions: (Array.isArray(C.sessions) ? C.sessions : old.sessions).slice(0, 7).map(x => ({ day: Math.min(7, Math.max(1, Math.round(+x.day) || 6)), time: /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time || '') ? x.time : '19:00' })),
  link: typeof C.link === 'string' ? C.link.trim().slice(0, 500) : old.link,
  hosts: (Array.isArray(C.hosts) ? C.hosts : old.hosts).filter(h => ID.test(h)).slice(0, 10) });

/* public list of published student reviews, for the Academy page */
const shown = r => ({ name: r.name, level: r.level, stars: r.stars, text: r.text, at: r.at });
const reviewName = (full, show) => { const p = String(full || '').trim().split(/\s+/).filter(Boolean); if (!p.length) return ''; return show === 'first' ? p[0] + (p[1] ? ' ' + p[1][0] + '.' : '') : p.join(' '); };

export default async (req) => {
  const url = new URL(req.url);
  const q = Object.fromEntries(url.searchParams);
  const action = q.action || '';
  const store = getStore({ name: 'academy', consistency: 'strong' });
  // Listing goes through the regular (eventual) edge: new keys show up there at once, and a listing through
  // the strong-consistency endpoint can come back empty. Reads and writes stay strong.
  const lister = getStore({ name: 'academy' });
  const keys = async prefix => (await lister.list({ prefix })).blobs.map(b => b.key);
  // Every student we know of: keys in the store, CRM assignments, and the ids the teacher's own list sends
  // (from Netlify Identity), so a student's lessons show even if the listing misses them.
  /* the staff page sends its current student list (accounts + students added by hand): then only those count,
     so a student made inactive drops out of the board and the CRM; without a list, everyone with data */
  const studentIds = async (assign, extra) => {
    const given = String(extra || '').split(',').slice(0, 500).filter(sid => ID.test(sid));
    if (given.length) return [...new Set(given)];
    return [...new Set((await keys('s/')).map(k => k.split('/')[1]).concat(Object.keys(assign || {})))].filter(sid => ID.test(sid));
  };

  if (action === 'reviews' && req.method === 'GET') {
    const all = (await store.get('reviews', { type: 'json' })) || {};
    const list = Object.values(all).filter(r => r.ok).sort((a, b) => b.at.localeCompare(a.at)).map(shown);
    return new Response(JSON.stringify({ reviews: list }), { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' } });
  }

  const me = await whoIs(req);
  if (!me) return fail(401, 'login');
  /* someone added by hand in the CRM who later gets a login (same email) keeps their CRM id:
     a teacher keeps their students, lessons and class link; a student keeps their lessons, homework and packages */
  if (me.email) {
    const ppl = (await store.get('crm/people', { type: 'json' })) || {}, mail = String(me.email).toLowerCase();
    const rec = Object.values(ppl).find(p => p && p.active !== false && (p.kind === 'teacher') === !!me.teacher && String(p.email || '').trim().toLowerCase() === mail);
    if (rec) { me.loginId = me.id; me.id = rec.id; if (rec.name) me.name = rec.name; }   // the CRM name wins: lessons and notes carry the name the school uses
  }

  const read = async (sid, kind) => (await store.get(`s/${sid}/${kind}`, { type: 'json' })) || [];
  const write = (sid, kind, list) => store.setJSON(`s/${sid}/${kind}`, list);
  const body = async () => { try { return await req.json(); } catch (e) { return {}; } };

  /* the package list: saved by the CEO/admin; a list saved before the 3-month program existed gets it added once */
  /* prices saved before rounding (249.99, 299.99, 359.99, 990.11) read as whole numbers; deliberate cents like 299.50 stay */
  const roundOld = list => list.map(p => { if (p.id === 'club') return p; const n = +p.price, r = Math.round(n); return Number.isFinite(n) && n !== r && Math.abs(n - r) <= 0.2 ? { ...p, price: r } : p; });
  const getPkgs = async () => {
    const st = await store.get('crm/packages', { type: 'json' });
    if (!st) return DEFAULT_PACKAGES;
    // a list saved before a package existed (Speaking Club, SAT) shows it until a list that knows it is saved
    const withNew = (list, known) => list.concat(DEFAULT_PACKAGES.filter(p => ADDED.includes(p.id) && !known.includes(p.id) && !list.some(x => x.id === p.id)));
    if (Array.isArray(st)) return withNew(roundOld(st.some(p => p.id === 'program-3m') ? st : st.concat(DEFAULT_PACKAGES.filter(p => p.id === 'program-3m'))), []);
    return st.list ? withNew(roundOld(st.list), ADDED.filter(id => st[id] || (id === 'club' && st.club))) : DEFAULT_PACKAGES;
  };
  const getAssign = async () => (await store.get('crm/assign', { type: 'json' })) || {};
  // [start, end] of every lesson this teacher has in the next 3 weeks, across all students (a group lesson once); `except`: a lead whose trial is being moved
  const teacherBusy = async (tid, except) => {
    const now = Date.now(), until = now + 23 * 864e5, out = [];
    const { blobs } = await store.list({ prefix: 's/' });
    const keys = blobs.map(x => x.key).filter(k => k.endsWith('/schedule'));
    const lists = await Promise.all(keys.map(k => store.get(k, { type: 'json' })));
    lists.forEach(list => (list || []).forEach(l => {
      const t = Date.parse(l.start);
      if (!l.teacher || l.teacher.id !== tid || !(t + (l.minutes || 60) * 6e4 > now && t < until) || l.status === 'cancelled') return;
      if (except && l.trial && l.lead === except) return;
      out.push([t, t + (l.minutes || 60) * 6e4]);
    }));
    return out;
  };
  /* chat: one thread per student, shared by the student, their teacher and the admin team.
     s/<sid>/chat: the messages; chat/index: the last message of every thread (for the inbox);
     read marks: s/<sid>/chatread (the student), chat/read/<staff id> (each staff member) */
  const roleOf = () => me.roles.includes('ceo') ? 'ceo' : me.roles.includes('admin') ? 'admin' : me.roles.includes('manager') ? 'manager' : me.teacher ? 'teacher' : 'student';
  const chatOf = sid => read(sid, 'chat');
  const markRead = async (sid, at) => {
    if (!me.teacher) return store.setJSON(`s/${sid}/chatread`, { at });
    const k = `chat/read/${me.id}`, mine = (await store.get(k, { type: 'json' })) || {};
    if ((mine[sid] || '') >= at) return; mine[sid] = at; return store.setJSON(k, mine);
  };
  /* each teacher's own class room (Zoom, Meet...): a lesson without its own link uses its teacher's room */
  const getRooms = async () => (await store.get('crm/rooms', { type: 'json' })) || {};
  const withRoom = (l, sid, assign, rooms) => l.link ? l : { ...l, room: rooms[((l.teacher || assign[sid] || {}).id) || ''] || '' };
  const getClub = async () => ({ ...CLUB_DEFAULT, ...((await store.get('crm/club', { type: 'json' })) || {}) });
  const clubAccess = async (sid, pkgs) => {
    const [payments, schedule] = await Promise.all([read(sid, 'payments'), read(sid, 'schedule')]), now = Date.now();
    const cv = coverage(pkgs || await getPkgs(), payments)[monthKey(now)];
    if (cv && cv.P && (+cv.P.parts.speak === UNL || +cv.P.parts.speak > 0) && ['paid', 'partial'].includes(cv.pay.status)) return true;
    return schedule.some(l => !l.club && !l.trial && Math.abs(Date.parse(l.start) - now) < 35 * 864e5);
  };
  const clubRoster = async () => {
    const people = Object.values((await store.get('crm/people', { type: 'json' })) || {}).filter(p => p && p.kind !== 'teacher' && p.active !== false && ID.test(p.id));
    const pkgs = await getPkgs(), ok = await Promise.all(people.map(p => clubAccess(p.id, pkgs)));
    return people.filter((p, i) => ok[i]).map(p => ({ id: p.id, name: p.name })).sort((a, b) => a.name.localeCompare(b.name));
  };
  /* a teacher (not admin, CEO or account manager) reaches only students assigned to them, or not yet assigned */
  const allowed = (sid, assign) => !me.limited || !assign[sid] || assign[sid].id === me.id;

  /* whose data: students only ever reach their own; teachers name a student */
  const target = sid => {
    if (!me.teacher) return me.id;
    if (!sid || !ID.test(sid)) return null;
    return sid;
  };
  const view = async sid => {
    await refillStudent(store, sid).catch(() => 0);
    const [schedule, homework, payments] = await Promise.all([read(sid, 'schedule'), read(sid, 'homework'), read(sid, 'payments')]);
    const [pkgs, assign, rooms, timetable] = await Promise.all([getPkgs(), getAssign(), getRooms(), store.get(`s/${sid}/timetable`, { type: 'json' })]);
    const out = { schedule: schedule.map(l => withRoom(l, sid, assign, rooms)), homework, checks: (await store.get(`s/${sid}/checks`, { type: 'json' })) || {}, timetable: timetable || null,
      balance: balance(pkgs, payments, schedule), packages: pkgs.map(p => ({ id: p.id, name: p.name, parts: p.parts, months: lengthOf(p), ...(p.addon ? { addon: true } : {}), ...(me.money || !me.teacher ? { price: p.price } : {}) })),
      teacher: assign[sid] || null };
    if (!me.teacher || me.money) out.payments = payments;   // students see their own; among staff: CEO, admin, account managers
    if (!me.teacher) {
      const club = await getClub(), access = await clubAccess(sid, pkgs);
      out.club = { access, next: clubTimes(club, Date.now(), 4), sessions: club.sessions, tz: club.tz, minutes: club.minutes, link: access ? club.link : '' };
    }
    return out;
  };

  try {
    /* ---------- reading ---------- */
    if (req.method === 'GET') {
      if (action === 'me') return json(200, { ...(await view(me.id)), roles: me.roles });
      if (action === 'chat') {                        // one thread; opening it marks it read
        const sid = me.teacher ? q.student : me.id;
        if (!sid || !ID.test(sid)) return fail(400, 'student');
        if (me.teacher && !allowed(sid, await getAssign())) return fail(403, 'not_your_student');
        const messages = await chatOf(sid), lastAt = messages.length ? messages[messages.length - 1].at : '';
        if (lastAt) await markRead(sid, lastAt);
        return json(200, { messages });
      }
      if (action === 'chat-unread') {                 // for the badge: messages not read yet
        if (!me.teacher) {
          const [messages, mark] = await Promise.all([chatOf(me.id), store.get(`s/${me.id}/chatread`, { type: 'json' })]);
          return json(200, { unread: messages.filter(m => m.from.role !== 'student' && m.at > ((mark && mark.at) || '')).length });
        }
        const [index, mine, assign] = await Promise.all([store.get('chat/index', { type: 'json' }), store.get(`chat/read/${me.id}`, { type: 'json' }), getAssign()]);
        const threads = Object.entries(index || {}).filter(([sid]) => allowed(sid, assign)).map(([sid, t]) => ({ student: sid, ...t, unread: t.from === 'student' && t.at > ((mine || {})[sid] || '') }));
        return json(200, { unread: threads.filter(t => t.unread).length, threads });
      }

      if (action === 'student') {
        if (!me.teacher) return fail(403, 'forbidden');
        const sid = target(q.id); if (!sid) return fail(400, 'student');
        if (!allowed(sid, await getAssign())) return fail(403, 'not_your_student');
        return json(200, await view(sid));
      }

      if (action === 'lessons') {                     // the book's lessons for one level, with this student's check results
        let level = String(q.level || '').toLowerCase();
        if (!me.teacher) { if (!me.level) return fail(403, 'no_level'); level = me.level; }
        if (!LESSONS[level]) level = 'b1';
        let sid = me.teacher ? (q.student && ID.test(q.student) ? q.student : '') : me.id;
        if (sid && me.teacher && !allowed(sid, await getAssign())) sid = '';
        const checks = sid ? (await store.get(`s/${sid}/checks`, { type: 'json' })) || {} : {};
        return json(200, { level, lessons: LESSONS[level], checks });
      }

      if (action === 'my-review') {
        const all = (await store.get('reviews', { type: 'json' })) || {};
        return json(200, { review: all[me.id] || null, name: me.name });
      }
      if (action === 'reviews-all') {
        if (!me.admin) return fail(403, 'admin');
        const all = (await store.get('reviews', { type: 'json' })) || {};
        return json(200, { reviews: Object.values(all).sort((a, b) => (a.ok - b.ok) || b.at.localeCompare(a.at)) });
      }

      if (action === 'people') {
        if (!me.teacher) return fail(403, 'forbidden');
        const [people, assign, rooms] = await Promise.all([store.get('crm/people', { type: 'json' }), getAssign(), me.manage ? getRooms() : {}]);
        const all = Object.values(people || {}).filter(p => p && p.id);
        const studentsOut = all.filter(p => p.kind !== 'teacher' && p.active !== false && allowed(p.id, assign))
          .map(p => ({ id: p.id, name: p.name, email: p.email || '', phone: p.phone || '', level: p.level || '', student: true, confirmed: false, manual: true, since: p.since || null, note: p.note || '', teacher: assign[p.id] || null }));
        const staffOut = all.filter(p => p.kind === 'teacher' && p.active !== false).map(p => ({ id: p.id, name: p.name, email: p.email || '', phone: p.phone || '', manual: true }));
        const inactive = me.manage ? all.filter(p => p.active === false).map(p => ({ id: p.id, kind: p.kind === 'teacher' ? 'teacher' : 'student', name: p.name, phone: p.phone || '', email: p.email || '', level: p.level || '', since: p.since || null, note: p.note || '', manual: true, inactive: true })) : [];
        const assignOut = Object.fromEntries(Object.entries(assign || {}).filter(([sid]) => allowed(sid, assign)));   // every visible student's teacher, login students too
        return json(200, { students: studentsOut, staff: staffOut, inactive, self: me.id, assign: assignOut, ...(me.manage ? { rooms } : {}) });   // rooms: each teacher's class link, for the CEO, admin and managers
      }

      if (action === 'board') {                       // teacher overview: hand-ins to review, upcoming lessons, lessons to mark
        if (!me.teacher) return fail(403, 'forbidden');
        const [assign, rooms] = await Promise.all([getAssign(), getRooms()]);
        const sids = (await studentIds(assign, q.ids)).filter(sid => allowed(sid, assign));
        const review = [], lessons = [], toMark = [], now = Date.now();
        await Promise.all(sids.map(async sid => {
          const [homework, schedule] = await Promise.all([read(sid, 'homework'), read(sid, 'schedule')]);
          homework.forEach(h => { if (h.submission) review.push({ student: sid, ...h }); });
          schedule.forEach(l => {
            const end = Date.parse(l.start) + (l.minutes || 60) * 60000;
            if (end > now) lessons.push({ student: sid, ...withRoom(l, sid, assign, rooms) });
            else if (!l.status || l.status === 'planned') { if (!me.limited || !l.teacher || l.teacher.id === me.id) toMark.push({ student: sid, ...l }); }
          });
        }));
        lessons.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
        toMark.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
        review.sort((a, b) => Date.parse(b.submission.at) - Date.parse(a.submission.at));
        const club = await getClub(), host = club.hosts.includes(me.id) || me.manage;
        let clubOut = null;
        if (host) {
          const past = clubTimes(club, now - 8 * 864e5, 6).filter(x => Date.parse(x.start) + x.minutes * 60000 <= now).slice(-3);
          const att = await Promise.all(past.map(x => store.get(`club/att/${Date.parse(x.start)}`, { type: 'json' })));
          clubOut = { next: clubTimes(club, now, 2), link: club.link, sessions: club.sessions, tz: club.tz, minutes: club.minutes, hosts: club.hosts, manage: !!me.manage,
            roster: await clubRoster(), past: past.map((x, i) => ({ ...x, present: (att[i] && att[i].present) || [], teachers: (att[i] && att[i].teachers) || [], guests: (att[i] && att[i].guests) || [], marked: !!att[i] })) };
        }
        return json(200, { review, lessons: lessons.slice(0, 50), toMark: toMark.slice(0, 50), room: rooms[me.id] || '', self: me.id, club: clubOut, avail: me.teacher ? availClean(await store.get(`avail/${me.id}`, { type: 'json' })) : null });
      }

      if (action === 'avail') {                       // a teacher's weekly available times (own, or any for managers)
        const tid = q.teacher && me.manage ? q.teacher : me.id;
        if (!ID.test(tid || '') || (!me.manage && !me.teacher)) return fail(403, 'teacher');
        return json(200, { teacher: tid, avail: availClean(await store.get(`avail/${tid}`, { type: 'json' })) });
      }
      if (action === 'trial-slots') {                 // free trial times for one teacher, minus everything they already teach
        if (!me.manage) return fail(403, 'manager');
        if (!ID.test(q.teacher || '')) return fail(400, 'teacher');
        const raw = await store.get(`avail/${q.teacher}`, { type: 'json' }), A = availClean(raw);
        const minutes = [30, 45, 60].includes(+q.minutes) ? +q.minutes : 45;
        const busy = await teacherBusy(q.teacher, q.except || '');
        return json(200, { tz: A.tz, has: Object.values(A.week).some(r => r.length), free: trialFree(A, busy, minutes), room: (await getRooms())[q.teacher] || '' });
      }
      if (action === 'consults') {                   // Mavjuda opa's hours, her free times and booked consultations
        if (!me.money) return fail(403, 'manager');
        const S = consultClean(await store.get('consult/settings', { type: 'json' }));
        const { blobs } = await store.list({ prefix: 'consult/b/' });
        const all = (await Promise.all(blobs.map(x => store.get(x.key, { type: 'json' })))).filter(Boolean);
        const now = Date.now(), live = all.filter(x => x.status === 'booked');
        return json(200, { settings: S, free: consultFree(S, new Set(live.map(x => x.start)), now),
          upcoming: live.filter(x => Date.parse(x.start) + x.minutes * 6e4 > now - 864e5).sort((x, y) => x.start.localeCompare(y.start)),
          past: all.filter(x => x.status !== 'booked' || Date.parse(x.start) + x.minutes * 6e4 <= now - 864e5).sort((x, y) => y.start.localeCompare(x.start)).slice(0, 30) });
      }
      if (action === 'groups') {                      // group classes: the groups, and who asked to study in a group
        if (!me.money) return fail(403, 'manager');
        const groups = Object.values((await store.get('crm/groups', { type: 'json' })) || {}).sort((a, b) => a.name.localeCompare(b.name));
        const { blobs } = await store.list({ prefix: 'leads/' });
        const leads = (await Promise.all(blobs.map(x => store.get(x.key, { type: 'json' })))).filter(Boolean);
        const wants = leads.filter(l => l.format === 'group' && !['lost', 'scheduled'].includes(l.stage))
          .map(l => ({ id: l.id, name: l.name, phone: l.phone, email: l.email || '', interest: l.interest, stage: l.stage, at: l.at })).sort((a, b) => a.at.localeCompare(b.at));
        return json(200, { groups, wants });
      }
      if (action === 'leads') {                       // the funnel: CEO, admin, account managers
        if (!me.money) return fail(403, 'manager');
        const leads = (await Promise.all((await keys('leads/')).map(k => store.get(k, { type: 'json' })))).filter(Boolean).map(leadOut).sort((a, b) => b.at.localeCompare(a.at));
        return json(200, { leads, stages: STAGES });
      }
      if (action === 'crm') {                         // one row per student, teachers' hours, money (by role)
        if (!me.teacher) return fail(403, 'forbidden');
        const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(q.month || '') ? q.month : monthKey(Date.now());
        const [assign, pkgs] = await Promise.all([getAssign(), getPkgs()]);
        const every = await studentIds(assign, q.ids);
        const sids = every.filter(sid => allowed(sid, assign)), hidden = every.filter(sid => !allowed(sid, assign));
        const rows = {}, teachers = {}, totals = { paid: 0, due: 0, overdue: 0, partial: 0, count: 0 }, now = Date.now(), clubSeen = new Set();
        await Promise.all(sids.map(async sid => {
          const [schedule, payments] = await Promise.all([read(sid, 'schedule'), read(sid, 'payments')]);
          const bal = balance(pkgs, payments, schedule), cur = bal.find(x => x.month === month) || null;
          const own = payments.find(p => p.month === month), cv = coverage(pkgs, payments)[month];
          const pay = own || (cv ? cv.pay : null), prepaid = !own && !!cv;     // month 2 or 3 of a package paid earlier
          const past = schedule.filter(l => Date.parse(l.start) < now), next = schedule.find(l => Date.parse(l.start) >= now);
          rows[sid] = { teacher: assign[sid] || null, month: cur, next: next ? next.start : null, last: past.length ? past[past.length - 1].start : null,
            toMark: past.filter(l => !l.status || l.status === 'planned').length,
            ...(me.money ? { pay: pay ? { status: pay.status, amount: pay.amount, pkg: pay.pkg || '', paid: pay.paid || '', next: pay.next || '', ...(prepaid ? { prepaid: true, from: pay.month } : {}) } : null } : {}) };
          if (me.money && pay && !prepaid) { totals[pay.status] = r2((totals[pay.status] || 0) + (+pay.amount || 0)); totals.count++; }
          schedule.filter(l => counted(l) && monthKey(l.start) === month).forEach(l => {
            const t = l.teacher || assign[sid] || { id: '-', name: '' };
            if (me.limited && t.id !== me.id) return;
            if (l.club || l.group) { const k = t.id + l.start + (l.group || 'club'); if (clubSeen.has(k)) return; clubSeen.add(k); }
            const T = teachers[t.id] || (teachers[t.id] = { id: t.id, name: t.name, lessons: 0, late: 0, teach: 0, speak: 0, mentor: 0, students: [] });
            /* hours = taught lessons only; a late cancel or no-show is counted on its own (missed), with no hours */
            if (l.status === 'late') T.late++;
            else { T.lessons++; T[l.kind || 'teach'] = r2(T[l.kind || 'teach'] + amountOf(l)); }
            if (!T.students.includes(sid)) T.students.push(sid);
          });
        }));
        return json(200, { month, rows, packages: pkgs.map(p => ({ id: p.id, name: p.name, parts: p.parts, months: lengthOf(p), ...(p.addon ? { addon: true } : {}), ...(me.money ? { price: p.price } : {}) })),
          teachers: me.boss || me.limited ? Object.values(teachers) : [], hidden, ...(me.money ? { totals } : {}) });
      }

      if (action === 'file') {
        const sid = target(q.student || me.id); if (!sid) return fail(400, 'student');
        if (me.teacher && !allowed(sid, await getAssign())) return fail(403, 'not_your_student');
        const key = String(q.key || '');
        if (!key.startsWith(`f/${sid}/`) || key.includes('..')) return fail(403, 'forbidden');
        const r = await store.getWithMetadata(key, { type: 'arrayBuffer' });
        if (!r) return fail(404, 'missing');
        return new Response(r.data, { status: 200, headers: { 'Content-Type': r.metadata.type || 'application/octet-stream', 'Cache-Control': 'private, max-age=3600' } });
      }
      return fail(400, 'action');
    }

    if (req.method !== 'POST') return fail(405, 'method');

    /* ---------- student: upload a photo or recording for a homework ---------- */
    if (action === 'upload') {
      if (me.teacher) return fail(403, 'forbidden');
      const hw = (await read(me.id, 'homework')).find(h => h.id === q.hw);
      if (!hw) return fail(404, 'homework');
      if (hw.review) return fail(409, 'reviewed');
      const type = str(q.type, 80);
      if (!/^(image|audio)\//.test(type)) return fail(415, 'type');
      const data = await req.arrayBuffer();
      if (!data.byteLength) return fail(400, 'empty');
      if (data.byteLength > MAX_FILE) return fail(413, 'too_big');
      const key = `f/${me.id}/${hw.id}/${uid()}`;
      const file = { key, name: str(q.name, 120) || 'file', type, size: data.byteLength };
      await store.set(key, data, { metadata: { type, name: file.name } });
      return json(200, { file });
    }

    const b = await body();

    /* ---------- reviews: students write one (editing sends it back for approval); admin publishes ---------- */
    if (action === 'review-save') {
      if (me.teacher) return fail(403, 'students_only');
      const stars = Math.round(+b.stars), text = str(b.text, 800), show = b.show === 'first' ? 'first' : 'full';
      if (!(stars >= 1 && stars <= 5) || text.length < 20) return fail(400, 'review');
      const name = reviewName(me.name || me.email.split('@')[0], show);
      const all = (await store.get('reviews', { type: 'json' })) || {};
      all[me.id] = { id: me.id, name, show, level: me.level.toUpperCase(), stars, text, at: new Date().toISOString(), ok: false };
      await store.setJSON('reviews', all);
      return json(200, { review: all[me.id] });
    }
    if (action === 'review-mod') {
      if (!me.admin) return fail(403, 'admin');
      const all = (await store.get('reviews', { type: 'json' })) || {};
      if (!all[b.id]) return fail(404, 'missing');
      if (b.remove) delete all[b.id]; else all[b.id].ok = !!b.ok;
      await store.setJSON('reviews', all);
      return json(200, { reviews: Object.values(all).sort((a, b2) => (a.ok - b2.ok) || b2.at.localeCompare(a.at)) });
    }

    /* ---------- lesson check: mark it; save the result for students ---------- */
    if (action === 'check') {
      const level = me.teacher ? String(b.level || '').toLowerCase() : me.level;
      if (!level) return fail(403, 'no_level');
      const n = Math.round(+b.n);
      const g = grade(level, n, b.answers);
      if (!g) return fail(404, 'lesson');
      let result = null;
      if (!me.teacher) {
        const all = (await store.get(`s/${me.id}/checks`, { type: 'json' })) || {};
        const k = `${level}-${n}`, old = all[k] || { best: 0, tries: 0 };
        result = all[k] = { best: Math.max(old.best, g.score), last: g.score, total: g.total, tries: old.tries + 1, at: new Date().toISOString() };
        await store.setJSON(`s/${me.id}/checks`, all);
      }
      return json(200, { score: g.score, total: g.total, right: g.right, key: g.key, result });
    }

    /* ---------- student: hand in ---------- */
    if (action === 'submit') {
      if (me.teacher) return fail(403, 'forbidden');
      const list = await read(me.id, 'homework');
      const hw = list.find(h => h.id === b.id);
      if (!hw) return fail(404, 'homework');
      if (hw.review) return fail(409, 'reviewed');
      const files = (Array.isArray(b.files) ? b.files : []).slice(0, MAX_FILES)
        .filter(f => f && typeof f.key === 'string' && f.key.startsWith(`f/${me.id}/${hw.id}/`))
        .map(f => ({ key: f.key, name: str(f.name, 120), type: str(f.type, 80), size: +f.size || 0 }));
      const text = str(b.text, 8000);
      if (!text && !files.length) return fail(400, 'empty');
      const old = (hw.submission && hw.submission.files) || [];
      await Promise.all(old.filter(f => !files.some(n => n.key === f.key)).map(f => store.delete(f.key)));
      hw.submission = { text, files, at: new Date().toISOString() };
      await write(me.id, 'homework', list);
      return json(200, { homework: list });
    }

    if (action === 'chat-send') {                     // students and staff
      const sid = me.teacher ? b.student : me.id;
      if (!sid || !ID.test(sid)) return fail(400, 'student');
      if (me.teacher && !allowed(sid, await getAssign())) return fail(403, 'not_your_student');
      const text = str(b.text, 2000);
      if (!text) return fail(400, 'empty');
      const prev = await chatOf(sid), lastT = prev.length ? Date.parse(prev[prev.length - 1].at) : 0;
      const at = new Date(Math.max(Date.now(), lastT + 1)).toISOString(), role = roleOf();   // always after the previous message
      const msg = { id: uid(), at, from: { id: me.id, name: me.name || me.email.split('@')[0], role }, text };
      const list = prev.concat(msg).slice(-500);
      const index = (await store.get('chat/index', { type: 'json' })) || {};
      index[sid] = { at, text: text.slice(0, 120), from: role === 'student' ? 'student' : 'staff', by: msg.from.name };
      await Promise.all([write(sid, 'chat', list), store.setJSON('chat/index', index), markRead(sid, at)]);
      return json(200, { messages: list });
    }

    /* everything below is staff only */
    if (!me.teacher) return fail(403, 'forbidden');

    /* students and teachers added by hand (no login yet): name, phone, level; inactive ones drop out of every list */
    if (action === 'person-save') {
      if (!me.manage) return fail(403, 'manager');
      const P = b.person || {}, people = (await store.get('crm/people', { type: 'json' })) || {};
      const id = P.id && people[P.id] ? P.id : 'p-' + uid();
      const kind = P.kind === 'teacher' ? 'teacher' : 'student', old = people[id] || {};
      const person = { id, kind, name: str(P.name, 100), phone: str(P.phone, 40), email: str(P.email, 120), level: ['b1', 'b2', 'c1'].includes(P.level) ? P.level : '',
        since: /^\d{4}-\d{2}-\d{2}$/.test(P.since || '') ? P.since : (old.since || new Date().toISOString().slice(0, 10)), note: str(P.note, 500),
        active: P.active !== false, at: new Date().toISOString(), by: me.name || me.email };
      if (!person.name) return fail(400, 'name');
      people[id] = person;
      await store.setJSON('crm/people', people);
      return json(200, { person });
    }

    if (action === 'packages-save') {                 // CEO and admin edit the package list
      if (!me.boss) return fail(403, 'admin');
      const list = (Array.isArray(b.packages) ? b.packages : []).slice(0, 20).map(p => ({
        id: /^[a-z0-9-]{2,30}$/.test(p.id || '') ? p.id : uid().slice(0, 8), name: str(p.name, 80),
        price: Math.max(0, Math.round((+p.price || 0) * 100) / 100), months: lengthOf(p),
        parts: Object.fromEntries(PARTS.map(k => { const v = +((p.parts || {})[k]); return [k, v === UNL ? UNL : Math.max(0, Math.min(200, Math.round((v || 0) * 4) / 4))]; })),
        ...(p.addon ? { addon: true, months: 1 } : {})
      })).filter(p => p.name);
      if (!list.length) return fail(400, 'packages');
      await store.setJSON('crm/packages', { v: 2, ...Object.fromEntries(ADDED.map(id => [id, true])), list });
      return json(200, { packages: list });
    }

    if (action === 'lead-save' || action === 'lead-update' || action === 'lead-delete') {
      if (!me.money) return fail(403, 'manager');
      const by = me.name || me.email, now = new Date().toISOString();
      if (action === 'lead-save') {                   // a lead added by hand (call, Instagram, a friend...)
        const L0 = b.lead || {};
        const lead = { id: uid(), at: now, source: SOURCES.includes(L0.source) ? L0.source : 'other', name: str(L0.name, 120), phone: str(L0.phone, 60),
          email: /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(str(L0.email, 120)) ? str(L0.email, 120).toLowerCase() : '',
          contact: str(L0.contact, 40), interest: str(L0.interest, 60), format: L0.format === 'group' ? 'group' : L0.format === 'one' ? 'one' : '', message: str(L0.message, 2000), stage: 'applied', attempts: 0, updated: now, follow: '',
          history: [{ at: now, by, to: 'applied', note: str(L0.note, 1000) }] };
        if (!lead.name && !lead.phone && !lead.email) return fail(400, 'lead');
        await store.setJSON(`leads/${lead.id}`, lead);
        return json(200, { lead });
      }
      if (!ID.test(b.id || '') && !/^[a-z0-9]{6,40}$/i.test(b.id || '')) return fail(400, 'lead');
      const key = `leads/${b.id}`, lead = leadOut(await store.get(key, { type: 'json' }));
      if (!lead) return fail(404, 'lead');
      if (action === 'lead-delete') {                 // spam or a duplicate: CEO and admin only
        if (!me.boss) return fail(403, 'admin');
        await store.delete(key);
        return json(200, { ok: true });
      }
      // lead-update: a new stage, a note, a follow-up date, a reach attempt with no answer, corrected details
      const to = STAGES.includes(b.stage) ? b.stage : lead.stage;
      let note = str(b.note, 1000), follow = b.follow === '' ? '' : /^\d{4}-\d{2}-\d{2}$/.test(b.follow || '') ? b.follow : lead.follow || '';
      if (b.attempt) {                                // tried to reach them, no answer: count it, follow up tomorrow
        lead.attempts = (lead.attempts || 0) + 1;
        note = (`No answer (attempt ${lead.attempts})` + (note ? '. ' + note : '')).slice(0, 1000);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(b.follow || '')) follow = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
      }
      const fix = b.fields || {};
      ['name', 'phone', 'contact', 'interest', 'email', 'telegram'].forEach(k => { if (typeof fix[k] === 'string') lead[k] = str(fix[k], k === 'name' || k === 'email' ? 120 : 60); });
      if (['one', 'group', ''].includes(fix.format)) lead.format = fix.format;
      if (to !== lead.stage || note) lead.history = (lead.history || []).concat({ at: now, by, ...(to !== lead.stage ? { from: lead.stage, to } : {}), note }).slice(-100);
      if (b.nextPay === '' || /^\d{4}-\d{2}-\d{2}$/.test(b.nextPay || '')) lead.nextPay = b.nextPay;   // Speaking Club: when the next monthly payment is due
      lead.stage = to; lead.follow = CLOSED.includes(to) ? '' : follow; lead.updated = now; lead.attempts = lead.attempts || 0;
      await store.setJSON(key, lead);
      return json(200, { lead });
    }

    /* Enrol a paid lead in one step: the student record (name, phone, email, level), their teacher,
       the first month's package and payment, the lead closed as scheduled, and (if ticked) the login invite.
       Someone signing in later with this email keeps this student record (see the top of the handler). */
    /* Book trial: after the call, one click makes the student's account (login invite), assigns the teacher and puts
       the free trial lesson in their timetable, where they join it with the teacher's class link. The lead moves to Confirmed. */
    if (action === 'avail-save') {                   // teachers set their own times; managers can set anyone's
      const tid = b.teacher && me.manage ? b.teacher : me.id;
      if (!ID.test(tid || '') || (!me.manage && !me.teacher)) return fail(403, 'teacher');
      const A = availClean(b.avail);
      await store.setJSON(`avail/${tid}`, { ...A, updated: new Date().toISOString(), by: me.name || me.email });
      return json(200, { teacher: tid, avail: A });
    }
    if (action === 'consult-settings') {
      if (!me.manage) return fail(403, 'manager');
      const S = consultClean(b.settings);
      await store.setJSON('consult/settings', { ...S, updated: new Date().toISOString(), by: me.name || me.email });
      return json(200, { settings: S, free: consultFree(S, new Set()) });
    }
    if (action === 'consult-book') {                 // a paid, waitlisted lead gets one of Mavjuda opa's free times
      if (!me.manage) return fail(403, 'manager');
      const C0 = b.consult || {}, now = new Date().toISOString(), by = me.name || me.email;
      if (!C0.paid) return fail(400, 'unpaid');
      const leadId = /^[A-Za-z0-9-]{6,64}$/.test(C0.lead || '') ? C0.lead : '';
      const lead = leadId ? leadOut(await store.get(`leads/${leadId}`, { type: 'json' })) : null;
      if (!lead) return fail(404, 'lead');
      const S = consultClean(await store.get('consult/settings', { type: 'json' }));
      const { blobs } = await store.list({ prefix: 'consult/b/' });
      const all = (await Promise.all(blobs.map(x => store.get(x.key, { type: 'json' })))).filter(Boolean);
      const mine = all.find(x => x.lead === lead.id && x.status === 'booked');
      const taken = new Set(all.filter(x => x.status === 'booked' && x !== mine).map(x => x.start));
      const start = String(C0.start || '');
      if (!consultFree(S, taken).includes(start)) return fail(409, 'slot_taken');
      const id = uid();
      const lock = await store.setJSON(`consult/slot/${start}`, { id }, { onlyIfNew: true });
      if (lock && lock.modified === false) return fail(409, 'slot_taken');
      const bk = { id, lead: lead.id, name: lead.name || '', phone: lead.phone || '', email: lead.email || '', start, minutes: S.minutes,
        kind: CONSULT_KINDS.includes(C0.kind) ? C0.kind : 'abroad', via: CONSULT_VIA.includes(C0.via) ? C0.via : 'telegram', note: str(C0.note, 300), status: 'booked', at: now, by };
      await store.setJSON(`consult/b/${id}`, bk);
      if (mine) { await store.setJSON(`consult/b/${mine.id}`, { ...mine, status: 'moved', moved: id }); await store.delete(`consult/slot/${mine.start}`); }
      const when = `${start.slice(0, 10)} ${new Intl.DateTimeFormat('en-GB', { timeZone: S.tz, hour: '2-digit', minute: '2-digit' }).format(new Date(start))} ${S.tz.split('/').pop()}`;
      lead.history = (lead.history || []).concat({ at: now, by, ...(lead.stage !== 'scheduled' ? { from: lead.stage, to: 'scheduled' } : {}), note: `Consultation paid and booked: ${when} (${bk.via})` }).slice(-100);
      Object.assign(lead, { stage: 'scheduled', follow: start.slice(0, 10), updated: now, consult: { id, start, minutes: S.minutes, via: bk.via, kind: bk.kind, tz: S.tz } });
      await store.setJSON(`leads/${lead.id}`, lead);
      return json(200, { booking: bk, lead });
    }
    if (action === 'consult-update') {               // done, or cancelled (frees the time; the lead goes back to the waitlist)
      if (!me.manage) return fail(403, 'manager');
      const key = `consult/b/${String(b.id || '').replace(/[^a-z0-9]/gi, '')}`, bk = await store.get(key, { type: 'json' });
      if (!bk) return fail(404, 'booking');
      if (!['done', 'cancelled'].includes(b.status)) return fail(400, 'status');
      const now = new Date().toISOString(), by = me.name || me.email;
      await store.setJSON(key, { ...bk, status: b.status, updated: now, by });
      if (b.status === 'cancelled') {
        await store.delete(`consult/slot/${bk.start}`);
        const lead = leadOut(await store.get(`leads/${bk.lead}`, { type: 'json' }));
        if (lead && lead.consult && lead.consult.id === bk.id) {
          lead.history = (lead.history || []).concat({ at: now, by, from: lead.stage, to: 'waitlist', note: 'Consultation cancelled' }).slice(-100);
          Object.assign(lead, { stage: 'waitlist', updated: now }); delete lead.consult;
          await store.setJSON(`leads/${lead.id}`, lead);
        }
      }
      return json(200, { ok: true });
    }
    /* Book trial: after the call, one click puts the free trial into one of the teacher's available times.
       No login for the student: the student and the teacher both get an email with the time and the teacher's class link;
       the teacher starts the class from the website, the student just opens the link. The lead moves to Confirmed. */
    if (action === 'trial-book') {
      if (!me.manage) return fail(403, 'manager');
      const E = b.trial || {}, now = new Date().toISOString(), by = me.name || me.email;
      const email = str(E.email, 120).toLowerCase(), name = str(E.name, 100);
      if (!name) return fail(400, 'name');
      if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(email)) return fail(400, 'email');
      if (!E.teacher || !ID.test(E.teacher.id || '')) return fail(400, 'teacher');
      const rooms = await getRooms(), room = rooms[E.teacher.id] || '';
      if (!room) return fail(400, 'no_room');
      const leadId = E.lead && /^[A-Za-z0-9-]{6,64}$/.test(E.lead) ? E.lead : '';
      const minutes = [30, 45, 60].includes(+E.minutes) ? +E.minutes : 45;
      const A = availClean(await store.get(`avail/${E.teacher.id}`, { type: 'json' }));
      const start = String(E.start || '');
      if (!trialFree(A, await teacherBusy(E.teacher.id, leadId), minutes).includes(start)) return fail(409, 'slot_taken');
      const tz = GROUP_TZ.includes(E.tz) ? E.tz : 'America/New_York';   // the student's city, for their email
      const level = ['b1', 'b2', 'c1'].includes(E.level) ? E.level : '';
      const people = (await store.get('crm/people', { type: 'json' })) || {};
      if (Object.values(people).some(p => p && p.kind === 'teacher' && String(p.email || '').toLowerCase() === email)) return fail(409, 'teacher_email');
      const tPerson = people[E.teacher.id] || Object.values(people).find(p => p && p.kind === 'teacher' && p.id === E.teacher.id);
      const tEmail = (tPerson && tPerson.email) || (/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(E.teacher.email || '') ? String(E.teacher.email).toLowerCase() : '');
      const old = Object.values(people).find(p => p && p.kind !== 'teacher' && String(p.email || '').trim().toLowerCase() === email) || null;
      const id = old ? old.id : 'p-' + uid();
      const person = { ...(old || {}), id, kind: 'student', name, phone: str(E.phone, 40) || (old && old.phone) || '', email, level: level || (old && old.level) || '',
        since: (old && old.since) || now.slice(0, 10), note: old ? old.note || '' : '', active: true, at: now, by, ...(old && !old.trialOnly ? {} : { trialOnly: true }) };
      people[id] = person; await store.setJSON('crm/people', people);
      const teacher = { id: E.teacher.id, name: str(E.teacher.name, 100) };
      const AS = await getAssign(); AS[id] = teacher; await store.setJSON('crm/assign', AS);
      const list = (await read(id, 'schedule')).filter(l => !(l.trial && (!l.status || l.status === 'planned')));   // booking again moves the trial
      const lesson = { id: uid(), start, minutes, title: 'Trial lesson', link: '', note: '', kind: 'teach', status: 'planned', teacher, trial: true, lead: leadId };
      await write(id, 'schedule', list.concat(lesson).sort((x, y) => Date.parse(x.start) - Date.parse(y.start)));
      let lead = null;
      if (leadId) {
        lead = leadOut(await store.get(`leads/${leadId}`, { type: 'json' }));
        if (lead) {
          lead.history = (lead.history || []).concat({ at: now, by, ...(lead.stage !== 'trial' ? { from: lead.stage, to: 'trial' } : {}), note: `Trial booked: ${whenIn(start, A.tz, 'en-GB')} ${cityOf(A.tz)} time with ${teacher.name}` }).slice(-100);
          Object.assign(lead, { stage: 'trial', follow: start.slice(0, 10), updated: now, student: id, email: lead.email || email, trial: { start, teacher, minutes } });
          await store.setJSON(`leads/${lead.id}`, lead);
        }
      }
      // the two emails (sent only when Booking is clicked: Maftuna's click is the approval)
      const first = name.split(' ')[0], ics = icsOf({ id: lesson.id, start, minutes, title: 'Shifo Life trial lesson', link: room });
      const sWhenUz = whenIn(start, tz, 'uz-Latn-UZ'), sWhenEn = whenIn(start, tz, 'en-GB'), city = cityOf(tz);
      const student = await sendMail({ to: email, ics,
        subject: `Shifo Life: sinov darsingiz / your trial lesson — ${sWhenEn}`,
        text: `Assalomu alaykum, ${first}!\nSinov darsingiz: ${sWhenUz} (${city} vaqti), ${minutes} daqiqa, oʻqituvchi: ${teacher.name}.\nDars vaqtida shu havolani oching: ${room}\n\nHello ${first}! Your free trial lesson: ${sWhenEn} (${city} time), ${minutes} min, with ${teacher.name}.\nAt the time of the lesson, open this link: ${room}\n\nShifo Life`,
        html: mailBox([`Assalomu alaykum, ${escH(first)}!`, `Sinov darsingiz: <b>${escH(sWhenUz)}</b> (${city} vaqti), ${minutes} daqiqa. Oʻqituvchi: <b>${escH(teacher.name)}</b>.`, `Dars vaqtida pastdagi tugmani bosing. Roʻyxatdan oʻtish shart emas.`,
          `Hello ${escH(first)}! Your free trial lesson is on <b>${escH(sWhenEn)}</b> (${city} time), ${minutes} min, with <b>${escH(teacher.name)}</b>. At lesson time, just click the button. No account needed.`], room, 'Darsga kirish · Join the lesson') });
      const tWhen = whenIn(start, A.tz, 'uz-Latn-UZ'), tWhenEn = whenIn(start, A.tz, 'en-GB'), tCity = cityOf(A.tz);
      const teacherMail = tEmail ? await sendMail({ to: tEmail, ics,
        subject: `Sinov darsi / Trial lesson: ${name} — ${tWhenEn}`,
        text: `Yangi sinov darsi: ${name}, ${tWhen} (${tCity} vaqti), ${minutes} daqiqa.\nSaytdan boshlang: shifolife.com → Kirish → Jadval → Darsni boshlash.\nNew trial lesson: ${name}, ${tWhenEn} (${tCity} time), ${minutes} min. Start it from shifolife.com → Schedule → Start class.\nTalaba shu havoladan kiradi / The student joins through: ${room}`,
        html: mailBox([`Yangi sinov darsi: <b>${escH(name)}</b>, <b>${escH(tWhen)}</b> (${tCity} vaqti), ${minutes} daqiqa.`, `Saytdan boshlang: Jadval → <b>Darsni boshlash</b>. Talaba sizning havolangiz orqali kiradi.`,
          `New trial lesson: <b>${escH(name)}</b>, <b>${escH(tWhenEn)}</b> (${tCity} time), ${minutes} min. Start it from the website: Schedule → <b>Start class</b>. The student joins through your link.`], 'https://shifolife.com/login.html', 'Saytni ochish · Open the website') }) : 'off';
      return json(200, { person, lesson, lead, room, mail: { student, teacher: teacherMail, teacherEmail: tEmail } });
    }

    if (action === 'enrol') {
      if (!me.manage) return fail(403, 'manager');
      const E = b.enrol || {}, now = new Date().toISOString(), by = me.name || me.email;
      const email = str(E.email, 120).toLowerCase(), name = str(E.name, 100);
      if (!name) return fail(400, 'name');
      if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(email)) return fail(400, 'email');
      const level = ['b1', 'b2', 'c1'].includes(E.level) ? E.level : '';
      const people = (await store.get('crm/people', { type: 'json' })) || {};
      if (Object.values(people).some(p => p && p.kind === 'teacher' && String(p.email || '').toLowerCase() === email)) return fail(409, 'teacher_email');
      const old = Object.values(people).find(p => p && p.kind !== 'teacher' && String(p.email || '').trim().toLowerCase() === email) || null;
      const id = old ? old.id : 'p-' + uid();
      const person = { ...(old || {}), id, kind: 'student', name, phone: str(E.phone, 40) || (old && old.phone) || '', email, level: level || (old && old.level) || '',
        since: (old && old.since) || now.slice(0, 10), note: old ? old.note || '' : str(E.note, 500), active: true, at: now, by };
      delete person.trialOnly;
      // the first payment, checked before anything is saved
      let payment = null;
      const pkgs = await getPkgs(), P = pkgs.find(x => x.id === E.pkg);
      if (P) {
        const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(E.month || '') ? E.month : now.slice(0, 7);
        if (P.addon) return fail(400, 'addon_first');
        const status = ['paid', 'partial', 'due', 'overdue'].includes(E.status) ? E.status : 'paid';
        const list = await read(id, 'payments');
        const mine = new Set(Array.from({ length: lengthOf(P) }, (_, i) => addMonth(month, i)));
        if (Object.keys(coverage(pkgs, list)).some(m => mine.has(m))) return fail(409, 'month_taken');
        payment = { id: uid(), month, pkg: P.id, amount: Math.max(0, Math.round((E.amount === '' || E.amount == null ? +P.price : +E.amount || 0) * 100) / 100), status, note: 'Enrolled',
          ...(status === 'paid' ? { paid: now.slice(0, 10), next: dueAfter(now.slice(0, 10), lengthOf(P)) } : {}) };
        await write(id, 'payments', list.concat(payment).sort((x, y) => y.month.localeCompare(x.month)));
      }
      people[id] = person;
      await store.setJSON('crm/people', people);
      let teacher = null;
      if (E.teacher && ID.test(E.teacher.id || '')) {
        const A = await getAssign(); teacher = { id: E.teacher.id, name: str(E.teacher.name, 100) }; A[id] = teacher;
        await store.setJSON('crm/assign', A);
      }
      let lead = null;
      if (E.lead && (ID.test(E.lead) || /^[a-z0-9]{6,40}$/i.test(E.lead))) {
        lead = leadOut(await store.get(`leads/${E.lead}`, { type: 'json' }));
        if (lead) {
          lead.history = (lead.history || []).concat({ at: now, by, from: lead.stage, to: 'scheduled', note: 'Enrolled as a student' }).slice(-100);
          Object.assign(lead, { stage: 'scheduled', follow: '', updated: now, student: id, enrolled: true, email: lead.email || email });
          await store.setJSON(`leads/${lead.id}`, lead);
        }
      }
      let invite = { sent: false, exists: false, why: 'off' };
      if (E.invite) invite = await identityInvite(email, ['student'].concat(person.level ? [person.level] : [])).catch(() => ({ sent: false, exists: false, why: 'invite_failed' }));
      return json(200, { person, teacher, payment, lead, invite });
    }

    if (action === 'room-save') {                     // a teacher's own class room link, used by their lessons without a link
      const link = str(b.link, 500);
      if (link && !/^https:\/\/\S+$/i.test(link)) return fail(400, 'link');
      const who = b.teacher ? (me.manage && ID.test(b.teacher) ? b.teacher : null) : me.id;   // the CEO, admin or a manager set anyone's
      if (!who) return fail(403, 'manager');
      const rooms = await getRooms();
      if (link) rooms[who] = link; else delete rooms[who];
      await store.setJSON('crm/rooms', rooms);
      return json(200, { room: rooms[who] || '', teacher: who });
    }

    if (action === 'group-save' || action === 'group-delete') {   // CEO, admin, managers
      if (!me.manage) return fail(403, 'manager');
      const all = (await store.get('crm/groups', { type: 'json' })) || {};
      const G0 = b.group || {}, id = ID.test(G0.id || '') && all[G0.id] ? G0.id : null, old = id ? all[id] : null;
      const now = Date.now(), until = now + 35 * 864e5;
      // future, not yet marked lessons this group made for a student
      const clear = async (sid, gid) => { const list = await read(sid, 'schedule');
        const keep = list.filter(l => !(l.group === gid && (!l.status || l.status === 'planned') && Date.parse(l.start) >= now));
        if (keep.length !== list.length) await write(sid, 'schedule', keep); };
      if (action === 'group-delete') {
        if (!old) return fail(404, 'group');
        await Promise.all(old.members.map(m => clear(m, id)));
        delete all[id]; await store.setJSON('crm/groups', all);
        return json(200, { ok: true });
      }
      const people = (await store.get('crm/people', { type: 'json' })) || {};
      const tz = GROUP_TZ.includes(G0.tz) ? G0.tz : 'Asia/Tashkent';
      const slots = (Array.isArray(G0.slots) ? G0.slots : []).slice(0, 7).map(x => ({ day: Math.min(7, Math.max(1, Math.round(+x.day) || 1)),
        time: /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time || '') ? x.time : '18:00', minutes: Math.min(180, Math.max(30, Math.round(+x.minutes) || 60)) }));
      const members = [...new Set((Array.isArray(G0.members) ? G0.members : []).filter(m => ID.test(m) && !(people[m] && people[m].kind === 'teacher')))].slice(0, 30);
      const tp = G0.teacher && people[G0.teacher] && people[G0.teacher].kind === 'teacher' ? people[G0.teacher] : null;
      const teacher = tp ? { id: tp.id, name: tp.name } : G0.teacher && ID.test(G0.teacher) ? { id: G0.teacher, name: str(G0.teacherName, 100) } : null;
      const group = { id: id || uid(), name: str(G0.name, 80) || 'Group', plan: str(G0.plan, 40), level: ['b1', 'b2', 'c1'].includes(G0.level) ? G0.level : '',
        teacher, tz, slots, members, created: old ? old.created : new Date().toISOString(), updated: new Date().toISOString(), until: new Date(until).toISOString(), by: me.name || me.email };
      if (!slots.length) return fail(400, 'slots');
      // lessons for the next 5 weeks: the same times for every member, marked with the group
      const times = groupTimes(slots, tz, now, until), title = `Group: ${group.name}`;
      let made = 0;
      await Promise.all([...new Set(members.concat(old ? old.members : []))].map(async m => {
        const list = await read(m, 'schedule');
        let keep = list.filter(l => !(l.group === group.id && (!l.status || l.status === 'planned') && Date.parse(l.start) >= now));
        if (members.includes(m)) {
          const taken = new Set(keep.filter(l => l.group === group.id).map(l => Date.parse(l.start)));
          const fresh = times.filter(x => !taken.has(x.t)).map(x => ({ id: uid(), start: new Date(x.t).toISOString(), minutes: x.minutes, title, link: '', note: '', kind: 'teach', status: 'planned', teacher, tt: true, group: group.id }));
          made += fresh.length; keep = keep.concat(fresh);
        }
        await write(m, 'schedule', keep.sort((x, y) => Date.parse(x.start) - Date.parse(y.start)));
      }));
      if (teacher) { const A = await getAssign(); members.forEach(m => { if (!A[m]) A[m] = teacher; }); await store.setJSON('crm/assign', A); }
      all[group.id] = group; await store.setJSON('crm/groups', all);
      return json(200, { group, made });
    }
    if (action === 'club-save') {                     // CEO, admin, managers: times, Zoom link, host teachers
      if (!me.manage) return fail(403, 'manager');
      const club = clubClean(b.club || {}, await getClub());
      if (club.link && !/^https:\/\/\S+$/i.test(club.link)) return fail(400, 'link');
      await store.setJSON('crm/club', { ...club, updated: new Date().toISOString(), by: me.name || me.email });
      return json(200, { club });
    }
    if (action === 'club-mark') {                     // after a session: who came (adds a taught speaking lesson to each)
      const club = await getClub();
      if (!club.hosts.includes(me.id) && !me.manage) return fail(403, 'host');
      const startMs = Date.parse(b.start), now = Date.now();
      const real = clubTimes(club, now - 10 * 864e5, 12).some(x => Date.parse(x.start) === startMs);
      if (!real || startMs > now) return fail(400, 'session');
      const roster = await clubRoster(), ok = new Set(roster.map(r => r.id));
      const present = [...new Set((Array.isArray(b.present) ? b.present : []).filter(x => ok.has(x)))];
      const key = `club/att/${startMs}`, before = ((await store.get(key, { type: 'json' })) || {}).present || [];
      const id = 'club-' + startMs.toString(36), start = new Date(startMs).toISOString();
      const host = { id: me.id, name: me.name || me.email };
      await Promise.all([...new Set(before.concat(present))].map(async x => {
        const list = await read(x, 'schedule'), has = list.some(l => l.id === id);
        if (present.includes(x) && !has) await write(x, 'schedule', list.concat({ id, start, minutes: club.minutes, title: 'Speaking club', link: '', note: '', kind: 'speak', status: 'taught', teacher: host, club: true, marked: { by: host.name, at: new Date().toISOString() } }).sort((p, q) => Date.parse(p.start) - Date.parse(q.start)));
        if (!present.includes(x) && has) await write(x, 'schedule', list.filter(l => l.id !== id));
      }));
      /* teachers who joined and guests without an account: kept on the session's record only (no package hours, no lesson) */
      const teachers = [], seenT = new Set();
      (Array.isArray(b.teachers) ? b.teachers : []).forEach(t => { const tid = str(t && t.id, 64), nm = str(t && t.name, 80); if (ID.test(tid) && nm && !seenT.has(tid) && teachers.length < 40) { seenT.add(tid); teachers.push({ id: tid, name: nm }); } });
      const guests = [...new Set((Array.isArray(b.guests) ? b.guests : []).map(g => str(g, 80)).filter(Boolean))].slice(0, 40);
      await store.setJSON(key, { present, teachers, guests, by: host.name, at: new Date().toISOString() });
      return json(200, { present, teachers, guests });
    }

    const sid = target(b.student); if (!sid) return fail(400, 'student');
    const ASSIGN = await getAssign();
    if (!allowed(sid, ASSIGN)) return fail(403, 'not_your_student');
    const shown = async list => { const rooms = await getRooms(); return list.map(l => withRoom(l, sid, ASSIGN, rooms)); };

    if (action === 'assign') {                        // CEO, admin, account managers choose the student's teacher
      if (!me.manage) return fail(403, 'manager');
      const t = b.teacher;
      if (t && ID.test(t.id || '')) ASSIGN[sid] = { id: t.id, name: str(t.name, 100) }; else delete ASSIGN[sid];
      await store.setJSON('crm/assign', ASSIGN);
      return json(200, { teacher: ASSIGN[sid] || null });
    }

    if (action === 'lesson-start') {                  // Start class: the teacher opened the class room
      const list = await read(sid, 'schedule');
      const l = list.find(x => x.id === b.id); if (!l) return fail(404, 'lesson');
      if (me.limited && l.teacher && l.teacher.id !== me.id) return fail(403, 'not_your_lesson');
      if (!l.started) l.started = { by: me.name || me.email, at: new Date().toISOString() };
      if (!l.teacher) l.teacher = ASSIGN[sid] || (me.limited ? { id: me.id, name: me.name || me.email } : null);
      await write(sid, 'schedule', list);
      return json(200, { schedule: await shown(list) });
    }

    if (action === 'lesson-mark') {                   // after the lesson: taught, late cancel / no-show, cancelled in time
      if (!STATUSES.includes(b.status)) return fail(400, 'status');
      const list = await read(sid, 'schedule');
      const l = list.find(x => x.id === b.id); if (!l) return fail(404, 'lesson');
      if (me.limited && l.teacher && l.teacher.id !== me.id) return fail(403, 'not_your_lesson');
      l.status = b.status; l.marked = { by: me.name || me.email, at: new Date().toISOString() };
      if (b.status === 'taught' && l.started && !l.finished) l.finished = l.marked.at;   // Finish class
      if (!l.teacher) l.teacher = ASSIGN[sid] || (me.limited ? { id: me.id, name: me.name || me.email } : null);
      await write(sid, 'schedule', list);
      // the trial lesson marked: its lead moves on by itself (taught → Trial done; no-show → a note and a call today)
      if (l.trial && l.lead && /^[A-Za-z0-9-]{6,64}$/.test(l.lead)) {
        const lk = `leads/${l.lead}`, ld = leadOut(await store.get(lk, { type: 'json' }));
        if (ld && ['applied', 'reached', 'confirmed', 'trial', 'waitlist'].includes(ld.stage) && ['taught', 'late'].includes(b.status)) {
          const at = new Date().toISOString(), by = me.name || me.email;
          if (b.status === 'taught') { ld.history = (ld.history || []).concat({ at, by, ...(ld.stage !== 'trial' ? { from: ld.stage, to: 'trial' } : {}), note: 'Trial lesson given: send the payment instructions' }).slice(-100); ld.stage = 'trial'; }
          else ld.history = (ld.history || []).concat({ at, by, note: 'Missed the trial lesson' }).slice(-100);
          ld.follow = at.slice(0, 10); ld.updated = at; await store.setJSON(lk, ld);
        }
      }
      return json(200, { schedule: await shown(list) });
    }

    if (action === 'lesson-save') {
      const l = b.lesson || {};
      const start = new Date(l.start);
      if (isNaN(start)) return fail(400, 'start');
      const link = str(l.link, 500);
      if (link && !/^https?:\/\//i.test(link)) return fail(400, 'link');
      const list = await read(sid, 'schedule');
      const old = list.find(x => x.id === l.id);
      if (me.limited && old && old.teacher && old.teacher.id !== me.id) return fail(403, 'not_your_lesson');
      const tIn = l.teacher && ID.test(l.teacher.id || '') ? { id: l.teacher.id, name: str(l.teacher.name, 100) } : null;
      const teacher = me.limited ? { id: me.id, name: me.name || me.email } : tIn || (old && old.teacher) || ASSIGN[sid] || null;
      const item = { id: old ? old.id : uid(), start: start.toISOString(),
        minutes: Math.min(240, Math.max(15, +l.minutes || 60)), title: str(l.title, 140), link, note: str(l.note, 500),
        kind: PARTS.includes(l.kind) ? l.kind : (old && old.kind) || 'teach', status: STATUSES.includes(l.status) ? l.status : (old && old.status) || 'planned',
        teacher, ...(old && old.marked ? { marked: old.marked } : {}),
        ...(old && (old.tt || old.ttFrom) ? { ttFrom: old.ttFrom || old.start } : {}),
        ...(old && old.trial ? { trial: true, lead: old.lead || '' } : {}) };   // changed by hand: the timetable leaves it, and its slot, alone
      const next = list.filter(x => x.id !== item.id).concat(item).sort((x, y) => Date.parse(x.start) - Date.parse(y.start));
      await write(sid, 'schedule', next);
      return json(200, { schedule: await shown(next) });
    }
    if (action === 'lesson-delete') {
      const list = await read(sid, 'schedule'), gone = list.find(x => x.id === b.id);
      if (me.limited && gone && gone.teacher && gone.teacher.id !== me.id) return fail(403, 'not_your_lesson');
      const next = list.filter(x => x.id !== b.id);
      await write(sid, 'schedule', next);
      return json(200, { schedule: await shown(next) });
    }

    /* weekly timetable: the browser turns the pattern into one month of lessons (in the chosen time zone);
       future lessons made by the timetable and not yet marked or changed by hand are replaced */
    if (action === 'timetable-apply') {
      const T0 = b.timetable || {};
      const slots = (Array.isArray(T0.slots) ? T0.slots : []).slice(0, 14).map(x => ({ day: Math.min(7, Math.max(1, Math.round(+x.day) || 1)),
        time: /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time || '') ? x.time : '18:00', minutes: Math.min(240, Math.max(15, Math.round(+x.minutes) || 60)), kind: PARTS.includes(x.kind) ? x.kind : 'teach' }));
      const from = Date.parse(b.from), to = Date.parse(b.to), now = Date.now();
      if (isNaN(from) || isNaN(to) || to <= from || to - from > 32 * 864e5) return fail(400, 'month');
      const tIn = b.teacher && ID.test(b.teacher.id || '') ? { id: b.teacher.id, name: str(b.teacher.name, 100) } : null;
      const teacher = me.limited ? { id: me.id, name: me.name || me.email } : tIn || ASSIGN[sid] || null;
      const made = (Array.isArray(b.lessons) ? b.lessons : []).slice(0, 62).map(x => ({ start: new Date(x.start), minutes: Math.min(240, Math.max(15, Math.round(+x.minutes) || 60)), kind: PARTS.includes(x.kind) ? x.kind : 'teach' }))
        .filter(x => !isNaN(x.start) && +x.start >= Math.max(now, from) && +x.start < to)
        .map(x => ({ id: uid(), start: x.start.toISOString(), minutes: x.minutes, title: '', link: '', note: '', kind: x.kind, status: 'planned', teacher, tt: true }));
      const list = await read(sid, 'schedule');
      // group lessons are the group's; this student's own timetable lessons from this month on follow the new pattern
      const keep = list.filter(l => !(l.tt && !l.group && (!l.status || l.status === 'planned') && Date.parse(l.start) >= Math.max(now, from)));
      const taken = new Set(keep.flatMap(l => [Date.parse(l.start), l.ttFrom ? Date.parse(l.ttFrom) : NaN]));
      const fresh = made.filter(x => !taken.has(Date.parse(x.start)));
      const next = keep.concat(fresh).sort((x, y) => Date.parse(x.start) - Date.parse(y.start));
      const timetable = { slots, tz: str(T0.tz, 60) || 'Asia/Tashkent', teacher, updated: new Date().toISOString(), until: new Date(to).toISOString(), by: me.name || me.email };
      await Promise.all([write(sid, 'schedule', next), store.setJSON(`s/${sid}/timetable`, timetable)]);
      const more = await refillStudent(store, sid).catch(() => 0);   // and on, 5 weeks ahead
      const after = more ? await read(sid, 'schedule') : next;
      return json(200, { schedule: await shown(after), timetable: (await store.get(`s/${sid}/timetable`, { type: 'json' })) || timetable, made: fresh.length + more, removed: list.length - keep.length });
    }

    if (action === 'hw-save') {
      const h = b.homework || {};
      const title = str(h.title, 140); if (!title) return fail(400, 'title');
      const list = await read(sid, 'homework');
      const old = list.find(x => x.id === h.id);
      const due = h.due && !isNaN(new Date(h.due)) ? str(h.due, 10) : '';
      const book = /^(b1|b2|c1)-\d{1,2}$/.test(h.book || '') ? h.book : (old && old.book) || '';
      const item = { ...(old || { id: uid(), created: new Date().toISOString() }), title, text: str(h.text, 6000), due, ...(book ? { book } : {}) };
      const next = old ? list.map(x => x.id === item.id ? item : x) : [item, ...list];
      await write(sid, 'homework', next);
      return json(200, { homework: next });
    }
    if (action === 'hw-delete') {
      const list = await read(sid, 'homework');
      const gone = list.find(x => x.id === b.id);
      if (gone && gone.submission) await Promise.all((gone.submission.files || []).map(f => store.delete(f.key)));
      const next = list.filter(x => x.id !== b.id);
      await write(sid, 'homework', next);
      return json(200, { homework: next });
    }
    if (action === 'review') {
      const list = await read(sid, 'homework');
      const hw = list.find(x => x.id === b.id);
      if (!hw || !hw.submission) return fail(404, 'homework');
      const score = b.score === '' || b.score == null ? null : Math.min(10, Math.max(1, Math.round(+b.score)));
      hw.review = { score: Number.isFinite(score) ? score : null, feedback: str(b.feedback, 4000), at: new Date().toISOString(), by: me.email };
      await write(sid, 'homework', list);
      return json(200, { homework: list });
    }

    if (action === 'pay-save' || action === 'pay-delete') {
      if (!me.money) return fail(403, 'admin');
      const list = await read(sid, 'payments');
      if (action === 'pay-delete') {
        const next = list.filter(x => x.id !== b.id);
        await write(sid, 'payments', next);
        return json(200, { payments: next });
      }
      const p = b.payment || {};
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(p.month || '')) return fail(400, 'month');
      if (!['paid', 'partial', 'due', 'overdue'].includes(p.status)) return fail(400, 'status');
      const pkgs = await getPkgs();
      const pkg = pkgs.some(x => x.id === p.pkg) ? p.pkg : '';
      if (pkg && !pkgs.find(x => x.id === pkg).addon) {   // one package per month (add-ons stack on top): a 3-month package takes 3 months
        const mine = new Set(Array.from({ length: lengthOf(pkgs.find(x => x.id === pkg)) }, (_, i) => addMonth(p.month, i)));
        const other = coverage(pkgs, list.filter(x => x.id !== p.id));
        if (Object.keys(other).some(m => mine.has(m))) return fail(409, 'month_taken');
      }
      const item = { id: p.id && list.some(x => x.id === p.id) ? p.id : uid(), month: p.month, pkg,
        amount: Math.max(0, Math.round((+p.amount || 0) * 100) / 100), status: p.status, note: str(p.note, 300),
        paid: /^\d{4}-\d{2}-\d{2}$/.test(p.paid || '') ? p.paid : '', next: /^\d{4}-\d{2}-\d{2}$/.test(p.next || '') ? p.next : '' };
      const next = list.filter(x => x.id !== item.id).concat(item).sort((x, y) => y.month.localeCompare(x.month));
      await write(sid, 'payments', next);
      return json(200, { payments: next });
    }

    return fail(400, 'action');
  } catch (e) {
    console.error(e);
    return fail(500, 'server');
  }
};

export const config = { path: '/api/academy' };
