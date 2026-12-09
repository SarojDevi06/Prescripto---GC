// Multilingual Clinic Rules & Emergency Triage Engine for Prescripto
// Supports English, Hindi, Hinglish, Punjabi, Urdu, Bengali, Tamil, Telugu, Marathi, Gujarati, Malayalam, Kannada, Odia.

export const DISCLAIMER_EN =
    'I am an AI healthcare assistant, not a doctor. This guidance is for educational and appointment triage purposes only, not a medical diagnosis or prescription. Always consult a qualified medical doctor.'

export const DISCLAIMER_HI =
    'मैं एक एआई स्वास्थ्य सहायक हूँ, डॉक्टर नहीं। यह जानकारी केवल मार्गदर्शन और अपॉइंटमेंट सहायता के लिए है, चिकित्सीय निदान या नुस्खा नहीं। कृपया हमेशा एक योग्य डॉक्टर से परामर्श करें।'

export const DISCLAIMER_HINGLISH =
    'Main ek AI health assistant hoon, doctor nahi. Yeh jaankari sirf guidance aur appointment assistance ke liye hai, medical diagnosis ya prescription nahi. Kripya kisi qualified doctor se consult karein.'

export const DISCLAIMER_PA =
    'ਮੈਂ ਇੱਕ ਏਆਈ ਸਿਹਤ ਸਹਾਇਕ ਹਾਂ, ਕੋਈ ਡਾਕਟਰ ਨਹੀਂ। ਇਹ ਮਾਰਗਦਰਸ਼ਨ ਸਿਰਫ਼ ਸਿੱਖਿਆ ਅਤੇ ਮੁਲਾਕਾਤ ਲਈ ਹੈ, ਡਾਕਟਰੀ ਨਿਦਾਨ ਜਾਂ ਦਵਾਈ ਨਹੀਂ। ਕਿਰਪਾ ਕਰਕੇ ਹਮੇਸ਼ਾ ਇੱਕ ਯੋਗ ਡਾਕਟਰ ਨਾਲ ਸਲਾਹ ਕਰੋ।'

export const DISCLAIMERS = {
    en: DISCLAIMER_EN,
    hi: DISCLAIMER_HI,
    hinglish: DISCLAIMER_HINGLISH,
    pa: DISCLAIMER_PA,
    bn: 'আমি একজন এআই স্বাস্থ্য সহকারী, ডাক্তার নই। এই নির্দেশিকা শুধুমাত্র পরামর্শের জন্য, কোনো চিকিৎসা বা প্রেসক্রিপশন নয়। সর্বদা একজন যোগ্য ডাক্তারের পরামর্শ নিন।',
    ta: 'நான் ஒரு AI சுகாதார உதவியாளர், மருத்துவர் அல்ல. இந்த வழிகாட்டல் ஆலோசனைக்காக மட்டுமே. எப்போதும் தகுதிவாய்ந்த மருத்துவரை அணுகவும்.',
    te: 'నేను AI ఆరోగ్య సహాయకుడిని, వైద్యుడిని కాదు. ఈ మార్గదర్శకత్వం కేవలం అవగాహన కోసం మాత్రమే. దయచేసి ఎల్లప్పుడూ అర్హత కలిగిన వైద్యుడిని సంప్రదించండి.',
    mr: 'मी एक एआय आरोग्य सहाय्यक आहे, डॉक्टर नाही. हे मार्गदर्शन केवळ माहितीसाठी आहे. कृपया नेहमी पात्र डॉक्टरांचा सल्ला घ्या.',
    gu: 'હું એઆઈ હેલ્થ આસિસ્ટન્ટ છું, ડૉક્ટર નથી. આ માર્ગદર્શન ફક્ત શૈક્ષણિક હેતુ માટે છે. કૃપા કરીને હંમેશા લાયકાત ધરાવતા ડૉક્ટરની સલાહ લો.',
    ur: 'میں ایک اے آئی ہیلتھ اسسٹنٹ ہوں، ڈاکٹر نہیں۔ یہ رہنمائی صرف معلومات کے لیے ہے۔ ہمیشہ کسی مستند ڈاکٹر سے رجوع کریں۔'
}

export const DISCLAIMER = DISCLAIMER_EN

// Multilingual emergency keywords
const emergencyWords = [
    // English
    'chest pain', 'heart attack', "can't breathe", 'cannot breathe', 'difficulty breathing',
    'short of breath', 'severe bleeding', 'unconscious', 'fainted', 'stroke',
    'seizure', 'fits', 'poisoning', 'overdose', 'suicide', 'suicidal', 'kill myself', 'end my life',
    // Hindi & Hinglish
    'chhati me dard', 'chhati dard', 'seene me dard', 'seene me tez dard', 'dil ka daura', 'saans nahi aa rahi',
    'saans lene me takleef', 'behosh', 'khoon beh raha hai', 'zeher', 'khudkushi', 'jaan dena chahta hu',
    'mar jana chahta hu', 'khoon ki ulti', 'chakkar aake gir gaya', 'heart attack',
    'छाती में दर्द', 'छाती में बहुत तेज दर्द', 'सांस नहीं आ रही', 'सांस लेने में तकलीफ', 'बेहोश', 'दिल का दौरा', 'खून बह रहा है',
    // Punjabi
    'chhati vich dard', 'saah nahi aa reha', 'saah lene ch takleef', 'behosh ho gaya', 'khudkushi',
    'ਛਾਤੀ ਵਿੱਚ ਦਰਦ', 'ਸਾਹ ਲੈਣ ਚ ਤਕਲੀਫ', 'ਸਾਹ ਨਹੀਂ ਆ ਰਿਹਾ', 'ਬੇਹੋਸ਼'
]

const selfHarmWords = [
    'suicide', 'suicidal', 'kill myself', 'end my life', 'khudkushi', 'mar jana chahta hu',
    'jaan dena chahta hu', 'khud ko marna', 'zeher kha liya', 'आत्महत्या', 'ਤਸਕਲੀ', 'தற்கொலை'
]

// Symptom mappings across English, Hindi, Hinglish, Punjabi
const symptomRules = [
    {
        speciality: 'Dermatologist',
        words: [
            'skin', 'rash', 'acne', 'pimple', 'itch', 'itching', 'hair fall', 'hair loss', 'dandruff',
            'eczema', 'allergy', 'khujli', 'chamdi', 'daane', 'muhase', 'baal jhadna', 'jhaiyan',
            'khurak', 'chamdi rog', 'daad', 'fungal',
            'त्वचा', 'खुजली', 'दाने', 'मुंहासे', 'बाल झड़ना', 'चमड़ी'
        ]
    },
    {
        speciality: 'Gynecologist',
        words: [
            'pregnan*', 'period', 'periods', 'menstrual', 'pcos', 'ovary', 'vaginal', 'menopause',
            'garbhavastha', 'mahina', 'mahavari', 'pcode', 'periods nahi aa rahe', 'periods late', 'bleeding',
            'गर्भावस्था', 'माहवारी', 'पीरियड'
        ]
    },
    {
        speciality: 'Pediatricians',
        words: [
            'my child', 'my baby', 'infant', 'toddler', 'newborn', 'my son', 'my daughter', 'kid', 'kids',
            'bacha', 'bacche', 'mera beta', 'meri beti', 'navjaat', 'chhota bacha', 'bal rog',
            'बच्चा', 'शिशु', 'नवजात'
        ]
    },
    {
        speciality: 'Neurologist',
        words: [
            'migraine', 'headache', 'dizziness', 'dizzy', 'numbness', 'tingling', 'memory loss', 'tremor',
            'seizure', 'sar dard', 'sir dard', 'sir ghumna', 'chakkar', 'aadhakpari', 'haath paanv sunn',
            'kamzori', 'jhatke aana',
            'सिरदर्द', 'सिर दर्द', 'माइग्रेन', 'चक्कर', 'ਸਿਰ ਦਰਦ'
        ]
    },
    {
        speciality: 'Gastroenterologist',
        words: [
            'stomach', 'abdominal', 'acidity', 'vomit', 'vomiting', 'nausea', 'diarrhea', 'diarrhoea',
            'constipation', 'gas', 'bloating', 'heartburn', 'indigestion', 'liver', 'pet dard', 'kabz',
            'ulti', 'dast', 'pait dard', 'khatta dakar', 'jalan', 'jaundice', 'peeliya',
            'पेट दर्द', 'गैस', 'उल्टी', 'दस्त', 'कब्ज', 'एसिडिटी', 'ਪੇਟ ਦਰਦ', 'ਉਲਟੀ'
        ]
    },
    {
        speciality: 'Cardiologist',
        words: [
            'chest pain', 'palpitation', 'blood pressure', 'heart', 'cholesterol', 'bp', 'dil', 'dhadkan',
            'high bp', 'dil ki bimari', 'hyper tension',
            'दिल की धड़कन', 'हाई बीपी'
        ]
    },
    {
        speciality: 'Orthopedic',
        words: [
            'joint', 'bone', 'fracture', 'back pain', 'knee', 'shoulder', 'neck pain', 'sprain', 'arthritis',
            'haddi', 'jod', 'kamar dard', 'ghutne me dard', 'ghutna', 'moch', 'gardandard', 'slip disc',
            'joran da dard',
            'हड्डी', 'जोड़ों का दर्द', 'कमर दर्द', 'घुटने'
        ]
    },
    {
        speciality: 'ENT',
        words: [
            'ear', 'ears', 'throat', 'sinus', 'nose', 'tonsil', 'hearing', 'kaan', 'gala', 'naak',
            'gale me kharash', 'sinusitis', 'kaan me dard', 'ooncha sunna',
            'कान', 'गला', 'नाक'
        ]
    },
    {
        speciality: 'Ophthalmologist',
        words: [
            'eye', 'eyes', 'vision', 'blurred', 'cataract', 'aankh', 'aankhein', 'dhundhla', 'motiyabind',
            'nazar kamzor', 'chashma', 'akha da dard',
            'आंख', 'आंखें', 'धुंधला', 'मोतियाबिंद'
        ]
    },
    {
        speciality: 'Dentist',
        words: [
            'tooth', 'teeth', 'dental', 'gum', 'cavity', 'daant', 'daant dard', 'masoodhe', 'dand dard', 'kida',
            'दांत', 'मसूड़े', 'ਦੰਦ'
        ]
    },
    {
        speciality: 'Psychiatrist',
        words: [
            'anxiety', 'depress*', 'stress', 'panic', 'insomnia', "can't sleep", 'mental health', 'low mood',
            'tanav', 'neend nahi aana', 'ghabrahat', 'depression', 'udas', 'pareshani',
            'तनाव', 'घबराहट', 'डिप्रेशन'
        ]
    },
    {
        speciality: 'General physician',
        words: [
            'fever', 'cold', 'cough', 'flu', 'fatigue', 'tired', 'weakness', 'body pain', 'sore throat',
            'infection', 'diabetes', 'weight', 'bukhar', 'zukaam', 'khansi', 'nazla', 'sugar', 'kamzori',
            'badan dard', 'thakan', 'tapa',
            'बुखार', 'खांसी', 'जुकाम', 'थकान', 'ਕੰਬਣੀ', 'ਬੁਖਾਰ'
        ]
    }
]

// Language auto-detection heuristics
export const detectLanguage = (text = '') => {
    const raw = String(text || '').trim()
    if (!raw) return 'en'

    // Devanagari script (Hindi, Marathi)
    if (/[\u0900-\u097F]/.test(raw)) return 'hi'
    // Gurmukhi script (Punjabi)
    if (/[\u0A00-\u0A7F]/.test(raw)) return 'pa'
    // Bengali script
    if (/[\u0980-\u09FF]/.test(raw)) return 'bn'
    // Tamil script
    if (/[\u0B80-\u0BFF]/.test(raw)) return 'ta'
    // Telugu script
    if (/[\u0C00-\u0C7F]/.test(raw)) return 'te'
    // Gujarati script
    if (/[\u0A80-\u0AFF]/.test(raw)) return 'gu'
    // Malayalam script
    if (/[\u0D00-\u0D7F]/.test(raw)) return 'ml'
    // Kannada script
    if (/[\u0C80-\u0CFF]/.test(raw)) return 'kn'
    // Odia script
    if (/[\u0B00-\u0B7F]/.test(raw)) return 'or'
    // Arabic/Urdu script
    if (/[\u0600-\u06FF]/.test(raw)) return 'ur'

    // Roman script: check for Hinglish / Punjabi loan words
    const lower = raw.toLowerCase()
    const hinglishMarkers = [
        'mujhe', 'mera', 'meri', 'mere', 'kya', 'hai', 'hain', 'nahi', 'raha', 'rahi', 'dard', 'kaun',
        'kripya', 'dawa', 'dawakhana', 'pichle', 'din', 'se', 'ho', 'gaya', 'aur', 'karein', 'saans',
        'sar', 'sir', 'bukhar', 'khansi', 'pet', 'jankari', 'chhati', 'doctor', 'batao', 'chahiye'
    ]
    const hitCount = hinglishMarkers.filter((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower)).length
    if (hitCount >= 2 || (hitCount === 1 && /^(mujhe|mera|kya|kripya)\b/i.test(lower))) {
        return 'hinglish'
    }

    return 'en'
}

// Help topics for Prescripto website functionality
const helpTopics = [
    {
        words: ['how to book', 'book appointment', 'book an appointment', 'make appointment', 'how do i book', 'booking', 'appointment kaise book kare', 'booking kivve kariye'],
        answer: 'To book: 1) Open "Doctors" and pick a doctor. 2) Choose an available date and time. 3) Confirm the booking. The doctor then accepts your request, and you can follow its status in "My appointments".'
    },
    {
        words: ['cancel*', 'cancel', 'cancellation', 'appointment cancel', 'cancel kaise kare'],
        answer: 'Open "My appointments" and press Cancel on a Pending or Confirmed appointment. The doctor is told automatically and the time becomes free for others.'
    },
    {
        words: ['reschedule', 'change time', 'change date', 'change my appointment'],
        answer: 'In "My appointments" choose Reschedule, then pick a new date and time. The doctor will be asked to confirm the new time again.'
    },
    {
        words: ['status', 'pending', 'confirmed', 'rejected', 'no-show', 'no show', 'completed'],
        answer: 'Pending means the doctor has not answered yet. Confirmed means the doctor accepted. Rejected means the doctor could not accept it. Completed means the visit is done. Cancelled means it was cancelled. No-Show means the patient did not arrive.'
    },
    {
        words: ['pay', 'payment', 'fee', 'fees', 'cost', 'price', 'refund', 'paise', 'fees kitni hai'],
        answer: 'The consultation fee is shown on every doctor card and is set by the doctor. You can pay online after booking (if enabled) or pay at the clinic. If you cancel a paid appointment, a refund is marked as pending for the admin to process.'
    },
    {
        words: ['wait', 'queue', 'waiting time', 'turn'],
        answer: 'On the day of your visit, "My appointments" shows your place in the clinic queue and an estimated waiting time. The estimate is the number of patients before you multiplied by the doctor\'s time per patient.'
    },
    {
        words: ['reliab*', 'trust', 'rating'],
        answer: 'The reliability score of a doctor is calculated from real appointment records: completed visits compared with appointments the doctor cancelled. It appears only after the doctor has enough finished appointments.'
    },
    {
        words: ['i am a doctor', 'doctor registration', 'register as doctor', 'join as doctor', 'list my clinic'],
        answer: 'Doctors can register from the "Doctor" login page by choosing "Register as doctor". You add your hospital or clinic details, and the admin approves your account before you can accept appointments.'
    },
    {
        words: ['register', 'sign up', 'signup', 'create account', 'account'],
        answer: 'Press "Create account" at the top of the website, enter your name, email and a password with at least 8 characters, and you are logged in.'
    },
    {
        words: ['login', 'log in', 'sign in', 'password'],
        answer: 'Use "Sign in" at the top. Patients, doctors and admins each have their own tab on the login page.'
    },
    {
        words: ['hospital', 'clinic', 'location'],
        answer: 'Each doctor card shows the hospital or clinic where the doctor practices. You can also search doctors by location on the Doctors page.'
    },
    {
        words: ['prescription', 'upload prescription', 'prescription kaise upload kare', 'dawa parchi'],
        answer: 'You can upload your prescription directly in this AI Assistant using the "Upload Prescription" button (supports JPG, PNG, and PDF). The assistant will extract medicine details and allow you to save it securely to your account.'
    }
]

const matchesWord = (text, word) => {
    const isStem = word.endsWith('*')
    const cleanWord = isStem ? word.slice(0, -1) : word
    const escaped = cleanWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

    // If word contains non-ASCII characters (e.g. Devanagari, Gurmukhi), match as substring or word boundary
    if (/[^\x00-\x7F]/.test(cleanWord)) {
        return text.includes(cleanWord.toLowerCase())
    }

    const pattern = isStem ? `\\b${escaped}` : `\\b${escaped}\\b`
    return new RegExp(pattern, 'i').test(text)
}

const includesAny = (text, words) => words.some((word) => matchesWord(text, word))

export const getAssistantReply = (message = '', preferredLanguage = 'auto') => {
    const raw = String(message || '').trim()
    const lower = raw.toLowerCase()

    const detectedLang = preferredLanguage !== 'auto' ? preferredLanguage : detectLanguage(raw)
    const disclaimer = DISCLAIMERS[detectedLang] || DISCLAIMERS.en

    if (!raw) {
        const emptyMsg =
            detectedLang === 'hi'
                ? 'कृपया अपना प्रश्न लिखें।'
                : detectedLang === 'hinglish'
                ? 'Kripya apna sawal likhein.'
                : detectedLang === 'pa'
                ? 'ਕਿਰਪਾ ਕਰਕੇ ਆਪਣਾ ਸਵਾਲ ਲਿਖੋ।'
                : 'Please type your health question.'
        return { type: 'empty', reply: emptyMsg, specialities: [], languageDetected: detectedLang, disclaimer }
    }

    // 1. Emergency detection
    if (includesAny(lower, emergencyWords)) {
        let reply =
            '⚠️ This sounds like an emergency! Please immediately dial 112 (National Emergency) or 102 (Ambulance), or visit the nearest hospital emergency room without delay. Do not wait for an online appointment.'

        if (includesAny(lower, selfHarmWords)) {
            reply =
                'We care about your safety. You are not alone. Please reach out immediately: Call 112 for immediate danger, or call Tele-MANAS (Govt. of India mental health helpline) at 14416 (Toll-Free, 24/7). Please talk to someone you trust.'
        } else if (detectedLang === 'hi') {
            reply =
                '⚠️ यह एक आपातकालीन (Emergency) स्थिति हो सकती है! कृपया तुरंत 112 (राष्ट्रीय आपातकाल) या 102 (एम्बुलेंस) पर कॉल करें या नजदीकी अस्पताल के इमरजेंसी विभाग में जाएं। ऑनलाइन अपॉइंटमेंट का इंतजार न करें।'
        } else if (detectedLang === 'hinglish') {
            reply =
                '⚠️ Yeh ek Emergency ho sakti hai! Kripya turant 112 (National Emergency) ya 102 (Ambulance) par call karein ya paas ke hospital emergency me jayein. Online appointment ka intezar na karein.'
        } else if (detectedLang === 'pa') {
            reply =
                '⚠️ ਇਹ ਇੱਕ ਐਮਰਜੈਂਸੀ ਸਥਿਤੀ ਹੋ ਸਕਦੀ ਹੈ! ਕਿਰਪਾ ਕਰਕੇ ਤੁਰੰਤ 112 ਜਾਂ 102 ਤੇ ਕਾਲ ਕਰੋ ਜਾਂ ਨਜ਼ਦੀਕੀ ਹਸਪਤਾਲ ਦੇ ਐਮਰਜੈਂਸੀ ਵਿਭਾਗ ਵਿੱਚ ਜਾਓ।'
        }

        return {
            type: 'emergency',
            reply,
            specialities: [],
            languageDetected: detectedLang,
            disclaimer
        }
    }

    // 2. Website Help Topics
    const topic = helpTopics.find((item) => includesAny(lower, item.words))
    if (topic) {
        return {
            type: 'help',
            reply: topic.answer,
            specialities: [],
            languageDetected: detectedLang,
            disclaimer
        }
    }

    // 3. Symptoms to Speciality mapping
    const matchedSpecialities = symptomRules
        .filter((rule) => includesAny(lower, rule.words))
        .map((rule) => rule.speciality)

    const specialities = [...new Set(matchedSpecialities)].slice(0, 3)

    if (specialities.length > 0) {
        let reply = `Based on the symptoms described, patients typically consult: ${specialities.join(', ')}. If symptoms are general or unclear, a General Physician is recommended as a first consultation.`

        if (detectedLang === 'hi') {
            reply = `आपके द्वारा बताए गए लक्षणों के लिए आमतौर पर ${specialities.join(', ')} से परामर्श लिया जाता है। यदि आप सुनिश्चित नहीं हैं, तो जनरल फिजिशियन (General Physician) से शुरुआत करना सुरक्षित रहेगा। नीचे उपलब्ध डॉक्टर देखें:`
        } else if (detectedLang === 'hinglish') {
            reply = `Aapke bataye gaye symptoms ke liye aamtaur par ${specialities.join(', ')} se consult kiya jata hai. Agar aap sure nahi hain toh General Physician se consult karna behtar rahega. Aap niche verified doctors dekh sakte hain:`
        } else if (detectedLang === 'pa') {
            reply = `ਦੱਸੇ ਗਏ ਲੱਛਣਾਂ ਲਈ ਆਮ ਤੌਰ ਤੇ ${specialities.join(', ')} ਨਾਲ ਸੰਪਰਕ ਕੀਤਾ ਜਾਂਦਾ ਹੈ। ਜੇ ਤੁਹਾਨੂੰ ਯਕੀਨ ਨਹੀਂ ਹੈ, ਤਾਂ ਜਨਰਲ ਫਿਜ਼ੀਸ਼ੀਅਨ (General Physician) ਨਾਲ ਸ਼ੁਰੂਆਤ ਕਰੋ।`
        }

        return {
            type: 'speciality',
            reply,
            specialities,
            languageDetected: detectedLang,
            disclaimer
        }
    }

    // 4. Greetings
    if (includesAny(lower, ['hello', 'hi', 'hey', 'namaste', 'sat sri akal', 'adaab', 'pranam', 'good morning', 'good evening', 'नमस्ते', 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ'])) {
        let greeting =
            'Hello! I am your Prescripto AI Health Assistant. I can help you understand symptoms, find suitable specialist doctors, read prescriptions, or guide you through appointments.'
        if (detectedLang === 'hi') {
            greeting =
                'नमस्ते! मैं आपका प्रिस्क्रिप्टो एआई स्वास्थ्य सहायक हूँ। मैं लक्षणों को समझने, सही विशेषज्ञ डॉक्टर खोजने, पर्ची (Prescription) पढ़ने और अपॉइंटमेंट में आपकी मदद कर सकता हूँ।'
        } else if (detectedLang === 'hinglish') {
            greeting =
                'Namaste! Main aapka Prescripto AI Health Assistant hoon. Main symptoms samajhne, doctor dhundhne, prescription read karne aur appointment booking me aapki help kar sakta hoon.'
        } else if (detectedLang === 'pa') {
            greeting =
                'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ਤੁਹਾਡਾ ਪ੍ਰਿਸਕ੍ਰਿਪਟੋ ਏਆਈ ਸਿਹਤ ਸਹਾਇਕ ਹਾਂ। ਮੈਂ ਲੱਛਣ ਸਮਝਣ, ਸਹੀ ਡਾਕਟਰ ਲੱਭਣ ਅਤੇ ਪਰਚੀ ਪੜ੍ਹਨ ਵਿੱਚ ਮਦਦ ਕਰ ਸਕਦਾ ਹਾਂ।'
        }

        return {
            type: 'greeting',
            reply: greeting,
            specialities: [],
            languageDetected: detectedLang,
            disclaimer
        }
    }

    // 5. Default Guidance
    let defaultReply =
        'I am here to help you navigate your healthcare journey. You can ask about your symptoms (e.g. "I have fever and cough"), upload a prescription image or PDF for AI assistance, or ask about booking appointments and doctors.'
    if (detectedLang === 'hi') {
        defaultReply =
            'मैं आपकी स्वास्थ्य सहायता के लिए यहाँ हूँ। आप अपने लक्षणों के बारे में पूछ सकते हैं (जैसे "मुझे सिरदर्द और बुखार है"), दवा की पर्ची (Prescription) अपलोड कर सकते हैं, या डॉक्टर अपॉइंटमेंट के बारे में जान सकते हैं।'
    } else if (detectedLang === 'hinglish') {
        defaultReply =
            'Main aapki health guidance ke liye yahan hoon. Aap apne symptoms ke baare me pooch sakte hain (jaise "Mujhe sar dard aur bukhar hai"), apni prescription upload kar sakte hain, ya doctor booking ki jaankari le sakte hain.'
    } else if (detectedLang === 'pa') {
        defaultReply =
            'ਮੈਂ ਤੁਹਾਡੀ ਸਿਹਤ ਸਹਾਇਤਾ ਲਈ ਹਾਂ। ਤੁਸੀਂ ਆਪਣੇ ਲੱਛਣਾਂ ਬਾਰੇ ਪੁੱਛ ਸਕਦੇ ਹੋ, ਪਰਚੀ (Prescription) ਅਪਲੋਡ ਕਰ ਸਕਦੇ ਹੋ ਜਾਂ ਡਾਕਟਰ ਮੁਲਾਕਾਤ ਬਾਰੇ ਜਾਣ ਸਕਦੇ ਹੋ।'
    }

    return {
        type: 'unknown',
        reply: defaultReply,
        specialities: [],
        languageDetected: detectedLang,
        disclaimer
    }
}
