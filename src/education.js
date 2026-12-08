/**
 * Nutrition education cards. General awareness content in the style of national IYCF and maternal
 * nutrition messages. It gives no doses and no treatment advice: those come from the ANM or doctor.
 * Telugu and Hindi text should be reviewed by a native speaker before field use.
 */
module.exports = [
  { id: "balanced-diet", audience: ["PREGNANT", "LACTATING", "CHILD"], title: { en: "Balanced diet", hi: "संतुलित आहार", te: "సమతుల్య ఆహారం" },
    points: { en: ["Include cereals or millets, pulses, vegetables, fruit, and milk or egg every day.", "Add a little oil or ghee to meals for energy.", "Eat a variety of colours on the plate."],
      hi: ["रोज़ अनाज या मोटा अनाज, दाल, सब्ज़ी, फल और दूध या अंडा शामिल करें।", "ऊर्जा के लिए भोजन में थोड़ा तेल या घी डालें।", "थाली में कई रंगों का खाना रखें।"],
      te: ["ప్రతిరోజూ ధాన్యాలు లేదా చిరుధాన్యాలు, పప్పు, కూరగాయలు, పండ్లు, పాలు లేదా గుడ్డు తీసుకోండి.", "శక్తి కోసం ఆహారంలో కొద్దిగా నూనె లేదా నెయ్యి వేయండి.", "ప్లేటులో రకరకాల రంగుల ఆహారం ఉండేలా చూడండి."] } },
  { id: "local-foods", audience: ["PREGNANT", "LACTATING", "CHILD"], title: { en: "Local nutritious foods", hi: "स्थानीय पौष्टिक भोजन", te: "స్థానిక పోషకాహారం" },
    points: { en: ["Greens such as spinach, amaranth and drumstick leaves are rich in iron.", "Ragi, jowar and bajra are local millets with iron and calcium.", "Groundnuts, jaggery and seasonal fruit are low-cost energy foods."],
      hi: ["पालक, चौलाई और सहजन के पत्तों में आयरन होता है।", "रागी, ज्वार और बाजरा स्थानीय मोटे अनाज हैं जिनमें आयरन और कैल्शियम होता है।", "मूंगफली, गुड़ और मौसमी फल सस्ते ऊर्जा देने वाले भोजन हैं।"],
      te: ["పాలకూర, తోటకూర, మునగ ఆకులలో ఇనుము ఎక్కువగా ఉంటుంది.", "రాగి, జొన్న, సజ్జ స్థానిక చిరుధాన్యాలు, వీటిలో ఇనుము, కాల్షియం ఉంటాయి.", "వేరుశనగ, బెల్లం, కాలానుగుణ పండ్లు తక్కువ ఖర్చుతో శక్తినిచ్చే ఆహారాలు."] } },
  { id: "maternal-nutrition", audience: ["PREGNANT", "LACTATING"], title: { en: "Maternal nutrition", hi: "मातृ पोषण", te: "తల్లి పోషణ" },
    points: { en: ["Pregnant and breastfeeding mothers need extra food each day, not less.", "Eat at the Anganwadi meal and also eat at home. Do not skip meals.", "Take the iron and folic acid tablets the ANM or doctor has given, as advised by them."],
      hi: ["गर्भवती और स्तनपान कराने वाली माताओं को रोज़ अतिरिक्त भोजन चाहिए, कम नहीं।", "आंगनवाड़ी का भोजन करें और घर पर भी खाएँ। भोजन न छोड़ें।", "ANM या डॉक्टर ने जो आयरन और फोलिक एसिड की गोलियाँ दी हैं, उनकी सलाह के अनुसार लें।"],
      te: ["గర్భిణులు, పాలిచ్చే తల్లులకు రోజూ అదనపు ఆహారం కావాలి, తక్కువ కాదు.", "అంగన్వాడీ భోజనం చేయండి, ఇంట్లో కూడా తినండి. భోజనం మానవద్దు.", "ANM లేదా డాక్టర్ ఇచ్చిన ఇనుము, ఫోలిక్ యాసిడ్ మాత్రలను వారి సూచన ప్రకారం వాడండి."] } },
  { id: "anaemia", audience: ["PREGNANT", "LACTATING", "CHILD"], title: { en: "Anaemia prevention awareness", hi: "एनीमिया रोकथाम जागरूकता", te: "రక్తహీనత నివారణ అవగాహన" },
    points: { en: ["Iron-rich foods help: greens, jaggery, ragi, pulses, eggs.", "Vitamin C foods such as lemon, guava and amla help the body use iron.", "Feeling very tired, looking pale or being breathless needs a check by the ANM or health centre. Do not treat it at the centre."],
      hi: ["आयरन वाले भोजन मदद करते हैं: हरी सब्ज़ियाँ, गुड़, रागी, दाल, अंडा।", "नींबू, अमरूद और आँवला जैसे विटामिन C वाले भोजन शरीर को आयरन सोखने में मदद करते हैं।", "बहुत थकान, पीलापन या साँस फूलने पर ANM या स्वास्थ्य केंद्र से जाँच कराएँ। केंद्र पर इलाज न करें।"],
      te: ["ఇనుము ఉన్న ఆహారాలు సహాయపడతాయి: ఆకుకూరలు, బెల్లం, రాగి, పప్పులు, గుడ్లు.", "నిమ్మ, జామ, ఉసిరి వంటి విటమిన్ C ఆహారాలు ఇనుమును శరీరం గ్రహించేందుకు సహాయపడతాయి.", "చాలా అలసట, పాలిపోవడం లేదా ఊపిరి ఆడకపోవడం ఉంటే ANM లేదా ఆరోగ్య కేంద్రంలో పరీక్ష చేయించండి. కేంద్రంలో చికిత్స చేయవద్దు."] } },
  { id: "breastfeeding", audience: ["LACTATING", "CHILD_0_6M"], title: { en: "Breastfeeding awareness", hi: "स्तनपान जागरूकता", te: "తల్లిపాల అవగాహన" },
    points: { en: ["Start breastfeeding soon after birth, within the first hour where possible.", "Give only breast milk for the first six months. No water or other food.", "Breastfeed on demand, day and night. Keep eating well and drinking fluids."],
      hi: ["जन्म के तुरंत बाद, हो सके तो पहले घंटे में स्तनपान शुरू करें।", "पहले छह महीने सिर्फ़ माँ का दूध दें। पानी या दूसरा खाना नहीं।", "दिन-रात जब बच्चा माँगे तब स्तनपान कराएँ। खुद भी अच्छा खाएँ और पानी पिएँ।"],
      te: ["పుట్టిన వెంటనే, వీలైతే మొదటి గంటలోనే తల్లిపాలు ఇవ్వడం ప్రారంభించండి.", "మొదటి ఆరు నెలలు తల్లిపాలు మాత్రమే ఇవ్వండి. నీళ్లు లేదా ఇతర ఆహారం వద్దు.", "పగలు రాత్రి బిడ్డ అడిగినప్పుడల్లా పాలివ్వండి. మీరు కూడా బాగా తినండి, నీళ్లు తాగండి."] } },
  { id: "iycf", audience: ["CHILD_6M_3Y", "LACTATING"], title: { en: "Infant and young child feeding", hi: "शिशु और छोटे बच्चे का आहार", te: "శిశు, చిన్న పిల్లల ఆహారం" },
    points: { en: ["From 6 months, start soft home foods along with breastfeeding, and continue breastfeeding up to 2 years or more.", "Start with small amounts, thick mashed foods, and increase slowly. Add dal, ghee and mashed vegetables.", "Wash hands before feeding. Feed with patience and talk to the child while feeding."],
      hi: ["6 महीने से स्तनपान के साथ घर का नरम खाना शुरू करें और 2 साल या उससे अधिक तक स्तनपान जारी रखें।", "थोड़ी मात्रा, गाढ़ा मसला हुआ खाना शुरू करें और धीरे-धीरे बढ़ाएँ। दाल, घी और मसली सब्ज़ी दें।", "खिलाने से पहले हाथ धोएँ। धैर्य से खिलाएँ और बच्चे से बात करें।"],
      te: ["6 నెలల నుంచి తల్లిపాలతో పాటు ఇంట్లో చేసిన మెత్తటి ఆహారం ప్రారంభించండి, 2 ఏళ్లు లేదా ఆ తర్వాత కూడా తల్లిపాలు కొనసాగించండి.", "కొద్ది మొత్తంలో, చిక్కటి మెత్తని ఆహారం ఇచ్చి క్రమంగా పెంచండి. పప్పు, నెయ్యి, మెత్తని కూరగాయలు కలపండి.", "తినిపించే ముందు చేతులు కడుక్కోండి. ఓపికగా తినిపించండి, తినిపిస్తూ పిల్లతో మాట్లాడండి."] } }
];
