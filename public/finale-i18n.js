/**
 * Telugu and Hindi for the finale screens (tasks, command bar, mothers, registers, pre-school, photo observation,
 * sync panel) and for the text the server sends to them.
 *
 * How it works: the screens keep building their HTML in English, exactly as before. This file watches the page and
 * swaps any text that has a translation below, so no screen code or server logic had to change, and switching back
 * to English re-renders the original text. Names, numbers and dates inside a sentence are kept as they are.
 * Anything without a translation stays in English rather than being guessed. Kannada and Marathi fall back to
 * English on these screens (the original screens still support them).
 *
 * The wording should be reviewed by native speakers before field use.
 */
(function () {
  // [English, Telugu, Hindi]
  const E = [
    // ---- general ----
    ["Saved", "సేవ్ అయింది", "सहेजा गया"],
    ["Saved.", "సేవ్ అయింది.", "सहेजा गया।"],
    ["Close", "మూసివేయి", "बंद करें"],
    ["Cancel", "రద్దు", "रद्द करें"],
    ["Done", "పూర్తయింది", "हो गया"],
    ["Open", "తెరవండి", "खोलें"],
    ["Loading…", "లోడ్ అవుతోంది…", "लोड हो रहा है…"],
    ["Not saved.", "సేవ్ కాలేదు.", "सहेजा नहीं गया।"],
    ["Not sent.", "పంపలేదు.", "नहीं भेजा गया।"],
    ["Could not load.", "లోడ్ కాలేదు.", "लोड नहीं हुआ।"],
    ["Could not open.", "తెరవలేకపోయాం.", "खुल नहीं सका।"],
    ["Nothing recorded.", "ఏదీ నమోదు కాలేదు.", "कुछ दर्ज नहीं है।"],
    ["No one matches.", "ఎవరూ సరిపోలలేదు.", "कोई मेल नहीं खाता।"],
    ["Showing the saved copy from your last online visit.", "మీరు చివరిసారి ఆన్‌లైన్‌లో ఉన్నప్పుడు సేవ్ అయిన కాపీ చూపిస్తున్నాం.", "पिछली बार ऑनलाइन रहते समय सहेजी गई कॉपी दिखाई जा रही है।"],
    ["Saved on this device. It will sync when you are online.", "ఈ ఫోన్‌లో సేవ్ అయింది. ఆన్‌లైన్‌కి రాగానే సింక్ అవుతుంది.", "इस फ़ोन पर सहेजा गया। ऑनलाइन होते ही सिंक हो जाएगा।"],
    ["Saved on this device. It will run when you are online.", "ఈ ఫోన్‌లో సేవ్ అయింది. ఆన్‌లైన్‌కి రాగానే అమలవుతుంది.", "इस फ़ोन पर सहेजा गया। ऑनलाइन होते ही चलेगा।"],
    ["Saved on this device. It will be sent when you are online.", "ఈ ఫోన్‌లో సేవ్ అయింది. ఆన్‌లైన్‌కి రాగానే పంపబడుతుంది.", "इस फ़ोन पर सहेजा गया। ऑनलाइन होते ही भेज दिया जाएगा।"],
    ["Saved on this device. The photo will upload when you are online.", "ఈ ఫోన్‌లో సేవ్ అయింది. ఆన్‌లైన్‌కి రాగానే ఫోటో అప్‌లోడ్ అవుతుంది.", "इस फ़ोन पर सहेजा गया। ऑनलाइन होते ही फ़ोटो अपलोड होगी।"],
    ["Yes", "అవును", "हाँ"], ["No", "కాదు", "नहीं"], ["yes", "అవును", "हाँ"], ["no", "కాదు", "नहीं"],
    ["none", "ఎవరూ లేరు", "कोई नहीं"], ["none yet", "ఇంకా లేదు", "अभी तक नहीं"], ["never", "ఎప్పుడూ లేదు", "कभी नहीं"],
    ["not set", "నమోదు కాలేదు", "दर्ज नहीं"], ["not recorded", "నమోదు కాలేదు", "दर्ज नहीं"], ["not given", "చెప్పలేదు", "नहीं बताया"], ["not linked", "లింక్ కాలేదు", "जुड़ा नहीं"],
    ["Name", "పేరు", "नाम"], ["Age", "వయస్సు", "उम्र"], ["Group", "వర్గం", "समूह"], ["Date", "తేదీ", "तारीख"], ["Status", "స్థితి", "स्थिति"],
    ["Sample data.", "నమూనా డేటా.", "नमूना डेटा।"],

    // ---- navigation, roles, header ----
    ["Anganwadi Worker", "అంగన్‌వాడీ కార్యకర్త", "आंगनवाड़ी कार्यकर्ता"],
    ["Pre-Primary Teacher", "ప్రీ-ప్రైమరీ టీచర్", "प्री-प्राइमरी शिक्षिका"],
    ["Mothers", "తల్లులు", "माताएं"], ["Registers", "రిజిస్టర్లు", "रजिस्टर"], ["Pre-school", "ప్రీస్కూల్", "प्री-स्कूल"], ["Today", "నేడు", "आज"],
    ["Connection and saved records", "కనెక్షన్, సేవ్ అయిన రికార్డులు", "कनेक्शन और सहेजे गए रिकॉर्ड"],
    ["Online, all synced", "సింక్ అయింది", "सिंक हो गया"],
    ["Offline", "ఆఫ్‌లైన్", "ऑफ़लाइन"], ["Syncing…", "సింక్ అవుతోంది…", "सिंक हो रहा है…"],
    ["Sync status. Tap for details.", "సింక్ స్థితి. వివరాలకు నొక్కండి.", "सिंक स्थिति। विवरण के लिए दबाएं।"],
    ["Open voice or typed command bar", "వాయిస్ లేదా టైప్ చేసే కమాండ్ బార్ తెరవండి", "आवाज़ या टाइप वाला कमांड बार खोलें"],
    ["Account", "ఖాతా", "खाता"],

    // ---- tasks ----
    ["Today's tasks", "నేటి పనులు", "आज के काम"],
    ["All caught up", "అన్నీ పూర్తయ్యాయి", "सब पूरा"],
    ["Worked out from the records already entered. Nothing is guessed.", "ఇప్పటికే నమోదైన రికార్డుల నుంచి లెక్కించాం. ఏదీ ఊహించలేదు.", "पहले से दर्ज रिकॉर्ड से निकाला गया। कुछ भी अनुमान नहीं है।"],
    ["Nothing is overdue.", "ఏదీ ఆలస్యం కాలేదు.", "कुछ भी बकाया नहीं है।"],
    ["Complete today's pre-school attendance", "నేటి ప్రీస్కూల్ హాజరు పూర్తి చేయండి", "आज की प्री-स्कूल उपस्थिति पूरी करें"],
    ["Record today's classroom activity", "నేటి తరగతి కార్యకలాపాన్ని నమోదు చేయండి", "आज की कक्षा गतिविधि दर्ज करें"],
    ["Nothing logged yet today", "ఈరోజు ఇంకా ఏదీ నమోదు కాలేదు", "आज अभी तक कुछ दर्ज नहीं"],
    ["Pre-school attendance not completed today", "ఈరోజు ప్రీస్కూల్ హాజరు పూర్తి కాలేదు", "आज प्री-स्कूल उपस्थिति पूरी नहीं हुई"],
    ["When the baby arrives, use Record birth to create the child's record.", "బిడ్డ పుట్టగానే 'జననం నమోదు' ద్వారా బిడ్డ రికార్డు సృష్టించండి.", "बच्चे के जन्म पर 'जन्म दर्ज करें' से बच्चे का रिकॉर्ड बनाएं।"],
    ["Confirm from the birth record so the age group stays right.", "వయస్సు వర్గం సరిగ్గా ఉండేందుకు జనన రికార్డుతో నిర్ధారించండి.", "आयु समूह सही रहे, इसके लिए जन्म रिकॉर्ड से पुष्टि करें।"],
    ["Workflows change automatically. History is kept.", "పనులు ఆటోమేటిక్‌గా మారతాయి. పాత చరిత్ర అలాగే ఉంటుంది.", "काम अपने-आप बदलते हैं। पुराना इतिहास बना रहता है।"],

    // ---- groups, items, age bands ----
    ["Pregnant women", "గర్భిణీ స్త్రీలు", "गर्भवती महिलाएं"],
    ["Lactating mothers", "బాలింతలు", "धात्री माताएं"],
    ["Children 6 months to 3 years (take-home ration)", "6 నెలల నుంచి 3 ఏళ్ల పిల్లలు (ఇంటికి రేషన్)", "6 माह से 3 वर्ष के बच्चे (घर ले जाने वाला राशन)"],
    ["Children 3 to 6 years (hot cooked meal)", "3 నుంచి 6 ఏళ్ల పిల్లలు (వేడి భోజనం)", "3 से 6 वर्ष के बच्चे (गर्म पका भोजन)"],
    ["Hot cooked meal", "వేడి వండిన భోజనం", "गर्म पका भोजन"], ["Egg", "గుడ్డు", "अंडा"], ["Milk", "పాలు", "दूध"], ["Take-home ration", "ఇంటికి ఇచ్చే రేషన్", "घर ले जाने वाला राशन"],
    ["0-6 months", "0-6 నెలలు", "0-6 माह"], ["6 months-3 years", "6 నెలలు-3 ఏళ్లు", "6 माह-3 वर्ष"], ["3-6 years", "3-6 ఏళ్లు", "3-6 वर्ष"], ["All ages", "అన్ని వయస్సులు", "सभी आयु"],
    ["0 to 6 months", "0 నుంచి 6 నెలలు", "0 से 6 माह"], ["6 months to 3 years", "6 నెలల నుంచి 3 ఏళ్లు", "6 माह से 3 वर्ष"], ["3 to 6 years", "3 నుంచి 6 ఏళ్లు", "3 से 6 वर्ष"],
    ["Above 6 years (graduated to primary school)", "6 ఏళ్లు పైబడినవారు (ప్రాథమిక పాఠశాలకు వెళ్లారు)", "6 वर्ष से ऊपर (प्राथमिक विद्यालय गए)"],
    ["Age unknown", "వయస్సు తెలియదు", "उम्र अज्ञात"],
    ["DOB estimated", "పుట్టిన తేదీ అంచనా", "जन्मतिथि अनुमानित"],
    ["Date of birth was not recorded. Please confirm it.", "పుట్టిన తేదీ నమోదు కాలేదు. దయచేసి నిర్ధారించండి.", "जन्मतिथि दर्ज नहीं थी। कृपया पुष्टि करें।"],
    ["Filter by age group", "వయస్సు వర్గం వారీగా చూడండి", "आयु समूह से छांटें"],
    ["Boy", "అబ్బాయి", "लड़का"], ["Girl", "అమ్మాయి", "लड़की"], ["Other", "ఇతర", "अन्य"],

    // ---- observe card ----
    ["Photo observation (visual features)", "ఫోటో పరిశీలన (కనిపించే లక్షణాలు)", "फ़ोटो अवलोकन (दिखने वाले लक्षण)"],
    ["Parent consent, a quality check and your own structured checklist. It never names a condition.", "తల్లిదండ్రుల అనుమతి, ఫోటో నాణ్యత తనిఖీ, మీ చెక్‌లిస్ట్. ఇది ఎప్పుడూ వ్యాధి పేరు చెప్పదు.", "माता-पिता की सहमति, फ़ोटो की गुणवत्ता जांच और आपकी अपनी जांच-सूची। यह कभी किसी बीमारी का नाम नहीं बताता।"],
    ["Start photo observation", "ఫోటో పరిశీలన ప్రారంభించండి", "फ़ोटो अवलोकन शुरू करें"],

    // ---- sync panel ----
    ["Connected to the server.", "సర్వర్‌కి కనెక్ట్ అయింది.", "सर्वर से जुड़ा है।"],
    ["No connection. You can keep entering records; they are saved on this device.", "కనెక్షన్ లేదు. రికార్డులు నమోదు చేస్తూ ఉండండి; అవి ఈ ఫోన్‌లో సేవ్ అవుతాయి.", "कनेक्शन नहीं है। रिकॉर्ड दर्ज करते रहें; वे इस फ़ोन पर सहेजे जाते हैं।"],
    ["Nothing is waiting. Every record is on the server.", "ఏదీ పెండింగ్‌లో లేదు. అన్ని రికార్డులు సర్వర్‌లో ఉన్నాయి.", "कुछ बाकी नहीं। हर रिकॉर्ड सर्वर पर है।"],
    ["Sync now", "ఇప్పుడే సింక్ చేయండి", "अभी सिंक करें"],
    ["pending", "పెండింగ్", "बाकी"], ["conflict", "ఘర్షణ", "टकराव"], ["error", "లోపం", "त्रुटि"],
    ["Replace with mine", "నాదానితో మార్చండి", "मेरे वाले से बदलें"],
    ["Keep the existing one", "ఉన్నదాన్నే ఉంచండి", "पहले वाला रखें"],
    ["Try again", "మళ్లీ ప్రయత్నించండి", "फिर से कोशिश करें"],
    ["Discard", "వదిలేయండి", "हटा दें"],
    ["Growth measurement", "ఎదుగుదల కొలత", "वृद्धि माप"], ["Nutrition distribution", "పోషకాహార పంపిణీ", "पोषण वितरण"], ["Home visit", "గృహ సందర్శన", "गृह भेंट"],
    ["Pregnancy registration", "గర్భిణి నమోదు", "गर्भावस्था पंजीकरण"], ["Pre-school attendance", "ప్రీస్కూల్ హాజరు", "प्री-स्कूल उपस्थिति"], ["Classroom activity", "తరగతి కార్యకలాపం", "कक्षा गतिविधि"],
    ["Learning note", "అభ్యాస గమనిక", "सीखने का नोट"], ["Voice command", "వాయిస్ కమాండ్", "आवाज़ कमांड"], ["Child registration", "బిడ్డ నమోదు", "बच्चे का पंजीकरण"],
    ["Health event", "ఆరోగ్య సేవ", "स्वास्थ्य सेवा"], ["Concern", "ఆందోళన", "चिंता"], ["Referral", "రిఫరల్", "रेफरल"], ["Record", "రికార్డు", "रिकॉर्ड"],
    ["Server data is kept in a file on the server and survives a restart. Records saved while offline stay on this device until they are sent. Opening the app offline works after one online visit. This is a web app (PWA), not a native Android or iOS app.",
      "సర్వర్ డేటా సర్వర్‌లోని ఫైల్‌లో ఉంటుంది, రీస్టార్ట్ అయినా పోదు. ఆఫ్‌లైన్‌లో సేవ్ చేసిన రికార్డులు పంపే వరకు ఈ ఫోన్‌లోనే ఉంటాయి. ఒక్కసారి ఆన్‌లైన్‌లో తెరిచిన తర్వాత యాప్ ఆఫ్‌లైన్‌లోనూ తెరుచుకుంటుంది. ఇది వెబ్ యాప్ (PWA), Android లేదా iOS యాప్ కాదు.",
      "सर्वर का डेटा सर्वर की फ़ाइल में रहता है और रीस्टार्ट के बाद भी बना रहता है। ऑफ़लाइन सहेजे गए रिकॉर्ड भेजे जाने तक इसी फ़ोन पर रहते हैं। एक बार ऑनलाइन खोलने के बाद ऐप ऑफ़लाइन भी खुलता है। यह वेब ऐप (PWA) है, Android या iOS ऐप नहीं।"],
    ["Server data is kept in memory on the server. It is sample data and resets when the server restarts unless DATA_FILE is set. Records saved while offline stay on this device until they are sent. Opening the app offline works after one online visit. This is a web app (PWA), not a native Android or iOS app.",
      "సర్వర్ డేటా సర్వర్ మెమరీలో ఉంటుంది. ఇది నమూనా డేటా; DATA_FILE సెట్ చేయకపోతే సర్వర్ రీస్టార్ట్ అయినప్పుడు మొదటికి వస్తుంది. ఆఫ్‌లైన్‌లో సేవ్ చేసిన రికార్డులు పంపే వరకు ఈ ఫోన్‌లోనే ఉంటాయి. ఒక్కసారి ఆన్‌లైన్‌లో తెరిచిన తర్వాత యాప్ ఆఫ్‌లైన్‌లోనూ తెరుచుకుంటుంది. ఇది వెబ్ యాప్ (PWA), Android లేదా iOS యాప్ కాదు.",
      "सर्वर का डेटा सर्वर की मेमोरी में रहता है। यह नमूना डेटा है; DATA_FILE सेट न हो तो सर्वर रीस्टार्ट होने पर शुरू से हो जाता है। ऑफ़लाइन सहेजे गए रिकॉर्ड भेजे जाने तक इसी फ़ोन पर रहते हैं। एक बार ऑनलाइन खोलने के बाद ऐप ऑफ़लाइन भी खुलता है। यह वेब ऐप (PWA) है, Android या iOS ऐप नहीं।"],

    // ---- account ----
    ["Signed in", "సైన్ ఇన్ అయ్యారు", "साइन इन हैं"],
    ["Your role shows only the 3 to 6 year pre-school group and classroom records. Maternal records, growth and nutrition history, and photos are not available to this role.",
      "మీ పాత్రకు 3 నుంచి 6 ఏళ్ల ప్రీస్కూల్ వర్గం, తరగతి రికార్డులు మాత్రమే కనిపిస్తాయి. తల్లుల రికార్డులు, ఎదుగుదల, పోషకాహార చరిత్ర, ఫోటోలు ఈ పాత్రకు అందుబాటులో లేవు.",
      "आपकी भूमिका में केवल 3 से 6 वर्ष का प्री-स्कूल समूह और कक्षा के रिकॉर्ड दिखते हैं। माताओं के रिकॉर्ड, वृद्धि और पोषण इतिहास, और फ़ोटो इस भूमिका के लिए उपलब्ध नहीं हैं।"],
    ["Your role can use maternal, child, nutrition, growth, visual observation and reports.", "మీ పాత్రకు తల్లులు, పిల్లలు, పోషకాహారం, ఎదుగుదల, ఫోటో పరిశీలన, నివేదికలు అందుబాటులో ఉన్నాయి.", "आपकी भूमिका में माताएं, बच्चे, पोषण, वृद्धि, फ़ोटो अवलोकन और रिपोर्ट उपलब्ध हैं।"],
    ["Reload sample data", "నమూనా డేటా మళ్లీ లోడ్ చేయండి", "नमूना डेटा फिर से लोड करें"],
    ["Reload the sample data? Records entered in this session will be removed.", "నమూనా డేటా మళ్లీ లోడ్ చేయాలా? ఈ సెషన్‌లో నమోదు చేసిన రికార్డులు తొలగిపోతాయి.", "नमूना डेटा फिर से लोड करें? इस सत्र में दर्ज रिकॉर्ड हट जाएंगे।"],
    ["Sample data reloaded", "నమూనా డేటా మళ్లీ లోడ్ అయింది", "नमूना डेटा फिर से लोड हुआ"],
    ["Sign out", "సైన్ అవుట్", "साइन आउट"],

    // ---- command bar ----
    ["Voice or typed command", "వాయిస్ లేదా టైప్ చేసిన కమాండ్", "आवाज़ या टाइप किया कमांड"],
    ["Say it with Wispr Flow, the mic button, or type it", "Wispr Flow, మైక్ బటన్‌తో చెప్పండి, లేదా టైప్ చేయండి", "Wispr Flow या माइक बटन से बोलें, या टाइप करें"],
    ["Command text", "కమాండ్ టెక్స్ట్", "कमांड का पाठ"], ["Speech language", "మాట్లాడే భాష", "बोलने की भाषा"],
    ["For example: Distributed nutrition to 24 pregnant women, 2 absent", "ఉదా: 24 మంది గర్భిణులకు పోషకాహారం ఇచ్చాను, 2 గైర్హాజరు", "उदाहरण: 24 गर्भवती महिलाओं को पोषण दिया, 2 अनुपस्थित"],
    ["Mic", "మైక్", "माइक"], ["Stop", "ఆపండి", "रोकें"], ["Understand", "అర్థం చేసుకో", "समझें"],
    ["This browser has no built-in speech input. Use Wispr Flow or your keyboard's mic key.", "ఈ బ్రౌజర్‌లో వాయిస్ ఇన్‌పుట్ లేదు. Wispr Flow లేదా కీబోర్డ్ మైక్ వాడండి.", "इस ब्राउज़र में आवाज़ इनपुट नहीं है। Wispr Flow या कीबोर्ड का माइक इस्तेमाल करें।"],
    ["Type or say something first.", "ముందుగా ఏదైనా టైప్ చేయండి లేదా చెప్పండి.", "पहले कुछ टाइप करें या बोलें।"],
    ["Understanding…", "అర్థం చేసుకుంటోంది…", "समझ रहा है…"],
    ["Could not understand that.", "అది అర్థం కాలేదు.", "यह समझ नहीं आया।"],
    ["No connection, so I cannot preview this command. You can save it on this device. It will be checked again by the server when you are online, and nothing is saved twice.",
      "కనెక్షన్ లేదు, కాబట్టి ఈ కమాండ్ ముందుగా చూపించలేను. దీన్ని ఈ ఫోన్‌లో సేవ్ చేయవచ్చు. ఆన్‌లైన్‌కి రాగానే సర్వర్ మళ్లీ తనిఖీ చేస్తుంది, ఏదీ రెండుసార్లు సేవ్ కాదు.",
      "कनेक्शन नहीं है, इसलिए यह कमांड पहले से नहीं दिखा सकते। इसे इस फ़ोन पर सहेज सकते हैं। ऑनलाइन होने पर सर्वर फिर से जांचेगा, और कुछ भी दो बार नहीं सहेजा जाएगा।"],
    ["Save command for later", "కమాండ్‌ను తర్వాత కోసం సేవ్ చేయండి", "कमांड बाद के लिए सहेजें"],
    ["Could not save it.", "సేవ్ చేయలేకపోయాం.", "सहेज नहीं सके।"],
    ["Confirm and save", "నిర్ధారించి సేవ్ చేయండి", "पुष्टि करके सहेजें"],
    ["Nothing was changed.", "ఏదీ మారలేదు.", "कुछ भी नहीं बदला।"],
    ["Choose…", "ఎంచుకోండి…", "चुनें…"],
    ["No one found with that name.", "ఆ పేరుతో ఎవరూ దొరకలేదు.", "उस नाम से कोई नहीं मिला।"],
    ["No one found with that name", "ఆ పేరుతో ఎవరూ దొరకలేదు", "उस नाम से कोई नहीं मिला"],
    ["None. Everyone in that age range has a recent measurement.", "ఎవరూ లేరు. ఆ వయస్సులోని అందరికీ ఇటీవలి కొలత ఉంది.", "कोई नहीं। उस आयु के सभी बच्चों का हाल का माप है।"],
    ["Connection lost before saving. Use \"Save command for later\".", "సేవ్ అయ్యేలోపే కనెక్షన్ పోయింది. 'కమాండ్‌ను తర్వాత కోసం సేవ్ చేయండి' వాడండి.", "सहेजने से पहले कनेक्शन टूट गया। 'कमांड बाद के लिए सहेजें' इस्तेमाल करें।"],
    ["New command", "కొత్త కమాండ్", "नया कमांड"],
    ["Try saying:", "ఇలా చెప్పి చూడండి:", "ऐसा बोलकर देखें:"],
    ["The microphone could not be used. You can type, or use Wispr Flow.", "మైక్రోఫోన్ పని చేయలేదు. టైప్ చేయండి, లేదా Wispr Flow వాడండి.", "माइक्रोफ़ोन काम नहीं कर सका। टाइप करें, या Wispr Flow इस्तेमाल करें।"],
    ["Register a pregnant beneficiary", "గర్భిణి లబ్ధిదారును నమోదు చేయండి", "गर्भवती लाभार्थी का पंजीकरण"],
    ["Record nutrition distribution", "పోషకాహార పంపిణీ నమోదు", "पोषण वितरण दर्ज करें"],
    ["Record a home visit", "గృహ సందర్శన నమోదు", "गृह भेंट दर्ज करें"],
    ["Record growth measurement", "ఎదుగుదల కొలత నమోదు", "वृद्धि माप दर्ज करें"],
    ["Find children with growth measurement pending", "కొలత మిగిలి ఉన్న పిల్లలను చూపించు", "जिन बच्चों का माप बाकी है, उन्हें दिखाएं"],
    ["Record pre-school attendance", "ప్రీస్కూల్ హాజరు నమోదు", "प्री-स्कूल उपस्थिति दर्ज करें"],
    ["Record a classroom activity", "తరగతి కార్యకలాపం నమోదు", "कक्षा गतिविधि दर्ज करें"],
    ["Open a screen", "స్క్రీన్ తెరవండి", "स्क्रीन खोलें"], ["Open the monthly report", "నెలవారీ నివేదిక తెరవండి", "मासिक रिपोर्ट खोलें"],
    ["Show today's tasks", "నేటి పనులు చూపించు", "आज के काम दिखाएं"], ["Find a beneficiary", "లబ్ధిదారును వెతకండి", "लाभार्थी खोजें"],
    ["Record an observation", "పరిశీలన నమోదు", "अवलोकन दर्ज करें"], ["Not understood", "అర్థం కాలేదు", "समझ नहीं आया"],
    ["Maternal", "తల్లులు", "मातृ"], ["Nutrition", "పోషకాహారం", "पोषण"], ["Home visits", "గృహ సందర్శనలు", "गृह भेंट"], ["Growth", "ఎదుగుదల", "वृद्धि"],
    ["Village", "గ్రామం", "गांव"], ["Expected delivery", "ప్రసవ అంచనా తేదీ", "प्रसव की अनुमानित तारीख"], ["Items", "వస్తువులు", "सामग्री"], ["Served", "ఇచ్చినవారు", "दिया गया"],
    ["Absent", "గైర్హాజరు", "अनुपस्थित"], ["Present", "హాజరు", "उपस्थित"], ["Entry", "నమోదు విధానం", "दर्ज करने का तरीका"], ["Activity", "కార్యకలాపం", "गतिविधि"],
    ["Learning area", "అభ్యాస రంగం", "सीखने का क्षेत्र"], ["Children", "పిల్లలు", "बच्चे"], ["Child", "బిడ్డ", "बच्चा"], ["Weight", "బరువు", "वज़न"], ["Height", "ఎత్తు", "लंबाई"],
    ["Visited", "సందర్శించినది", "किससे मिले"], ["Counselling", "కౌన్సెలింగ్", "परामर्श"], ["Topics", "అంశాలు", "विषय"], ["Follow-up", "తదుపరి సందర్శన", "फ़ॉलो-अप"],
    ["named (beneficiary history updated)", "పేర్లతో (ప్రతి ఒక్కరి చరిత్ర అప్‌డేట్)", "नाम से (हर लाभार्थी का इतिहास अपडेट)"],
    ["headcount only", "లెక్క మాత్రమే", "सिर्फ़ गिनती"], ["named", "పేర్లతో", "नाम से"],
    ["from today's attendance", "నేటి హాజరు నుంచి", "आज की उपस्थिति से"],
    ["Open Observe with your words filled in. Nothing is saved yet.", "మీ మాటలతో 'పరిశీలన' తెరుస్తాం. ఇంకా ఏదీ సేవ్ కాలేదు.", "आपके शब्दों के साथ 'अवलोकन' खुलेगा। अभी कुछ सहेजा नहीं गया।"],
    ["Needs more information.", "మరింత సమాచారం కావాలి.", "और जानकारी चाहिए।"],
    ["Already completed today.", "ఈరోజు ఇప్పటికే పూర్తయింది.", "आज पहले ही पूरा हो चुका है।"],
    ["Already recorded today.", "ఈరోజు ఇప్పటికే నమోదైంది.", "आज पहले ही दर्ज है।"],
    ["Already recorded today. Choose Replace to overwrite it, or cancel.", "ఈరోజు ఇప్పటికే నమోదైంది. మార్చాలంటే 'మార్చు' ఎంచుకోండి, లేదా రద్దు చేయండి.", "आज पहले ही दर्ज है। बदलने के लिए 'बदलें' चुनें, या रद्द करें।"],
    ["I could not hear the woman's name.", "మహిళ పేరు వినబడలేదు.", "महिला का नाम सुनाई नहीं दिया।"],
    ["I could not match a child's name.", "బిడ్డ పేరు సరిపోలలేదు.", "बच्चे का नाम नहीं मिला।"],
    ["I could not match a name.", "పేరు సరిపోలలేదు.", "नाम नहीं मिला।"],
    ["I did not hear a weight or height.", "బరువు లేదా ఎత్తు వినబడలేదు.", "वज़न या लंबाई सुनाई नहीं दी।"],
    ["I did not hear how many children were present.", "ఎంత మంది పిల్లలు హాజరయ్యారో వినబడలేదు.", "कितने बच्चे उपस्थित थे, सुनाई नहीं दिया।"],
    ["I did not hear how many were served.", "ఎంత మందికి ఇచ్చారో వినబడలేదు.", "कितनों को दिया गया, सुनाई नहीं दिया।"],
    ["I did not understand that. Nothing was changed.", "అది అర్థం కాలేదు. ఏదీ మారలేదు.", "यह समझ नहीं आया। कुछ भी नहीं बदला।"],
    ["I did not understand that.", "అది అర్థం కాలేదు.", "यह समझ नहीं आया।"],
    ["More than one child matches. Choose one.", "ఒకరి కంటే ఎక్కువ పిల్లలు సరిపోలారు. ఒకరిని ఎంచుకోండి.", "एक से ज़्यादा बच्चे मिले। एक चुनें।"],
    ["Nothing to understand yet. Type or dictate a command.", "ఇంకా ఏమీ లేదు. కమాండ్ టైప్ చేయండి లేదా చెప్పండి.", "अभी कुछ नहीं है। कमांड टाइप करें या बोलें।"],
    ["That screen is not available for your role.", "ఆ స్క్రీన్ మీ పాత్రకు అందుబాటులో లేదు.", "यह स्क्रीन आपकी भूमिका के लिए उपलब्ध नहीं है।"],
    ["What was the activity?", "కార్యకలాపం ఏమిటి?", "गतिविधि क्या थी?"], ["Which group was this for?", "ఇది ఏ వర్గం కోసం?", "यह किस समूह के लिए था?"],
    ["A visit for this person is already recorded today. Add another?", "ఈ వ్యక్తికి ఈరోజు సందర్శన ఇప్పటికే నమోదైంది. ఇంకొకటి చేర్చాలా?", "इस व्यक्ति की आज की भेंट पहले से दर्ज है। एक और जोड़ें?"],
    ["Attendance is already completed for today. Replace it?", "ఈరోజు హాజరు ఇప్పటికే పూర్తయింది. మార్చాలా?", "आज की उपस्थिति पहले ही पूरी है। बदलें?"],
    ["How many were present?", "ఎంత మంది హాజరయ్యారు?", "कितने उपस्थित थे?"], ["How many were served?", "ఎంత మందికి ఇచ్చారు?", "कितनों को दिया गया?"],
    ["More than one match. Who was visited?", "ఒకరి కంటే ఎక్కువ మంది సరిపోలారు. ఎవరిని సందర్శించారు?", "एक से ज़्यादा मिले। किससे मिले?"],
    ["Mother's name", "తల్లి పేరు", "माँ का नाम"], ["Which child?", "ఏ బిడ్డ?", "कौन-सा बच्चा?"], ["Which group?", "ఏ వర్గం?", "कौन-सा समूह?"], ["Who was visited?", "ఎవరిని సందర్శించారు?", "किससे मिले?"],
    ["Optional: tick who received it, to update each person's history", "ఐచ్ఛికం: ప్రతి ఒక్కరి చరిత్ర అప్‌డేట్ కావడానికి ఎవరు తీసుకున్నారో టిక్ చేయండి", "वैकल्पिक: हर व्यक्ति का इतिहास अपडेट करने के लिए जिन्हें मिला उन पर टिक करें"],
    ["This activity is already recorded today. Add it again?", "ఈ కార్యకలాపం ఈరోజు ఇప్పటికే నమోదైంది. మళ్లీ చేర్చాలా?", "यह गतिविधि आज पहले से दर्ज है। फिर से जोड़ें?"],
    ["Age was not given. The record will be marked incomplete.", "వయస్సు చెప్పలేదు. రికార్డు అసంపూర్ణంగా గుర్తించబడుతుంది.", "उम्र नहीं बताई। रिकॉर्ड अधूरा माना जाएगा।"],
    ["Expected delivery date was not given. It can be added later.", "ప్రసవ అంచనా తేదీ చెప్పలేదు. తర్వాత చేర్చవచ్చు.", "प्रसव की अनुमानित तारीख नहीं बताई। बाद में जोड़ सकते हैं।"],
    ["Unknown action.", "తెలియని చర్య.", "अज्ञात कार्य।"],

    // ---- mothers ----
    ["Register pregnant woman", "గర్భిణిని నమోదు చేయండి", "गर्भवती महिला का पंजीकरण"],
    ["Record nutrition", "పోషకాహారం నమోదు", "पोषण दर्ज करें"], ["Nutrition education", "పోషకాహార అవగాహన", "पोषण शिक्षा"],
    ["Filter mothers", "తల్లులను వడపోయండి", "माताएं छांटें"], ["Search by name", "పేరుతో వెతకండి", "नाम से खोजें"],
    ["Pregnant", "గర్భిణి", "गर्भवती"], ["Lactating", "బాలింత", "धात्री"], ["Completed", "పూర్తయింది", "पूर्ण"], ["All", "అందరూ", "सभी"],
    ["visit due", "సందర్శన బాకీ", "भेंट बाकी"], ["incomplete", "అసంపూర్ణం", "अधूरा"], ["sensitive", "సున్నితమైనది", "संवेदनशील"],
    ["Telangana (Arogya Lakshmi)", "తెలంగాణ (ఆరోగ్య లక్ష్మి)", "तेलंगाना (आरोग्य लक्ष्मी)"], ["Generic Poshan 2.0", "సాధారణ పోషణ్ 2.0", "सामान्य पोषण 2.0"],
    ["Pregnancy and lactating support. Medical advice comes from the ANM or doctor.", "గర్భిణులు, బాలింతలకు సహాయం. వైద్య సలహా ANM లేదా డాక్టర్ నుంచే రావాలి.", "गर्भवती और धात्री माताओं की सहायता। चिकित्सा सलाह ANM या डॉक्टर से ही मिलती है।"],
    ["Register pregnant beneficiary", "గర్భిణి లబ్ధిదారు నమోదు", "गर्भवती लाभार्थी का पंजीकरण"],
    ["Age (years, optional)", "వయస్సు (ఏళ్లు, ఐచ్ఛికం)", "उम्र (वर्ष, वैकल्पिक)"], ["Mobile number (optional)", "మొబైల్ నంబర్ (ఐచ్ఛికం)", "मोबाइल नंबर (वैकल्पिक)"],
    ["Village or ward", "గ్రామం లేదా వార్డు", "गांव या वार्ड"], ["Registration date", "నమోదు తేదీ", "पंजीकरण की तारीख"],
    ["Expected delivery date (from health records)", "ప్రసవ అంచనా తేదీ (ఆరోగ్య రికార్డు నుంచి)", "प्रसव की अनुमानित तारीख (स्वास्थ्य रिकॉर्ड से)"],
    ["Only the details you have are needed. Missing ones are marked incomplete and show up in your task list.", "మీ దగ్గర ఉన్న వివరాలు చాలు. లేనివి అసంపూర్ణంగా గుర్తించి మీ పనుల జాబితాలో చూపిస్తాం.", "जो जानकारी आपके पास है, वही काफ़ी है। बाकी अधूरी मानी जाएगी और आपकी काम-सूची में दिखेगी।"],
    ["Register", "నమోదు చేయండి", "पंजीकरण करें"],
    ["Linked children", "లింక్ అయిన పిల్లలు", "जुड़े हुए बच्चे"], ["Record home visit", "గృహ సందర్శన నమోదు", "गृह भेंट दर्ज करें"], ["Record birth", "జననం నమోదు", "जन्म दर्ज करें"],
    ["Refer to ANM / PHC", "ANM / PHCకి రిఫర్ చేయండి", "ANM / PHC को रेफ़र करें"],
    ["Nutrition received", "తీసుకున్న పోషకాహారం", "मिला पोषण"], ["Health services (from ANM / health records)", "ఆరోగ్య సేవలు (ANM / ఆరోగ్య రికార్డుల నుంచి)", "स्वास्थ्य सेवाएं (ANM / स्वास्थ्य रिकॉर्ड से)"],
    ["Referrals", "రిఫరల్స్", "रेफरल"],
    ["Balamitra records what the ANM or health record supplies. It does not interpret medical measurements or give diagnoses.", "ANM లేదా ఆరోగ్య రికార్డు ఇచ్చిన దాన్నే బాలమిత్ర నమోదు చేస్తుంది. వైద్య కొలతలను విశ్లేషించదు, నిర్ధారణ చెప్పదు.", "बालमित्र वही दर्ज करता है जो ANM या स्वास्थ्य रिकॉर्ड देता है। यह चिकित्सा माप की व्याख्या या निदान नहीं करता।"],
    ["received", "తీసుకున్నారు", "मिला"], ["absent", "గైర్హాజరు", "अनुपस्थित"],
    ["Counselling given", "కౌన్సెలింగ్ ఇచ్చారు", "परामर्श दिया"], ["Topics discussed", "చర్చించిన అంశాలు", "चर्चा के विषय"],
    ["Breastfeeding", "తల్లిపాలు", "स्तनपान"], ["Anaemia", "రక్తహీనత", "खून की कमी (एनीमिया)"], ["Hygiene", "పరిశుభ్రత", "स्वच्छता"], ["Immunisation", "టీకాలు", "टीकाकरण"],
    ["Questions or concerns raised", "అడిగిన ప్రశ్నలు లేదా ఆందోళనలు", "पूछे गए सवाल या चिंताएं"], ["Follow-up date (optional)", "తదుపరి సందర్శన తేదీ (ఐచ్ఛికం)", "फ़ॉलो-अप की तारीख (वैकल्पिक)"],
    ["Save visit", "సందర్శన సేవ్ చేయండి", "भेंट सहेजें"], ["Home visit saved", "గృహ సందర్శన సేవ్ అయింది", "गृह भेंट सहेजी गई"],
    ["This closes the pregnancy record (kept as history) and creates the baby's child record linked to the mother. The baby starts in the 0 to 6 month group automatically.",
      "ఇది గర్భిణి రికార్డును మూసివేస్తుంది (చరిత్రగా ఉంటుంది), తల్లికి లింక్ చేసి బిడ్డ రికార్డు సృష్టిస్తుంది. బిడ్డ ఆటోమేటిక్‌గా 0 నుంచి 6 నెలల వర్గంలో చేరుతుంది.",
      "इससे गर्भावस्था का रिकॉर्ड बंद होगा (इतिहास में रहेगा) और माँ से जुड़ा बच्चे का रिकॉर्ड बनेगा। बच्चा अपने-आप 0 से 6 माह समूह में आएगा।"],
    ["Outcome", "ఫలితం", "परिणाम"], ["Live birth", "సజీవ జననం", "जीवित जन्म"], ["No live birth (record handled sensitively)", "సజీవ జననం కాలేదు (సున్నితంగా నమోదు)", "जीवित जन्म नहीं (संवेदनशीलता से दर्ज)"],
    ["Date of birth", "పుట్టిన తేదీ", "जन्मतिथि"], ["Baby's name", "బిడ్డ పేరు", "बच्चे का नाम"], ["Sex", "లింగం", "लिंग"],
    ["Birth weight in kg (only from the MCP card or health worker)", "పుట్టినప్పటి బరువు కిలోల్లో (MCP కార్డు లేదా ఆరోగ్య కార్యకర్త నుంచే)", "जन्म के समय वज़न किलो में (केवल MCP कार्ड या स्वास्थ्य कार्यकर्ता से)"],
    ["Who supplied the birth weight?", "పుట్టినప్పటి బరువు ఎవరు ఇచ్చారు?", "जन्म का वज़न किसने बताया?"], ["e.g. MCP card, ANM", "ఉదా: MCP కార్డు, ANM", "जैसे MCP कार्ड, ANM"],
    ["Save birth", "జననం సేవ్ చేయండి", "जन्म सहेजें"], ["Birth recorded. Child record created.", "జననం నమోదైంది. బిడ్డ రికార్డు సృష్టించబడింది.", "जन्म दर्ज हुआ। बच्चे का रिकॉर्ड बना।"], ["Recorded", "నమోదైంది", "दर्ज हुआ"],
    ["This creates a referral for the ANM or PHC to see. It is a hand-over, not a diagnosis.", "ఇది ANM లేదా PHC చూడటానికి రిఫరల్ సృష్టిస్తుంది. ఇది అప్పగింత మాత్రమే, నిర్ధారణ కాదు.", "इससे ANM या PHC के लिए रेफरल बनता है। यह सौंपना है, निदान नहीं।"],
    ["Refer to", "ఎవరికి రిఫర్", "किसे रेफ़र"], ["What did you notice or what is needed?", "మీరు ఏమి గమనించారు, లేదా ఏమి కావాలి?", "आपने क्या देखा, या क्या चाहिए?"], ["Urgent", "అత్యవసరం", "तत्काल"],
    ["Create referral", "రిఫరల్ సృష్టించండి", "रेफरल बनाएं"], ["Referral created", "రిఫరల్ సృష్టించబడింది", "रेफरल बना"],
    ["Already recorded today. Saving again will ask you to confirm a replacement.", "ఈరోజు ఇప్పటికే నమోదైంది. మళ్లీ సేవ్ చేస్తే మార్చాలా అని అడుగుతుంది.", "आज पहले ही दर्ज है। फिर से सहेजने पर बदलने की पुष्टि मांगी जाएगी।"],
    ["Items given", "ఇచ్చిన వస్తువులు", "दी गई सामग्री"], ["Tick names (recommended)", "పేర్లు టిక్ చేయండి (సిఫార్సు)", "नामों पर टिक करें (सुझाया गया)"], ["Headcount only", "లెక్క మాత్రమే", "सिर्फ़ गिनती"],
    ["Received today", "ఈరోజు తీసుకున్నవారు", "आज मिला"], ["No one is registered in this group.", "ఈ వర్గంలో ఎవరూ నమోదు కాలేదు.", "इस समूह में कोई पंजीकृत नहीं है।"],
    ["Ticked = received. Unticked = absent. This updates each person's history, attendance and stock.", "టిక్ = తీసుకున్నారు. టిక్ లేదు = గైర్హాజరు. ఇది ప్రతి ఒక్కరి చరిత్ర, హాజరు, నిల్వను అప్‌డేట్ చేస్తుంది.", "टिक = मिला। बिना टिक = अनुपस्थित। इससे हर व्यक्ति का इतिहास, उपस्थिति और स्टॉक अपडेट होता है।"],
    ["Absent / missed", "గైర్హాజరు / తప్పిపోయినవి", "अनुपस्थित / छूटे"],
    ["Programme profile: Telangana Arogya Lakshmi style entitlement (hot meal, egg, 200 ml milk for pregnant and lactating women). Configurable for other states.",
      "కార్యక్రమం: తెలంగాణ ఆరోగ్య లక్ష్మి తరహా అర్హత (గర్భిణులు, బాలింతలకు వేడి భోజనం, గుడ్డు, 200 మి.లీ. పాలు). ఇతర రాష్ట్రాలకు మార్చుకోవచ్చు.",
      "कार्यक्रम: तेलंगाना आरोग्य लक्ष्मी जैसी पात्रता (गर्भवती और धात्री महिलाओं को गर्म भोजन, अंडा, 200 मि.ली. दूध)। दूसरे राज्यों के लिए बदला जा सकता है।"],
    ["Save distribution", "పంపిణీ సేవ్ చేయండి", "वितरण सहेजें"], ["Distribution saved", "పంపిణీ సేవ్ అయింది", "वितरण सहेजा गया"],
    ["Replace the earlier record with this one?", "ముందటి రికార్డును దీనితో మార్చాలా?", "पहले वाले रिकॉर्ड को इससे बदलें?"],
    ["General awareness messages only. No doses and no treatment advice: those come from the ANM or doctor. Telugu and Hindi text should be reviewed by a native speaker before field use.",
      "ఇవి సాధారణ అవగాహన సందేశాలు మాత్రమే. మోతాదులు, చికిత్స సలహాలు లేవు: అవి ANM లేదా డాక్టర్ ఇస్తారు. క్షేత్రంలో వాడే ముందు తెలుగు, హిందీ పాఠాన్ని మాతృభాషీయులు సరిచూడాలి.",
      "ये केवल सामान्य जागरूकता संदेश हैं। कोई खुराक या इलाज की सलाह नहीं: वह ANM या डॉक्टर देते हैं। फ़ील्ड में इस्तेमाल से पहले तेलुगु और हिंदी पाठ की जांच मूल भाषी से करवाएं।"],
    // server messages: maternal and records
    ["A completed visit date cannot be in the future.", "పూర్తయిన సందర్శన తేదీ భవిష్యత్తులో ఉండకూడదు.", "पूरी हुई भेंट की तारीख भविष्य की नहीं हो सकती।"],
    ["Age must be a whole number between 12 and 55.", "వయస్సు 12 నుంచి 55 మధ్య పూర్ణ సంఖ్య కావాలి.", "उम्र 12 से 55 के बीच पूर्ण संख्या होनी चाहिए।"],
    ["Beneficiary not found.", "లబ్ధిదారు దొరకలేదు.", "लाभार्थी नहीं मिला।"],
    ["Birth date is long before the pregnancy registration. Check the date.", "జనన తేదీ గర్భిణి నమోదు కంటే చాలా ముందు ఉంది. తేదీ సరిచూడండి.", "जन्म की तारीख पंजीकरण से बहुत पहले की है। तारीख जांचें।"],
    ["Birth date must be today or earlier.", "జనన తేదీ ఈరోజు లేదా అంతకు ముందు ఉండాలి.", "जन्म की तारीख आज या उससे पहले की होनी चाहिए।"],
    ["Birth weight can only be recorded when supplied by a health worker or the MCP card. Say who supplied it.", "ఆరోగ్య కార్యకర్త లేదా MCP కార్డు ఇచ్చినప్పుడే పుట్టినప్పటి బరువు నమోదు చేయవచ్చు. ఎవరు ఇచ్చారో చెప్పండి.", "जन्म का वज़न तभी दर्ज होगा जब स्वास्थ्य कार्यकर्ता या MCP कार्ड से मिला हो। बताएं किसने दिया।"],
    ["Birth weight looks wrong. Enter it in kilograms (0.5 to 6.5).", "పుట్టినప్పటి బరువు తప్పుగా ఉంది. కిలోల్లో (0.5 నుంచి 6.5) ఇవ్వండి.", "जन्म का वज़न गलत लग रहा है। किलो में (0.5 से 6.5) लिखें।"],
    ["Choose a child in your class.", "మీ తరగతిలోని బిడ్డను ఎంచుకోండి.", "अपनी कक्षा का बच्चा चुनें।"], ["Choose mother or child.", "తల్లి లేదా బిడ్డను ఎంచుకోండి.", "माँ या बच्चा चुनें।"],
    ["Choose who this is for and give a reason.", "ఇది ఎవరి కోసమో ఎంచుకుని కారణం ఇవ్వండి.", "यह किसके लिए है चुनें और कारण बताएं।"], ["Contact number looks wrong.", "ఫోన్ నంబర్ తప్పుగా ఉంది.", "फ़ोन नंबर गलत लग रहा है।"],
    ["Counts match the register but no names were marked, so beneficiary-wise history is not updated.", "లెక్క రిజిస్టర్‌తో సరిపోయింది కానీ పేర్లు గుర్తించలేదు, కాబట్టి ఒక్కొక్కరి చరిత్ర అప్‌డేట్ కాలేదు.", "गिनती रजिस्टर से मेल खाती है पर नाम नहीं चुने, इसलिए हर लाभार्थी का इतिहास अपडेट नहीं हुआ।"],
    ["Describe what you noticed.", "మీరు గమనించినదాన్ని వివరించండి.", "जो देखा उसका वर्णन करें।"],
    ["Expected delivery date must be within 300 days after registration.", "ప్రసవ అంచనా తేదీ నమోదు నుంచి 300 రోజుల లోపు ఉండాలి.", "प्रसव की अनुमानित तारीख पंजीकरण के 300 दिन के भीतर होनी चाहिए।"],
    ["Medical measurements are only accepted when a health professional or health record supplied them. Say who supplied them.", "ఆరోగ్య నిపుణులు లేదా ఆరోగ్య రికార్డు ఇచ్చిన వైద్య కొలతలే స్వీకరిస్తాం. ఎవరు ఇచ్చారో చెప్పండి.", "चिकित्सा माप तभी लिए जाते हैं जब स्वास्थ्य विशेषज्ञ या रिकॉर्ड से मिले हों। बताएं किसने दिए।"],
    ["Mother's name is required.", "తల్లి పేరు తప్పనిసరి.", "माँ का नाम ज़रूरी है।"], ["Registration date must be today or earlier.", "నమోదు తేదీ ఈరోజు లేదా అంతకు ముందు ఉండాలి.", "पंजीकरण की तारीख आज या उससे पहले की होनी चाहिए।"],
    ["Sent to the Anganwadi worker.", "అంగన్‌వాడీ కార్యకర్తకు పంపాం.", "आंगनवाड़ी कार्यकर्ता को भेजा गया।"], ["Sent to the Anganwadi worker", "అంగన్‌వాడీ కార్యకర్తకు పంపాం", "आंगनवाड़ी कार्यकर्ता को भेजा गया"],
    ["A home visit for this person is already recorded on this date.", "ఈ తేదీన ఈ వ్యక్తికి గృహ సందర్శన ఇప్పటికే నమోదైంది.", "इस तारीख को इस व्यक्ति की गृह भेंट पहले से दर्ज है।"],
    ["Choose a beneficiary group.", "లబ్ధిదారు వర్గాన్ని ఎంచుకోండి.", "लाभार्थी समूह चुनें।"], ["Counts must be whole numbers.", "లెక్కలు పూర్ణ సంఖ్యలు కావాలి.", "गिनती पूर्ण संख्या होनी चाहिए।"],
    ["Distribution date cannot be in the future.", "పంపిణీ తేదీ భవిష్యత్తులో ఉండకూడదు.", "वितरण की तारीख भविष्य की नहीं हो सकती।"],
    ["Enter how many were served or absent.", "ఎంత మందికి ఇచ్చారో లేదా ఎంత మంది గైర్హాజరో ఇవ్వండి.", "कितनों को दिया या कितने अनुपस्थित थे, लिखें।"],
    ["Follow-up date must be on or after the visit date.", "తదుపరి సందర్శన తేదీ ఈ సందర్శన రోజు లేదా తర్వాత ఉండాలి.", "फ़ॉलो-अप की तारीख भेंट की तारीख या उसके बाद की होनी चाहिए।"],
    ["Mother not found.", "తల్లి దొరకలేదు.", "माँ नहीं मिली।"], ["Not found.", "దొరకలేదు.", "नहीं मिला।"],
    ["Records older than 31 days cannot be added here.", "31 రోజుల కంటే పాత రికార్డులు ఇక్కడ చేర్చలేం.", "31 दिन से पुराने रिकॉर्ड यहां नहीं जोड़ सकते।"],
    ["This mother has no open pregnancy to close.", "ఈ తల్లికి మూసివేయాల్సిన గర్భిణి రికార్డు లేదు.", "इस माँ का कोई खुला गर्भावस्था रिकॉर्ड नहीं है।"],
    ["Visit date cannot be in the future.", "సందర్శన తేదీ భవిష్యత్తులో ఉండకూడదు.", "भेंट की तारीख भविष्य की नहीं हो सकती।"],
    ["A first measurement needs a weight.", "మొదటి కొలతకు బరువు కావాలి.", "पहले माप के लिए वज़न चाहिए।"],
    ["Activity date cannot be in the future.", "కార్యకలాపం తేదీ భవిష్యత్తులో ఉండకూడదు.", "गतिविधि की तारीख भविष्य की नहीं हो सकती।"],
    ["Attendance date cannot be in the future.", "హాజరు తేదీ భవిష్యత్తులో ఉండకూడదు.", "उपस्थिति की तारीख भविष्य की नहीं हो सकती।"],
    ["Choose a child in the pre-school group.", "ప్రీస్కూల్ వర్గంలోని బిడ్డను ఎంచుకోండి.", "प्री-स्कूल समूह का बच्चा चुनें।"], ["Choose a child.", "బిడ్డను ఎంచుకోండి.", "बच्चा चुनें।"],
    ["Choose a learning area.", "అభ్యాస రంగాన్ని ఎంచుకోండి.", "सीखने का क्षेत्र चुनें।"], ["Give a weight or a height.", "బరువు లేదా ఎత్తు ఇవ్వండి.", "वज़न या लंबाई दें।"],
    ["Measurement date cannot be in the future.", "కొలత తేదీ భవిష్యత్తులో ఉండకూడదు.", "माप की तारीख भविष्य की नहीं हो सकती।"], ["Say what the activity was.", "కార్యకలాపం ఏమిటో చెప్పండి.", "बताएं गतिविधि क्या थी।"],
    ["Say who was present.", "ఎవరు హాజరయ్యారో చెప్పండి.", "बताएं कौन उपस्थित था।"], ["Someone in this list is not in the pre-school group.", "ఈ జాబితాలో ఒకరు ప్రీస్కూల్ వర్గంలో లేరు.", "इस सूची में कोई प्री-स्कूल समूह में नहीं है।"],
    ["This activity is already recorded for that day.", "ఆ రోజుకు ఈ కార్యకలాపం ఇప్పటికే నమోదైంది.", "उस दिन यह गतिविधि पहले से दर्ज है।"], ["Weight and height must be numbers.", "బరువు, ఎత్తు సంఖ్యలు కావాలి.", "वज़न और लंबाई संख्या होनी चाहिए।"],
    ["Write what you saw.", "మీరు చూసినది రాయండి.", "जो देखा वह लिखें।"],
    ["Please enter the date of birth", "దయచేసి పుట్టిన తేదీ ఇవ్వండి", "कृपया जन्मतिथि दें"],

    // ---- registers ----
    ["One entry updates every register and the monthly report. These are views of the same records.", "ఒక్కసారి నమోదు చేస్తే అన్ని రిజిస్టర్లు, నెలవారీ నివేదిక అప్‌డేట్ అవుతాయి. ఇవన్నీ అవే రికార్డుల రూపాలు.", "एक बार दर्ज करने पर हर रजिस्टर और मासिक रिपोर्ट अपडेट होती है। ये सब एक ही रिकॉर्ड के रूप हैं।"],
    ["Monthly report", "నెలవారీ నివేదిక", "मासिक रिपोर्ट"], ["Download CSV", "CSV డౌన్‌లోడ్", "CSV डाउनलोड करें"], ["No entries yet.", "ఇంకా ఎంట్రీలు లేవు.", "अभी कोई प्रविष्टि नहीं।"],
    ["No registers available.", "రిజిస్టర్లు అందుబాటులో లేవు.", "कोई रजिस्टर उपलब्ध नहीं।"], ["Could not load this register.", "ఈ రిజిస్టర్ లోడ్ కాలేదు.", "यह रजिस्टर लोड नहीं हुआ।"],
    ["Could not build the report.", "నివేదిక తయారు కాలేదు.", "रिपोर्ट नहीं बन सकी।"],
    ["Pregnancy", "గర్భిణులు", "गर्भावस्था"], ["Attendance", "హాజరు", "उपस्थिति"], ["Health coordination", "ఆరోగ్య సమన్వయం", "स्वास्थ्य समन्वय"],
    ["Pre-school activities", "ప్రీస్కూల్ కార్యకలాపాలు", "प्री-स्कूल गतिविधियां"], ["Food stock", "ఆహార నిల్వ", "खाद्य स्टॉक"], ["Visual observations", "ఫోటో పరిశీలనలు", "फ़ोटो अवलोकन"],
    ["Pregnancy beneficiary register", "గర్భిణి లబ్ధిదారుల రిజిస్టర్", "गर्भवती लाभार्थी रजिस्टर"], ["Lactating mother register", "బాలింతల రిజిస్టర్", "धात्री माता रजिस्टर"],
    ["Child beneficiary register", "బాల లబ్ధిదారుల రిజిస్టర్", "बाल लाभार्थी रजिस्टर"], ["Nutrition distribution register", "పోషకాహార పంపిణీ రిజిస్టర్", "पोषण वितरण रजिस्टर"],
    ["Attendance register (today)", "హాజరు రిజిస్టర్ (నేడు)", "उपस्थिति रजिस्टर (आज)"], ["Growth monitoring register", "ఎదుగుదల పర్యవేక్షణ రిజిస్టర్", "वृद्धि निगरानी रजिस्टर"],
    ["Home visit register", "గృహ సందర్శన రిజిస్టర్", "गृह भेंट रजिस्टर"], ["Health service coordination register", "ఆరోగ్య సేవల సమన్వయ రిజిస్టర్", "स्वास्थ्य सेवा समन्वय रजिस्टर"],
    ["Pre-school attendance register", "ప్రీస్కూల్ హాజరు రిజిస్టర్", "प्री-स्कूल उपस्थिति रजिस्टर"], ["Pre-school activity register", "ప్రీస్కూల్ కార్యకలాపాల రిజిస్టర్", "प्री-स्कूल गतिविधि रजिस्टर"],
    ["Referral register", "రిఫరల్ రిజిస్టర్", "रेफरल रजिस्टर"], ["Food stock register", "ఆహార నిల్వ రిజిస్టర్", "खाद्य स्टॉक रजिस्टर"], ["Visual observation register", "ఫోటో పరిశీలన రిజిస్టర్", "फ़ोटो अवलोकन रजिस्टर"],
    ["Modelled on the usual Anganwadi register layout. Not every register here is a separate mandatory government register.", "సాధారణ అంగన్‌వాడీ రిజిస్టర్ నమూనాలో తయారైంది. ఇక్కడి ప్రతి రిజిస్టర్ వేరే తప్పనిసరి ప్రభుత్వ రిజిస్టర్ కాదు.", "सामान्य आंगनवाड़ी रजिस्टर के ढांचे पर बना। यहां का हर रजिस्टर अलग अनिवार्य सरकारी रजिस्टर नहीं है।"],
    ["A Balamitra working register built from the same records. It is not claimed to be a mandatory government register.", "అవే రికార్డులతో తయారైన బాలమిత్ర పని రిజిస్టర్. ఇది తప్పనిసరి ప్రభుత్వ రిజిస్టర్ అని చెప్పడం లేదు.", "उन्हीं रिकॉर्ड से बना बालमित्र का कामकाजी रजिस्टर। इसे अनिवार्य सरकारी रजिस्टर नहीं बताया गया है।"],
    ["Observation support only. These are not diagnoses.", "పరిశీలనకు సహాయం మాత్రమే. ఇవి నిర్ధారణలు కావు.", "केवल अवलोकन में सहायता। ये निदान नहीं हैं।"],
    ["Village / ward", "గ్రామం / వార్డు", "गांव / वार्ड"], ["Registered", "నమోదు", "पंजीकृत"], ["Days to EDD", "ప్రసవానికి రోజులు", "प्रसव में दिन"], ["Last home visit", "చివరి గృహ సందర్శన", "पिछली गृह भेंट"],
    ["Missing details", "లేని వివరాలు", "छूटी जानकारी"], ["Delivery date", "ప్రసవ తేదీ", "प्रसव की तारीख"], ["Baby", "బిడ్డ", "शिशु"], ["Support until", "సహాయం వరకు", "सहायता तक"],
    ["Age group", "వయస్సు వర్గం", "आयु समूह"], ["Mother", "తల్లి", "माँ"], ["Last weight (kg)", "చివరి బరువు (కిలో)", "पिछला वज़न (किलो)"], ["Measured on", "కొలిచిన తేదీ", "माप की तारीख"],
    ["Recorded by", "నమోదు చేసినవారు", "दर्ज करने वाले"], ["Weight (kg)", "బరువు (కిలో)", "वज़न (किलो)"], ["Height (cm)", "ఎత్తు (సెం.మీ.)", "लंबाई (से.मी.)"],
    ["Weight-for-age (proxy)", "వయస్సుకు తగిన బరువు (అంచనా)", "उम्र के हिसाब से वज़न (अनुमान)"], ["Beneficiary", "లబ్ధిదారు", "लाभार्थी"], ["Questions or concerns", "ప్రశ్నలు లేదా ఆందోళనలు", "सवाल या चिंताएं"],
    ["Type", "రకం", "प्रकार"], ["Scheduled", "షెడ్యూల్", "निर्धारित"], ["Done on", "చేసిన తేదీ", "कब हुआ"], ["Notes", "గమనికలు", "नोट"],
    ["For", "ఎవరికి", "किसके लिए"], ["Reason", "కారణం", "कारण"], ["Raised from", "ఎక్కడి నుంచి", "कहां से"], ["Referred to", "రిఫర్ చేసినది", "किसे रेफ़र"],
    ["Item", "వస్తువు", "सामग्री"], ["Unit", "యూనిట్", "इकाई"], ["Opening", "ప్రారంభ నిల్వ", "शुरुआती स्टॉक"], ["Received", "వచ్చినవి", "प्राप्त"], ["Issued", "ఇచ్చినవి", "दिया गया"], ["Balance", "మిగిలినవి", "बाकी"],
    ["Age then", "అప్పటి వయస్సు", "तब उम्र"], ["Area", "భాగం", "हिस्सा"], ["Features noted", "గమనించిన లక్షణాలు", "देखे गए लक्षण"], ["Consent", "అనుమతి", "सहमति"],
    ["Measurement pending", "కొలత మిగిలి ఉంది", "माप बाकी"], ["Up to date", "తాజాగా ఉంది", "अद्यतन"], ["estimated, please confirm", "అంచనా, దయచేసి నిర్ధారించండి", "अनुमानित, कृपया पुष्टि करें"],
    ["given", "ఇచ్చారు", "दी गई"], ["withdrawn", "ఉపసంహరించారు", "वापस ली गई"], ["planned", "ప్రణాళికలో", "योजना में"], ["done", "పూర్తయింది", "पूरा"], ["missed", "తప్పిపోయింది", "छूट गया"],
    ["open", "తెరిచి ఉంది", "खुला"], ["open (urgent)", "తెరిచి ఉంది (అత్యవసరం)", "खुला (तत्काल)"], ["closed", "మూసివేశారు", "बंद"], ["completed", "పూర్తయింది", "पूर्ण"],
    ["cognitive", "ఆలోచన", "सोच"], ["communication", "భాష", "भाषा"], ["motor", "కదలిక", "गति"], ["social emotional", "సామాజిక, భావోద్వేగ", "सामाजिक और भावनात्मक"],
    ["Antenatal visit", "గర్భిణి పరీక్ష", "प्रसव-पूर्व जांच"], ["ANM visit", "ANM సందర్శన", "ANM भेंट"], ["Health check-up", "ఆరోగ్య పరీక్ష", "स्वास्थ्य जांच"],
    ["Visual observation", "ఫోటో పరిశీలన", "फ़ोटो अवलोकन"], ["Worker", "కార్యకర్త", "कार्यकर्ता"], ["Teacher concern", "టీచర్ ఆందోళన", "शिक्षिका की चिंता"], ["Speech screener", "మాట పరీక్ష", "वाणी जांच"],
    // monthly report
    ["Calculated from the records entered in Balamitra. Not written by a language model. Sample data.", "బాలమిత్రలో నమోదైన రికార్డుల నుంచి లెక్కించాం. భాషా మోడల్ రాయలేదు. నమూనా డేటా.", "बालमित्र में दर्ज रिकॉर्ड से गणना की गई। भाषा मॉडल ने नहीं लिखा। नमूना डेटा।"],
    ["maternal", "తల్లులు", "मातृ"], ["nutrition", "పోషకాహారం", "पोषण"], ["growth", "ఎదుగుదల", "वृद्धि"], ["home Visits", "గృహ సందర్శనలు", "गृह भेंट"], ["health Coordination", "ఆరోగ్య సమన్వయం", "स्वास्थ्य समन्वय"],
    ["referrals", "రిఫరల్స్", "रेफरल"], ["visual Observations", "ఫోటో పరిశీలనలు", "फ़ोटो अवलोकन"], ["preschool", "ప్రీస్కూల్", "प्री-स्कूल"],
    ["pregnant now", "ప్రస్తుత గర్భిణులు", "अभी गर्भवती"], ["lactating now", "ప్రస్తుత బాలింతలు", "अभी धात्री"], ["new registrations", "కొత్త నమోదులు", "नए पंजीकरण"], ["births recorded", "నమోదైన జననాలు", "दर्ज जन्म"],
    ["issued", "ఇచ్చినవి", "दिया गया"], ["days elapsed", "గడిచిన రోజులు", "बीते दिन"], ["missed distribution days", "పంపిణీ జరగని రోజులు", "वितरण छूटे दिन"],
    ["measured this month", "ఈ నెల కొలిచినవారు", "इस माह मापे गए"], ["below expected range", "అంచనా పరిధి కంటే తక్కువ", "अपेक्षित सीमा से नीचे"], ["total", "మొత్తం", "कुल"],
    ["with counselling", "కౌన్సెలింగ్‌తో", "परामर्श के साथ"], ["follow ups pending", "బాకీ ఉన్న తదుపరి సందర్శనలు", "बाकी फ़ॉलो-अप"], ["raised this month", "ఈ నెల ఇచ్చినవి", "इस माह बने"], ["open now", "ప్రస్తుతం తెరిచినవి", "अभी खुले"],
    ["referred for professional assessment", "నిపుణుల పరీక్షకు పంపినవి", "विशेषज्ञ जांच के लिए भेजे"], ["children", "పిల్లలు", "बच्चे"], ["attendance days recorded", "హాజరు నమోదైన రోజులు", "उपस्थिति दर्ज दिन"],
    ["average attendance percent", "సగటు హాజరు శాతం", "औसत उपस्थिति प्रतिशत"], ["activities held", "జరిగిన కార్యకలాపాలు", "हुई गतिविधियां"], ["learning notes", "అభ్యాస గమనికలు", "सीखने के नोट"], ["children by age group", "వయస్సు వర్గాల వారీగా పిల్లలు", "आयु समूह के अनुसार बच्चे"],
    ["Days with no record are counted as missed. Holidays and Sundays are not subtracted.", "రికార్డు లేని రోజులను తప్పిపోయినవిగా లెక్కిస్తాం. సెలవులు, ఆదివారాలు తీసివేయలేదు.", "जिन दिनों का रिकॉर्ड नहीं, उन्हें छूटा माना गया है। छुट्टियां और रविवार घटाए नहीं गए।"],
    ["'Below expected range' uses an approximate WHO median proxy and is a prompt to ask health staff, not a diagnosis.", "'అంచనా పరిధి కంటే తక్కువ' అనేది సుమారు WHO మధ్యస్థ విలువపై ఆధారపడింది; ఆరోగ్య సిబ్బందిని అడగడానికి సూచన మాత్రమే, నిర్ధారణ కాదు.", "'अपेक्षित सीमा से नीचे' WHO के अनुमानित मध्य मान पर आधारित है; यह स्वास्थ्य कर्मी से पूछने का संकेत है, निदान नहीं।"],

    // ---- pre-school and teacher ----
    ["Attendance and activities", "హాజరు, కార్యకలాపాలు", "उपस्थिति और गतिविधियां"], ["Say a command", "కమాండ్ చెప్పండి", "कमांड बोलें"],
    ["All present", "అందరూ హాజరు", "सभी उपस्थित"], ["Clear", "తీసివేయి", "हटाएं"], ["Present today", "ఈరోజు హాజరు", "आज उपस्थित"],
    ["Save changes", "మార్పులు సేవ్ చేయండి", "बदलाव सहेजें"], ["Complete attendance", "హాజరు పూర్తి చేయండి", "उपस्थिति पूरी करें"], ["Edit attendance", "హాజరు మార్చండి", "उपस्थिति बदलें"],
    ["e.g. Rhymes and counting", "ఉదా: పాటలు, లెక్కలు", "जैसे कविता और गिनती"], ["Thinking", "ఆలోచన", "सोच"], ["Language", "భాష", "भाषा"], ["Movement", "కదలిక", "गति"], ["Social and emotional", "సామాజిక, భావోద్వేగ", "सामाजिक और भावनात्मक"],
    ["Children took part", "పాల్గొన్న పిల్లలు", "भाग लेने वाले बच्चे"], ["Save activity", "కార్యకలాపం సేవ్ చేయండి", "गतिविधि सहेजें"], ["Activity saved", "కార్యకలాపం సేవ్ అయింది", "गतिविधि सहेजी गई"],
    ["Learning note for a child", "బిడ్డ కోసం అభ్యాస గమనిక", "बच्चे के लिए सीखने का नोट"], ["Progress", "ప్రగతి", "प्रगति"], ["Not rated", "రేటింగ్ లేదు", "आकलन नहीं"],
    ["Just starting", "ఇప్పుడే మొదలైంది", "अभी शुरुआत"], ["Developing", "అభివృద్ధి చెందుతోంది", "विकसित हो रहा है"], ["Secure", "బాగా వచ్చింది", "पक्का"],
    ["What did you see?", "మీరు ఏమి చూశారు?", "आपने क्या देखा?"], ["Save note", "గమనిక సేవ్ చేయండి", "नोट सहेजें"], ["Note saved", "గమనిక సేవ్ అయింది", "नोट सहेजा गया"],
    ["My class", "నా తరగతి", "मेरी कक्षा"], ["Recent learning notes", "ఇటీవలి అభ్యాస గమనికలు", "हाल के सीखने के नोट"],
    ["Tell the Anganwadi worker about a concern", "అంగన్‌వాడీ కార్యకర్తకు ఆందోళన తెలియజేయండి", "आंगनवाड़ी कार्यकर्ता को चिंता बताएं"],
    ["Goes to the Anganwadi worker, who can involve the ANM. You are not expected to judge what it is.", "ఇది అంగన్‌వాడీ కార్యకర్తకు వెళ్తుంది, వారు ANMని సంప్రదించగలరు. అది ఏమిటో మీరు నిర్ణయించాల్సిన అవసరం లేదు.", "यह आंगनवाड़ी कार्यकर्ता को जाएगा, जो ANM को बुला सकती हैं। आपको यह तय नहीं करना कि यह क्या है।"],
    ["What did you notice?", "మీరు ఏమి గమనించారు?", "आपने क्या देखा?"], ["Send", "పంపండి", "भेजें"],

    // ---- photo observation ----
    ["Photo observation", "ఫోటో పరిశీలన", "फ़ोटो अवलोकन"],
    ["Observation support only. Not a diagnosis. Balamitra does not name conditions from photographs, does not infer genetic conditions from faces, and does not give probabilities.",
      "పరిశీలనకు సహాయం మాత్రమే. ఇది నిర్ధారణ కాదు. బాలమిత్ర ఫోటోల నుంచి వ్యాధుల పేర్లు చెప్పదు, ముఖం చూసి జన్యు పరిస్థితులను ఊహించదు, సంభావ్యతలు ఇవ్వదు.",
      "केवल अवलोकन में सहायता। यह निदान नहीं है। बालमित्र फ़ोटो से बीमारी का नाम नहीं बताता, चेहरे से आनुवंशिक स्थिति का अनुमान नहीं लगाता, और संभावना नहीं बताता।"],
    ["1. Child", "1. బిడ్డ", "1. बच्चा"], ["2. What are you looking at?", "2. మీరు దేనిని చూస్తున్నారు?", "2. आप क्या देख रहे हैं?"], ["Category", "విభాగం", "श्रेणी"],
    ["Reference guide", "మార్గదర్శి", "संदर्भ गाइड"], ["Photo tip:", "ఫోటో చిట్కా:", "फ़ोटो सुझाव:"],
    ["Original line schematics made for this project, released under CC0. They show where to look, not what a condition looks like.", "ఈ ప్రాజెక్ట్ కోసం గీసిన అసలు రేఖాచిత్రాలు (CC0). ఎక్కడ చూడాలో చూపిస్తాయి, వ్యాధి ఎలా ఉంటుందో కాదు.", "इस प्रोजेक्ट के लिए बने मूल रेखाचित्र (CC0)। ये बताते हैं कहां देखना है, बीमारी कैसी दिखती है यह नहीं।"],
    ["3. Consent", "3. అనుమతి", "3. सहमति"],
    ["The parent or guardian agreed to this photo being taken and kept in this record. They can ask for it to be deleted.", "ఈ ఫోటో తీసి ఈ రికార్డులో ఉంచడానికి తల్లిదండ్రులు లేదా సంరక్షకులు అంగీకరించారు. వారు దాన్ని తొలగించమని అడగవచ్చు.", "माता-पिता या अभिभावक इस फ़ोटो को लेने और रिकॉर्ड में रखने के लिए सहमत हैं। वे इसे हटाने को कह सकते हैं।"],
    ["Who gave consent?", "అనుమతి ఎవరు ఇచ్చారు?", "सहमति किसने दी?"], ["e.g. mother, Smt. X", "ఉదా: తల్లి, శ్రీమతి X", "जैसे माँ, श्रीमती X"], ["How was consent given?", "అనుమతి ఎలా ఇచ్చారు?", "सहमति कैसे दी?"],
    ["Spoken", "మాటల ద్వారా", "बोलकर"], ["Written", "రాతపూర్వకంగా", "लिखित"], ["4. Photo", "4. ఫోటో", "4. फ़ोटो"],
    ["5. Your own observation (tick only what you can see)", "5. మీ పరిశీలన (కనిపించేవాటినే టిక్ చేయండి)", "5. आपका अवलोकन (केवल जो दिखे उस पर टिक करें)"],
    ["I am not sure what I am seeing", "నేను చూస్తున్నది ఏమిటో నాకు ఖచ్చితంగా తెలియదు", "मुझे पक्का नहीं पता कि मैं क्या देख रहा/रही हूं"],
    ["Note (optional)", "గమనిక (ఐచ్ఛికం)", "नोट (वैकल्पिक)"], ["Record observation", "పరిశీలన నమోదు చేయండి", "अवलोकन दर्ज करें"], ["Selected photo preview", "ఎంచుకున్న ఫోటో", "चुनी गई फ़ोटो"],
    ["Photo quality is fine (checked on this device).", "ఫోటో నాణ్యత బాగుంది (ఈ ఫోన్‌లోనే తనిఖీ చేశాం).", "फ़ोटो की गुणवत्ता ठीक है (इसी फ़ोन पर जांची गई)।"],
    ["Photo is small.", "ఫోటో చిన్నగా ఉంది.", "फ़ोटो छोटी है।"], ["Photo is dark.", "ఫోటో చీకటిగా ఉంది.", "फ़ोटो अंधेरी है।"], ["Photo is washed out.", "ఫోటో మరీ వెలుతురుగా ఉంది.", "फ़ोटो बहुत उजली है।"], ["Photo looks blurry.", "ఫోటో అస్పష్టంగా ఉంది.", "फ़ोटो धुंधली है।"],
    ["You can still record it, but the result will say the image quality was not enough.", "అయినా నమోదు చేయవచ్చు, కానీ ఫోటో నాణ్యత సరిపోలేదని ఫలితం చెబుతుంది.", "फिर भी दर्ज कर सकते हैं, पर परिणाम में लिखा होगा कि फ़ोटो की गुणवत्ता काफ़ी नहीं थी।"],
    ["That file could not be read as a photo.", "ఆ ఫైల్‌ను ఫోటోగా చదవలేకపోయాం.", "यह फ़ाइल फ़ोटो के रूप में नहीं पढ़ी जा सकी।"], ["Take or choose a photo first.", "ముందుగా ఫోటో తీయండి లేదా ఎంచుకోండి.", "पहले फ़ोटो लें या चुनें।"],
    ["Not available for your role.", "మీ పాత్రకు అందుబాటులో లేదు.", "आपकी भूमिका के लिए उपलब्ध नहीं।"],
    ["Parent or guardian consent is required before a photo is stored. Record who gave it.", "ఫోటో సేవ్ చేసే ముందు తల్లిదండ్రులు లేదా సంరక్షకుల అనుమతి తప్పనిసరి. ఎవరు ఇచ్చారో నమోదు చేయండి.", "फ़ोटो सहेजने से पहले माता-पिता या अभिभावक की सहमति ज़रूरी है। दर्ज करें किसने दी।"],
    ["Observation recorded", "పరిశీలన నమోదైంది", "अवलोकन दर्ज हुआ"],
    ["No obvious visual concern identified in this image", "ఈ ఫోటోలో స్పష్టమైన ఆందోళన కనిపించలేదు", "इस फ़ोटो में कोई स्पष्ट चिंता नहीं दिखी"],
    ["Visible feature requiring professional assessment", "నిపుణుల పరీక్ష అవసరమైన లక్షణం కనిపించింది", "दिखने वाला लक्षण, जिसकी विशेषज्ञ जांच ज़रूरी है"],
    ["Image quality insufficient for assessment", "పరిశీలనకు ఫోటో నాణ్యత సరిపోలేదు", "जांच के लिए फ़ोटो की गुणवत्ता काफ़ी नहीं"],
    ["Unable to determine reliably", "నమ్మకంగా చెప్పలేము", "भरोसे से तय नहीं किया जा सकता"],
    ["Share this record with the ANM or the PHC medical officer for professional assessment.", "నిపుణుల పరీక్ష కోసం ఈ రికార్డును ANM లేదా PHC వైద్యాధికారితో పంచుకోండి.", "विशेषज्ञ जांच के लिए यह रिकॉर्ड ANM या PHC चिकित्सा अधिकारी को दिखाएं।"],
    ["Some of what you noted may need urgent care. Do not wait: take the child to the nearest health facility or call 108.", "మీరు గమనించిన వాటిలో కొన్నింటికి అత్యవసర చికిత్స అవసరం కావచ్చు. ఆలస్యం చేయకండి: బిడ్డను దగ్గరలోని ఆసుపత్రికి తీసుకెళ్లండి లేదా 108కి ఫోన్ చేయండి.", "आपने जो देखा उसमें से कुछ के लिए तुरंत इलाज ज़रूरी हो सकता है। रुकें नहीं: बच्चे को नज़दीकी स्वास्थ्य केंद्र ले जाएं या 108 पर फ़ोन करें।"],
    ["Retake the photo using the tips above.", "పై చిట్కాలతో మళ్లీ ఫోటో తీయండి.", "ऊपर के सुझावों से फ़ोटो दोबारा लें।"],
    ["If you are still unsure, ask the ANM to look. A missed feature is not ruled out.", "ఇంకా సందేహం ఉంటే ANMని చూడమని అడగండి. కనిపించని లక్షణం లేదని చెప్పలేము.", "अगर अब भी पक्का नहीं है, तो ANM से देखने को कहें। छूटा हुआ लक्षण नकारा नहीं गया है।"],
    ["No obvious visual concern was noted. This does not mean the child is healthy. Continue regular checks and ask the ANM if you are worried.", "స్పష్టమైన ఆందోళన ఏదీ కనిపించలేదు. అంటే బిడ్డ ఆరోగ్యంగా ఉందని కాదు. క్రమం తప్పకుండా పరిశీలిస్తూ ఉండండి, ఆందోళన ఉంటే ANMని అడగండి.", "कोई स्पष्ट चिंता नहीं दिखी। इसका मतलब यह नहीं कि बच्चा स्वस्थ है। नियमित जांच करते रहें और चिंता हो तो ANM से पूछें।"],
    ["What happened, step by step", "ఏమి జరిగింది, దశలవారీగా", "क्या हुआ, कदम-दर-कदम"],
    ["This is observation support, not a diagnosis. Nothing here proves a child is healthy or unwell. Parents can withdraw consent and have the photo deleted.", "ఇది పరిశీలనకు సహాయం, నిర్ధారణ కాదు. బిడ్డ ఆరోగ్యంగా ఉందని గానీ లేదని గానీ ఇది నిరూపించదు. తల్లిదండ్రులు అనుమతి ఉపసంహరించి ఫోటో తొలగించమనవచ్చు.", "यह अवलोकन में सहायता है, निदान नहीं। इससे यह साबित नहीं होता कि बच्चा स्वस्थ है या बीमार। माता-पिता सहमति वापस लेकर फ़ोटो हटवा सकते हैं।"],
    ["Child selected", "బిడ్డను ఎంచుకున్నారు", "बच्चा चुना"], ["Age retrieved from date of birth", "పుట్టిన తేదీ నుంచి వయస్సు తీసుకున్నాం", "जन्मतिथि से उम्र ली गई"], ["Category selected", "విభాగం ఎంచుకున్నారు", "श्रेणी चुनी"],
    ["Photo received", "ఫోటో అందింది", "फ़ोटो मिली"], ["Image quality checked", "ఫోటో నాణ్యత తనిఖీ", "फ़ोटो की गुणवत्ता जांची"], ["Automated image model", "ఆటోమేటిక్ ఇమేజ్ మోడల్", "स्वचालित इमेज मॉडल"],
    ["Worker's structured observation", "కార్యకర్త చెక్‌లిస్ట్ పరిశీలన", "कार्यकर्ता का जांच-सूची अवलोकन"], ["Referral created", "రిఫరల్ సృష్టించబడింది", "रेफरल बना"], ["Observation recorded", "పరిశీలన నమోదైంది", "अवलोकन दर्ज हुआ"],
    ["Suitable", "సరిపోతుంది", "उपयुक्त"], ["Not enabled (no clinically validated model)", "ప్రారంభించలేదు (వైద్యపరంగా ధృవీకరించిన మోడల్ లేదు)", "चालू नहीं (चिकित्सकीय रूप से प्रमाणित मॉडल नहीं)"],
    ["Worker unsure", "కార్యకర్తకు ఖచ్చితంగా తెలియదు", "कार्यकर्ता को पक्का नहीं"], ["Nothing noted", "ఏదీ గమనించలేదు", "कुछ नहीं देखा"],
    ["Photo is too dark. Move to daylight or a brighter spot.", "ఫోటో చీకటిగా ఉంది. పగటి వెలుగులోకి లేదా వెలుతురు ఉన్న చోటుకి వెళ్లండి.", "फ़ोटो बहुत अंधेरी है। दिन की रोशनी या उजली जगह पर जाएं।"],
    ["Photo is too bright or washed out. Avoid flash and direct glare.", "ఫోటో మరీ వెలుతురుగా ఉంది. ఫ్లాష్, నేరుగా పడే మెరుపు వద్దు.", "फ़ोटो बहुत उजली है। फ़्लैश और सीधी चमक से बचें।"],
    ["Photo looks blurry. Hold the phone steady and tap to focus.", "ఫోటో అస్పష్టంగా ఉంది. ఫోన్‌ను కదలకుండా పట్టుకుని, ఫోకస్ కోసం తాకండి.", "फ़ोटो धुंधली है। फ़ोन स्थिर रखें और फ़ोकस के लिए छुएं।"],
    // categories
    ["Eyes", "కళ్లు", "आंखें"], ["Head shape", "తల ఆకారం", "सिर का आकार"], ["Tongue appearance and colour", "నాలుక రూపం, రంగు", "जीभ का रूप और रंग"],
    ["Facial characteristics needing professional assessment", "నిపుణుల పరీక్ష అవసరమైన ముఖ లక్షణాలు", "चेहरे के लक्षण जिनकी विशेषज्ञ जांच ज़रूरी है"], ["Nail abnormalities", "గోళ్లలో మార్పులు", "नाखूनों में बदलाव"],
    ["Bone arrangement and leg orientation", "ఎముకల అమరిక, కాళ్ల తీరు", "हड्डियों की बनावट और पैरों की दिशा"], ["Spinal appearance", "వెన్నెముక రూపం", "रीढ़ का रूप"],
    ["Skin lesions and visible skin conditions", "చర్మంపై పుండ్లు, కనిపించే చర్మ మార్పులు", "त्वचा पर घाव और दिखने वाले बदलाव"],
    ["Look at the eyes, lids and the area around them in good light.", "మంచి వెలుతురులో కళ్లు, కనురెప్పలు, చుట్టుపక్కల భాగాన్ని చూడండి.", "अच्छी रोशनी में आंखें, पलकें और आसपास का हिस्सा देखें।"],
    ["Photograph both eyes together from the front at the child's eye level. Keep the face evenly lit. No flash.", "బిడ్డ కంటి ఎత్తులో ముందు నుంచి రెండు కళ్లూ కలిపి ఫోటో తీయండి. ముఖంపై సమంగా వెలుతురు ఉండాలి. ఫ్లాష్ వద్దు.", "बच्चे की आंखों की ऊंचाई पर सामने से दोनों आंखों की एक साथ फ़ोटो लें। चेहरे पर बराबर रोशनी रखें। फ़्लैश नहीं।"],
    ["Redness, watering or discharge", "ఎరుపు, నీరు కారడం లేదా స్రావం", "लाली, पानी आना या स्राव"], ["Eyes do not look aligned with each other", "రెండు కళ్లూ ఒకే దిశలో లేనట్లు కనిపిస్తున్నాయి", "दोनों आंखें एक सीध में नहीं दिखतीं"],
    ["White or cloudy look in the dark centre", "నల్లగుడ్డు మధ్యలో తెల్లగా లేదా మసకగా కనిపిస్తోంది", "काली पुतली के बीच सफ़ेद या धुंधला दिखना"], ["Drooping or swollen eyelid", "వాలిన లేదా వాచిన కనురెప్ప", "झुकी या सूजी पलक"],
    ["Injury or sudden swelling around the eye", "కంటి చుట్టూ గాయం లేదా అకస్మాత్తు వాపు", "आंख के आसपास चोट या अचानक सूजन"],
    ["Eyes can look slightly misaligned in very young infants. Note it anyway and let the health worker decide.", "చాలా చిన్న పసిపిల్లల్లో కళ్లు కొద్దిగా వేర్వేరు దిశల్లో కనిపించవచ్చు. అయినా నమోదు చేయండి, ఆరోగ్య కార్యకర్త నిర్ణయిస్తారు.", "बहुत छोटे शिशुओं में आंखें थोड़ी अलग दिख सकती हैं। फिर भी दर्ज करें और स्वास्थ्य कार्यकर्ता को तय करने दें।"],
    ["Look at the shape of the head from the front, side and above.", "ముందు, పక్క, పై నుంచి తల ఆకారాన్ని చూడండి.", "सामने, बगल और ऊपर से सिर का आकार देखें।"],
    ["Take one photo from above and one from the side with hair pulled back. Keep the child still and the head level.", "జుట్టు వెనక్కి పెట్టి ఒక ఫోటో పై నుంచి, ఒకటి పక్క నుంచి తీయండి. బిడ్డ కదలకుండా, తల నిటారుగా ఉండాలి.", "बाल पीछे करके एक फ़ोटो ऊपर से और एक बगल से लें। बच्चा स्थिर और सिर सीधा रहे।"],
    ["One side looks flatter than the other", "ఒక వైపు మరో వైపు కంటే చదునుగా ఉంది", "एक तरफ़ दूसरी से ज़्यादा चपटी दिखती है"],
    ["Head looks unusually large or small for the age (measurement needed by health staff)", "వయస్సుకు తల మరీ పెద్దగా లేదా చిన్నగా కనిపిస్తోంది (ఆరోగ్య సిబ్బంది కొలవాలి)", "उम्र के हिसाब से सिर बहुत बड़ा या छोटा दिखता है (स्वास्थ्य कर्मी माप लें)"],
    ["Soft spot on top looks bulging or sunken", "తలపై మెత్తని భాగం ఉబ్బినట్లు లేదా లోపలికి ఉన్నట్లు ఉంది", "सिर के ऊपर का नरम हिस्सा उभरा या धंसा दिखता है"], ["Lump or swelling on the head", "తలపై గడ్డ లేదా వాపు", "सिर पर गांठ या सूजन"],
    ["A soft spot is normal in young infants. Only note it if it looks bulging or sunken.", "చిన్న పసిపిల్లల్లో మెత్తని భాగం సహజం. ఉబ్బినట్లు లేదా లోపలికి ఉంటేనే నమోదు చేయండి.", "छोटे शिशुओं में नरम हिस्सा सामान्य है। उभरा या धंसा दिखे तभी दर्ज करें।"],
    ["Look at the tongue and mouth with the child's mouth open, in good light.", "మంచి వెలుతురులో బిడ్డ నోరు తెరిచినప్పుడు నాలుక, నోటిని చూడండి.", "अच्छी रोशनी में बच्चे का मुंह खुला हो तब जीभ और मुंह देखें।"],
    ["Ask the child to open the mouth and stick the tongue out gently. Use daylight. Never force the mouth open.", "నోరు తెరిచి మెల్లగా నాలుక బయటపెట్టమని బిడ్డను అడగండి. పగటి వెలుగు వాడండి. బలవంతంగా నోరు తెరవకండి.", "बच्चे से मुंह खोलकर धीरे से जीभ बाहर निकालने को कहें। दिन की रोशनी इस्तेमाल करें। ज़बरदस्ती मुंह न खोलें।"],
    ["Colour looks unusually pale, red or dark", "రంగు మరీ పాలిపోయినట్లు, ఎర్రగా లేదా ముదురుగా ఉంది", "रंग असामान्य रूप से पीला, लाल या गहरा दिखता है"], ["White patches or thick coating", "తెల్లని మచ్చలు లేదా మందపాటి పొర", "सफ़ेद धब्बे या मोटी परत"],
    ["Sores, cracks or swelling", "పుండ్లు, పగుళ్లు లేదా వాపు", "छाले, दरार या सूजन"], ["Bluish colour of tongue or lips", "నాలుక లేదా పెదవులు నీలంగా ఉన్నాయి", "जीभ या होंठ नीले"],
    ["Many babies have a thin white milk coating. Note thick patches that do not wipe off.", "చాలా పసిపిల్లలకు పలుచని తెల్లని పాల పొర ఉంటుంది. తుడిచినా పోని మందపాటి మచ్చలనే నమోదు చేయండి.", "कई शिशुओं में दूध की पतली सफ़ेद परत होती है। जो मोटे धब्बे पोंछने से न जाएं, वही दर्ज करें।"],
    ["Describe only what you can see, such as swelling or one side moving differently. Do not name a condition.", "వాపు, ఒక వైపు వేరుగా కదలడం వంటి కనిపించేదాన్నే వివరించండి. వ్యాధి పేరు చెప్పకండి.", "केवल जो दिखे वही बताएं, जैसे सूजन या एक तरफ़ का अलग हिलना। बीमारी का नाम न लें।"],
    ["Photograph the face from the front with a neutral expression, evenly lit, hair off the face.", "సాధారణ ముఖభావంతో, సమాన వెలుతురులో, జుట్టు ముఖంపై లేకుండా ముందు నుంచి ఫోటో తీయండి.", "सामान्य भाव के साथ, बराबर रोशनी में, बाल चेहरे से हटाकर सामने से फ़ोटो लें।"],
    ["Swelling of the face", "ముఖం వాపు", "चेहरे पर सूजन"], ["One side of the face moves or looks different when smiling or crying", "నవ్వినప్పుడు లేదా ఏడ్చినప్పుడు ముఖం ఒక వైపు వేరుగా కదులుతుంది లేదా కనిపిస్తుంది", "हंसते या रोते समय चेहरे का एक तरफ़ अलग हिलता या दिखता है"],
    ["Drooping on one side", "ఒక వైపు వాలినట్లు", "एक तरफ़ झुकाव"], ["Opening or difference in the lip or mouth", "పెదవి లేదా నోటిలో చీలిక లేదా తేడా", "होंठ या मुंह में खुलापन या अंतर"],
    ["Balamitra never infers a syndrome or genetic condition from a face. If anything worries you, ask the ANM.", "ముఖం చూసి బాలమిత్ర ఎప్పుడూ సిండ్రోమ్ లేదా జన్యు పరిస్థితిని ఊహించదు. ఏదైనా ఆందోళన ఉంటే ANMని అడగండి.", "बालमित्र चेहरे से कभी सिंड्रोम या आनुवंशिक स्थिति का अनुमान नहीं लगाता। कोई चिंता हो तो ANM से पूछें।"],
    ["Look at the fingernails and toenails and the skin around them.", "చేతి, కాలి గోళ్లను, వాటి చుట్టూ చర్మాన్ని చూడండి.", "हाथ-पैर के नाखून और उनके आसपास की त्वचा देखें।"],
    ["Place the hand flat on a plain background. Photograph all fingers together, then the thumb, in daylight.", "చేతిని సాదా నేపథ్యంపై చదునుగా పెట్టండి. పగటి వెలుగులో అన్ని వేళ్లూ కలిపి, తర్వాత బొటనవేలును ఫోటో తీయండి.", "हाथ को सादे पृष्ठभूमि पर सीधा रखें। दिन की रोशनी में सभी उंगलियों की एक साथ, फिर अंगूठे की फ़ोटो लें।"],
    ["Nails look very pale", "గోళ్లు మరీ పాలిపోయి ఉన్నాయి", "नाखून बहुत पीले/फीके दिखते हैं"], ["Nails curve upwards like a spoon", "గోళ్లు చెంచాలా పైకి వంగి ఉన్నాయి", "नाखून चम्मच की तरह ऊपर मुड़े हैं"],
    ["Pits, ridges or lines", "గుంటలు, గీతలు లేదా గట్లు", "गड्ढे, उभार या रेखाएं"], ["Thick or discoloured nails", "మందమైన లేదా రంగు మారిన గోళ్లు", "मोटे या रंग बदले नाखून"], ["Swelling or pus around the nail", "గోరు చుట్టూ వాపు లేదా చీము", "नाखून के आसपास सूजन या मवाद"],
    ["Nail biting and small injuries are common. Note only marks that look new or are spreading.", "గోళ్లు కొరకడం, చిన్న గాయాలు సాధారణం. కొత్తగా లేదా వ్యాపిస్తున్న గుర్తులనే నమోదు చేయండి.", "नाखून चबाना और छोटी चोटें आम हैं। केवल नए या फैलते निशान दर्ज करें।"],
    ["Look at the legs while the child stands, with feet together and the child relaxed.", "బిడ్డ పాదాలు కలిపి, విశ్రాంతిగా నిలబడినప్పుడు కాళ్లను చూడండి.", "बच्चा पैर मिलाकर आराम से खड़ा हो, तब पैर देखें।"],
    ["Photograph the child standing, from the front and the side, in light clothing, full body in frame.", "తేలికపాటి దుస్తుల్లో నిలబడిన బిడ్డను ముందు నుంచి, పక్క నుంచి పూర్తి శరీరం కనిపించేలా ఫోటో తీయండి.", "हल्के कपड़ों में खड़े बच्चे की सामने और बगल से पूरे शरीर की फ़ोटो लें।"],
    ["Legs curve outwards at the knees", "మోకాళ్ల వద్ద కాళ్లు బయటికి వంగి ఉన్నాయి", "घुटनों पर पैर बाहर की ओर मुड़े हैं"], ["Knees touch but ankles stay apart", "మోకాళ్లు తగులుతాయి కానీ చీలమండలు దూరంగా ఉంటాయి", "घुटने मिलते हैं पर टखने अलग रहते हैं"],
    ["Feet turn clearly inwards or outwards", "పాదాలు స్పష్టంగా లోపలికి లేదా బయటికి తిరిగి ఉన్నాయి", "पैर साफ़ तौर पर अंदर या बाहर मुड़े हैं"], ["One leg looks different from the other", "ఒక కాలు మరో కాలు కంటే వేరుగా ఉంది", "एक पैर दूसरे से अलग दिखता है"],
    ["Swelling at wrists, knees or ankles", "మణికట్టు, మోకాళ్లు లేదా చీలమండల వద్ద వాపు", "कलाई, घुटनों या टखनों पर सूजन"],
    ["Mild leg bowing is common in toddlers. Note it if it is marked, one-sided or getting worse.", "చిన్నపిల్లల్లో కాళ్లు కొద్దిగా వంగడం సాధారణం. ఎక్కువగా, ఒకవైపే, లేదా పెరుగుతుంటే నమోదు చేయండి.", "छोटे बच्चों में पैरों का थोड़ा मुड़ना आम है। ज़्यादा, एक तरफ़ या बढ़ता दिखे तो दर्ज करें।"],
    ["Look at the child's back while standing and while bending forward.", "బిడ్డ నిలబడినప్పుడు, ముందుకు వంగినప్పుడు వీపును చూడండి.", "बच्चे की पीठ खड़े होने पर और आगे झुकने पर देखें।"],
    ["Photograph the bare back from behind, standing straight, then bending forward. Keep the child's privacy and a guardian present.", "నిటారుగా నిలబడినప్పుడు, తర్వాత ముందుకు వంగినప్పుడు వెనుక నుంచి వీపును ఫోటో తీయండి. బిడ్డ గోప్యత కాపాడండి, సంరక్షకులు దగ్గర ఉండాలి.", "सीधे खड़े होने पर, फिर आगे झुकने पर पीछे से पीठ की फ़ोटो लें। बच्चे की निजता रखें और अभिभावक साथ रहें।"],
    ["A curve of the back is visible", "వీపులో వంపు కనిపిస్తోంది", "पीठ में मोड़ दिखता है"], ["One shoulder or hip looks higher", "ఒక భుజం లేదా తుంటి ఎత్తుగా ఉంది", "एक कंधा या कूल्हा ऊंचा दिखता है"],
    ["A hump or lump on the back", "వీపుపై మూపు లేదా గడ్డ", "पीठ पर कूबड़ या गांठ"], ["Patch of hair, dimple or swelling at the base of the spine", "వెన్నెముక కింది భాగంలో వెంట్రుకల మచ్చ, గుంట లేదా వాపు", "रीढ़ के निचले सिरे पर बालों का गुच्छा, गड्ढा या सूजन"],
    ["Ask a guardian to be present and keep the child covered except for the back.", "సంరక్షకులు దగ్గర ఉండేలా చూడండి, వీపు తప్ప మిగతా శరీరం కప్పి ఉంచండి.", "अभिभावक को साथ रखें और पीठ के अलावा बच्चे को ढका रखें।"],
    ["Look at any rash, patch, sore or mark on the skin.", "చర్మంపై ఏదైనా దద్దుర్లు, మచ్చ, పుండు లేదా గుర్తును చూడండి.", "त्वचा पर कोई चकत्ता, धब्बा, घाव या निशान देखें।"],
    ["Photograph the area from about 20 cm in daylight, with a coin or pen next to it for size. Take one wider photo too.", "పగటి వెలుగులో సుమారు 20 సెం.మీ. దూరం నుంచి, సైజు తెలియడానికి పక్కన నాణెం లేదా పెన్ పెట్టి ఫోటో తీయండి. ఒక దూరపు ఫోటో కూడా తీయండి.", "दिन की रोशनी में करीब 20 से.मी. से, आकार के लिए पास में सिक्का या पेन रखकर फ़ोटो लें। एक दूर से भी लें।"],
    ["Rash or red patches", "దద్దుర్లు లేదా ఎర్రటి మచ్చలు", "चकत्ते या लाल धब्बे"], ["Open sore or pus", "తెరిచిన పుండు లేదా చీము", "खुला घाव या मवाद"], ["Pale or white patches", "పాలిపోయిన లేదా తెల్లని మచ్చలు", "फीके या सफ़ेद धब्बे"],
    ["Scaly or itchy patches", "పొలుసులు లేదా దురద మచ్చలు", "पपड़ीदार या खुजली वाले धब्बे"], ["Bruises or marks the worker cannot explain", "కారణం తెలియని గాయాలు లేదా గుర్తులు", "ऐसे नील या निशान जिनका कारण पता नहीं"],
    ["If you worry that a child may have been hurt, follow the child protection process and call Childline 1098.", "బిడ్డకు ఎవరైనా హాని చేసి ఉండవచ్చని అనుమానం ఉంటే బాలల రక్షణ విధానం పాటించి చైల్డ్‌లైన్ 1098కి ఫోన్ చేయండి.", "अगर लगे कि बच्चे को किसी ने चोट पहुंचाई है, तो बाल संरक्षण प्रक्रिया अपनाएं और चाइल्डलाइन 1098 पर फ़ोन करें।"]
  ];

  // Sentences with names, numbers or dates. $n keeps the captured text; @n translates it; %n translates a comma list.
  const P = [
    [/^(\d+) yr (\d+) mo$/, "$1 సం. $2 నె.", "$1 वर्ष $2 माह"],
    [/^(\d+) years$/, "$1 సంవత్సరాలు", "$1 वर्ष"],
    [/^(\d+) months?$/, "$1 నెలలు", "$1 माह"],
    [/^(\d+) mo$/, "$1 నె.", "$1 माह"],
    [/^(\d+) to do$/, "$1 పనులు", "$1 काम"],
    [/^(\d+) to do \(saved copy\)$/, "$1 పనులు (సేవ్ అయిన కాపీ)", "$1 काम (सहेजी कॉपी)"],
    [/^Show all (\d+)$/, "మొత్తం $1 చూపించు", "सभी $1 दिखाएं"],
    [/^Offline, (\d+) saved on device$/, "ఆఫ్‌లైన్, ఫోన్‌లో $1 సేవ్", "ऑफ़लाइन, फ़ोन पर $1 सहेजे"],
    [/^(\d+) needs? attention$/, "$1 పరిశీలించాలి", "$1 पर ध्यान दें"],
    [/^(\d+) waiting to sync$/, "$1 సింక్ కోసం వేచి ఉన్నాయి", "$1 सिंक होने बाकी"],
    [/^(Anganwadi Worker|Pre-Primary Teacher): (.+)$/, "@1: $2", "@1: $2"],
    [/^(.+) · user ID (.+) · AWC (.+)$/, "@1 · యూజర్ ID $2 · AWC $3", "@1 · यूज़र ID $2 · AWC $3"],
    [/^On confirm this updates: (.+)\.$/, "నిర్ధారించగానే ఇవి అప్‌డేట్ అవుతాయి: %1.", "पुष्टि करते ही ये अपडेट होंगे: %1।"],
    [/^Updated: (.+)\.$/, "అప్‌డేట్ అయినవి: %1.", "अपडेट हुए: %1।"],
    [/^(.+) \((\d+) of (\d+) ticked\)$/, "@1 ($3లో $2 టిక్)", "@1 ($3 में से $2 टिक)"],
    // tasks
    [/^Record today's nutrition: (.+)$/, "నేటి పోషకాహారం నమోదు చేయండి: @1", "आज का पोषण दर्ज करें: @1"],
    [/^(\d+) registered$/, "$1 మంది నమోదయ్యారు", "$1 पंजीकृत"],
    [/^(\d+) children in your class$/, "మీ తరగతిలో $1 మంది పిల్లలు", "आपकी कक्षा में $1 बच्चे"],
    [/^(\d+) children have no learning note this month$/, "$1 మంది పిల్లలకు ఈ నెల అభ్యాస గమనిక లేదు", "$1 बच्चों का इस माह सीखने का नोट नहीं है"],
    [/^(\d+) children$/, "$1 మంది పిల్లలు", "$1 बच्चे"],
    [/^(\d+) children need a growth measurement$/, "$1 మంది పిల్లలకు ఎదుగుదల కొలత కావాలి", "$1 बच्चों का वृद्धि माप बाकी है"],
    [/^(.+): delivery expected in (\d+) days$/, "$1: $2 రోజుల్లో ప్రసవం అంచనా", "$1: $2 दिन में प्रसव अनुमानित"],
    [/^(.+): delivery expected now$/, "$1: ప్రసవ సమయం వచ్చింది", "$1: प्रसव का समय आ गया"],
    [/^(\d+) mothers are due a home visit$/, "$1 మంది తల్లులకు గృహ సందర్శన బాకీ", "$1 माताओं की गृह भेंट बाकी"],
    [/^Follow-up due: (.+)$/, "తదుపరి సందర్శన బాకీ: $1", "फ़ॉलो-अप बाकी: $1"],
    [/^From the visit on (.+)$/, "$1 నాటి సందర్శన నుంచి", "$1 की भेंट से"],
    [/^(Antenatal visit|ANM visit|Health check-up|Immunisation|Referral) (missed|overdue): (.+)$/, "$3: @1 @2", "$3: @1 @2"],
    [/^Urgent referral still open: (.+)$/, "అత్యవసర రిఫరల్ ఇంకా తెరిచి ఉంది: $1", "तत्काल रेफरल अभी खुला: $1"],
    [/^Referral still open: (.+)$/, "రిఫరల్ ఇంకా తెరిచి ఉంది: $1", "रेफरल अभी खुला: $1"],
    [/^(.+): registration incomplete$/, "$1: నమోదు అసంపూర్ణం", "$1: पंजीकरण अधूरा"],
    [/^Missing: (.+)$/, "లేనివి: %1", "छूटा: %1"],
    [/^(\d+) children have an estimated date of birth$/, "$1 మంది పిల్లల పుట్టిన తేదీ అంచనా మాత్రమే", "$1 बच्चों की जन्मतिथि अनुमानित है"],
    [/^(.+) moves to a new age group on (.+)$/, "$1 $2న కొత్త వయస్సు వర్గంలోకి మారుతుంది", "$1 $2 को नए आयु समूह में जाएगा"],
    [/^(.+) stock is low$/, "@1 నిల్వ తక్కువగా ఉంది", "@1 का स्टॉक कम है"],
    [/^([\d.]+) (\S+) left$/, "$1 $2 మిగిలాయి", "$1 $2 बाकी"],
    // mothers
    [/^(.+)\. Pregnancy and lactating support\. Medical advice comes from the ANM or doctor\.$/, "@1. గర్భిణులు, బాలింతలకు సహాయం. వైద్య సలహా ANM లేదా డాక్టర్ నుంచే రావాలి.", "@1. गर्भवती और धात्री माताओं की सहायता। चिकित्सा सलाह ANM या डॉक्टर से ही मिलती है।"],
    [/^Expected delivery (\S+) \(in (\d+) days\) · last visit (.+)$/, "ప్రసవ అంచనా $1 ($2 రోజుల్లో) · చివరి సందర్శన @3", "प्रसव अनुमानित $1 ($2 दिन में) · पिछली भेंट @3"],
    [/^Expected delivery (\S+) \((\d+) days ago\) · last visit (.+)$/, "ప్రసవ అంచనా $1 ($2 రోజుల క్రితం) · చివరి సందర్శన @3", "प्रसव अनुमानित $1 ($2 दिन पहले) · पिछली भेंट @3"],
    [/^Expected delivery (.+) · last visit (.+)$/, "ప్రసవ అంచనా @1 · చివరి సందర్శన @2", "प्रसव अनुमानित @1 · पिछली भेंट @2"],
    [/^Baby: (.+) · last visit (.+)$/, "బిడ్డ: @1 · చివరి సందర్శన @2", "शिशु: @1 · पिछली भेंट @2"],
    [/^Support period over\. History kept\. · last visit (.+)$/, "సహాయ కాలం ముగిసింది. చరిత్ర ఉంది. · చివరి సందర్శన @1", "सहायता अवधि खत्म। इतिहास रखा गया। · पिछली भेंट @1"],
    [/^Age: (.+) · Village: (.+)$/, "వయస్సు: @1 · గ్రామం: @2", "उम्र: @1 · गांव: @2"],
    [/^Registered: (.+)$/, "నమోదు: $1", "पंजीकरण: $1"],
    [/^Expected delivery: (.+)$/, "ప్రసవ అంచనా: @1", "प्रसव अनुमानित: @1"],
    [/^Last home visit: (.+)$/, "చివరి గృహ సందర్శన: @1", "पिछली गृह भेंट: @1"],
    [/^(\d{4}-\d\d-\d\d): (received|absent)$/, "$1: @2", "$1: @2"],
    [/^Home visit: (.+), counselling given$/, "గృహ సందర్శన: $1, కౌన్సెలింగ్ ఇచ్చారు", "गृह भेंट: $1, परामर्श दिया"],
    [/^Home visit: (.+)$/, "గృహ సందర్శన: $1", "गृह भेंट: $1"],
    [/^Record birth: (.+)$/, "జననం నమోదు: $1", "जन्म दर्ज करें: $1"],
    [/^Refer: (.+)$/, "రిఫర్: $1", "रेफ़र: $1"],
    [/^Concern about (.+)$/, "$1 గురించి ఆందోళన", "$1 के बारे में चिंता"],
    [/^Nutrition distribution, (.+)$/, "పోషకాహార పంపిణీ, $1", "पोषण वितरण, $1"],
    [/^Baby of (.+)$/, "$1 బిడ్డ", "$1 का शिशु"],
    [/^(\d+) are registered\. A headcount does not update individual histories\.$/, "$1 మంది నమోదయ్యారు. లెక్క మాత్రమే ఇస్తే ఒక్కొక్కరి చరిత్ర అప్‌డేట్ కాదు.", "$1 पंजीकृत हैं। सिर्फ़ गिनती से हर व्यक्ति का इतिहास अपडेट नहीं होता।"],
    [/^Stock: (.+)$/, (l, m) => (l === "te" ? "నిల్వ: " : "स्टॉक: ") + m[1].split(" · ").map((s) => s.replace(/^(Hot cooked meal|Egg|Milk|Take-home ration)/, (x) => tr(x, l)).replace(/\(low\)/, l === "te" ? "(తక్కువ)" : "(कम)")).join(" · ")],
    [/^(.+) already has an open pregnancy registration\.$/, "$1కి ఇప్పటికే గర్భిణి నమోదు ఉంది.", "$1 का गर्भावस्था पंजीकरण पहले से खुला है।"],
    [/^A (.+) distribution is already recorded for (.+)\.$/, "@1 పంపిణీ $2కి ఇప్పటికే నమోదైంది.", "@1 का वितरण $2 के लिए पहले से दर्ज है।"],
    [/^A (.+) distribution is already recorded for today \((\d+) served\)\. Replace it\?$/, "@1 పంపిణీ ఈరోజు ఇప్పటికే నమోదైంది ($2 మందికి). మార్చాలా?", "@1 का वितरण आज पहले से दर्ज है ($2 को दिया)। बदलें?"],
    // registers and report
    [/^Monthly report, (.+)$/, "నెలవారీ నివేదిక, $1", "मासिक रिपोर्ट, $1"],
    [/^Report for (.+)\.$/, null, null],
    // pre-school
    [/^(\S+) · (\d+) children registered$/, "$1 · $2 మంది పిల్లలు నమోదయ్యారు", "$1 · $2 बच्चे पंजीकृत"],
    [/^completed: (\d+) present$/, "పూర్తయింది: $1 హాజరు", "पूरा: $1 उपस्थित"],
    [/^Absent: (.+)$/, "గైర్హాజరు: @1", "अनुपस्थित: @1"],
    [/^(\d+) of (\d+) present$/, "$2లో $1 హాజరు", "$2 में से $1 उपस्थित"],
    [/^Attendance saved: (\d+) present$/, "హాజరు సేవ్ అయింది: $1 హాజరు", "उपस्थिति सहेजी: $1 उपस्थित"],
    [/^Today: (.+)$/, "నేడు: $1", "आज: $1"],
    [/^(.+) · pre-school \(3 to 6 years\) · (.+)$/, "$1 · ప్రీస్కూల్ (3 నుంచి 6 ఏళ్లు) · $2", "$1 · प्री-स्कूल (3 से 6 वर्ष) · $2"],
    [/^(\d+) children aged 3 to 6 years\. Health, growth and family details are not shown to your role\.$/, "3 నుంచి 6 ఏళ్ల $1 మంది పిల్లలు. ఆరోగ్య, ఎదుగుదల, కుటుంబ వివరాలు మీ పాత్రకు చూపించం.", "3 से 6 वर्ष के $1 बच्चे। स्वास्थ्य, वृद्धि और परिवार की जानकारी आपकी भूमिका को नहीं दिखाई जाती।"],
    [/^(.+) · (Boy|Girl)(.*)$/, "@1 · @2$3", "@1 · @2$3"],
    [/^Suggested activity: (.+)$/, "సూచించిన కార్యకలాపం: $1", "सुझाई गई गतिविधि: $1"],
    // command previews and checks
    [/^Pre-school attendance: (\d+) of (\d+) present$/, "ప్రీస్కూల్ హాజరు: $2లో $1 హాజరు", "प्री-स्कूल उपस्थिति: $2 में से $1 उपस्थित"],
    [/^Register (.+) as a pregnant beneficiary$/, "$1ని గర్భిణి లబ్ధిదారుగా నమోదు చేయండి", "$1 को गर्भवती लाभार्थी के रूप में दर्ज करें"],
    [/^Classroom activity: (.+)$/, "తరగతి కార్యకలాపం: $1", "कक्षा गतिविधि: $1"],
    [/^(.+): (\S+) served, (\d+) absent$/, "@1: $2 మందికి ఇచ్చారు, $3 గైర్హాజరు", "@1: $2 को दिया, $3 अनुपस्थित"],
    [/^(\d+) found$/, "$1 దొరికాయి", "$1 मिले"],
    [/^(\d+) match(?:es)?$/, "$1 సరిపోలాయి", "$1 मिले"],
    [/^Your role \((.+)\) cannot do this: "(.+)"\. Ask the Anganwadi Worker, or use the screens available to you\.$/, "మీ పాత్ర (@1) ఇది చేయలేదు: \"@2\". అంగన్‌వాడీ కార్యకర్తను అడగండి, లేదా మీకు అందుబాటులో ఉన్న స్క్రీన్లు వాడండి.", "आपकी भूमिका (@1) यह नहीं कर सकती: \"@2\"। आंगनवाड़ी कार्यकर्ता से कहें, या अपनी उपलब्ध स्क्रीन इस्तेमाल करें।"],
    [/^You said (\d+) present but only (\d+) children are registered in the pre-school group\.$/, "మీరు $1 మంది హాజరు అన్నారు కానీ ప్రీస్కూల్ వర్గంలో $2 మంది పిల్లలే నమోదయ్యారు.", "आपने $1 उपस्थित कहा, पर प्री-स्कूल समूह में केवल $2 बच्चे पंजीकृत हैं।"],
    [/^You said (\d+) but (\d+) are registered in this group\. It will be saved as a headcount only\. Tick names below to keep each person's history\.$/, "మీరు $1 అన్నారు కానీ ఈ వర్గంలో $2 మంది నమోదయ్యారు. ఇది లెక్కగా మాత్రమే సేవ్ అవుతుంది. ఒక్కొక్కరి చరిత్ర కోసం కింద పేర్లు టిక్ చేయండి.", "आपने $1 कहा, पर इस समूह में $2 पंजीकृत हैं। यह सिर्फ़ गिनती के रूप में सहेजा जाएगा। हर व्यक्ति का इतिहास रखने के लिए नीचे नामों पर टिक करें।"],
    [/^Tick exactly (\d+) absent child(?:ren)? to complete attendance\.$/, "హాజరు పూర్తి చేయడానికి సరిగ్గా $1 మంది గైర్హాజరు పిల్లలను టిక్ చేయండి.", "उपस्थिति पूरी करने के लिए ठीक $1 अनुपस्थित बच्चों पर टिक करें।"],
    [/^Tick the (\d+) absent child(?:ren)? \(attendance is stored per child\)$/, "గైర్హాజరైన $1 మంది పిల్లలను టిక్ చేయండి (హాజరు ఒక్కొక్కరికీ నమోదవుతుంది)", "$1 अनुपस्थित बच्चों पर टिक करें (उपस्थिति हर बच्चे की दर्ज होती है)"],
    [/^Children aged (\d+) to (\d+) months with no growth measurement in (\d+) days$/, "$3 రోజుల్లో కొలత లేని $1 నుంచి $2 నెలల పిల్లలు", "$1 से $2 माह के बच्चे जिनका $3 दिन में माप नहीं हुआ"],
    [/^Pre-school attendance for (.+) is already completed\.$/, "$1 ప్రీస్కూల్ హాజరు ఇప్పటికే పూర్తయింది.", "$1 की प्री-स्कूल उपस्थिति पहले ही पूरी है।"],
    [/^More children present than are registered \((\d+)\)\.$/, "నమోదైనవారి ($1) కంటే ఎక్కువ మంది హాజరు అన్నారు.", "पंजीकृत ($1) से ज़्यादा बच्चे उपस्थित बताए गए।"],
    [/^Participants must be between 0 and (\d+)\.$/, "పాల్గొన్నవారు 0 నుంచి $1 మధ్య ఉండాలి.", "भाग लेने वाले 0 से $1 के बीच होने चाहिए।"],
    // photo observation
    [/^For (.+?): (.+)$/, "@1 వయస్సుకు: @2", "@1 के लिए: @2"],
    [/^(\d+) feature\(s\) noted$/, "$1 లక్షణాలు గమనించారు", "$1 लक्षण देखे"],
    [/^Open referral to (\S+)( \(urgent\))?$/, (l, m) => (l === "te" ? `${m[1]}కి రిఫరల్ తెరిచారు${m[2] ? " (అత్యవసరం)" : ""}` : `${m[1]} को रेफरल खोला${m[2] ? " (तत्काल)" : ""}`)],
    [/^A referral to (\S+) was created( \(urgent\))?\. Find it in Registers, Referrals\.$/, (l, m) => (l === "te" ? `${m[1]}కి రిఫరల్ సృష్టించాం${m[2] ? " (అత్యవసరం)" : ""}. రిజిస్టర్లు, రిఫరల్స్‌లో చూడండి.` : `${m[1]} को रेफरल बनाया${m[2] ? " (तत्काल)" : ""}। रजिस्टर, रेफरल में देखें।`)],
    [/^Photo is too small \((\d+)px\)\. Move closer or use the camera\.$/, "ఫోటో చిన్నగా ఉంది ($1px). దగ్గరగా వెళ్లండి లేదా కెమెరా వాడండి.", "फ़ोटो छोटी है ($1px)। पास जाएं या कैमरा इस्तेमाल करें।"],
    [/^(.+) registered$/, "$1 నమోదయ్యారు", "$1 पंजीकृत हुईं"],
    [/^Open (.+)$/, "@1 తెరవండి", "@1 खोलें"],
    // generic: "label (count)" and "label (detail)"
    [/^(.+) \((\d+)\)$/, "@1 ($2)", "@1 ($2)"],
    [/^([^()]+) \(([^()]+)\)$/, "@1 (@2)", "@1 (@2)"]
  ];

  const D = new Map();
  E.forEach(([en, te, hi]) => D.set(en, { te, hi }));
  const cur = () => { const l = typeof appState !== "undefined" && appState ? appState.lang : "en"; return l === "te" || l === "hi" ? l : "en"; };

  function exact(s, l) {
    const v = D.get(s); if (v && v[l]) return v[l];
    if (s.endsWith(":")) { const w = D.get(s.slice(0, -1)); if (w && w[l]) return w[l] + ":"; }
    const cap = s.charAt(0).toUpperCase() + s.slice(1); if (cap !== s) { const c = D.get(cap); if (c && c[l]) return c[l]; }
    return null;
  }
  function tr(s, l) {
    if (s == null) return s;
    const str = String(s); if (!str.trim() || l === "en") return str;
    const hit = exact(str, l); if (hit) return hit;
    for (const [re, te, hi] of P) {
      const m = str.match(re); if (!m) continue;
      const t = typeof te === "function" ? te(l, m) : l === "te" ? te : hi;
      if (!t) return str;
      return t.replace(/([$@%])(\d)/g, (x, k, i) => { const v = m[i] || ""; return k === "$" ? v : k === "@" ? tr(v, l) : v.split(", ").map((p) => tr(p, l)).join(", "); });
    }
    // a plain list such as "Hot cooked meal, Egg, Milk": translated only when every part is a known phrase
    if (str.includes(", ")) { const parts = str.split(", ").map((p) => exact(p, l)); if (parts.every(Boolean)) return parts.join(", "); }
    return str;
  }
  /** Translate a fixed English string for code that cannot be reached by the page watcher (confirm dialogs). */
  window.L = (s) => tr(s, cur());

  // ---------- page watcher ----------
  const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "CODE", "PRE"]);
  const ATTRS = ["placeholder", "aria-label", "title"];
  function textNode(n, l) {
    const raw = n.nodeValue; if (!raw || !/[A-Za-z]/.test(raw)) return;
    const lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0], core = raw.trim();
    const out = tr(core, l); if (out !== core) n.nodeValue = lead + out + trail;
  }
  function el(e, l) {
    if (e.closest && e.closest("[data-noi18n]")) return;
    for (const a of ATTRS) { const v = e.getAttribute && e.getAttribute(a); if (v && /[A-Za-z]/.test(v)) { const o = tr(v, l); if (o !== v) e.setAttribute(a, o); } }
  }
  function walk(root, l) {
    if (!root) return;
    if (root.nodeType === 3) { const p = root.parentElement; if (p && !SKIP.has(p.tagName) && !p.closest("[data-noi18n]")) textNode(root, l); return; }
    if (root.nodeType !== 1 || SKIP.has(root.tagName)) { if (root.nodeType === 1 && root.tagName === "INPUT") el(root, l); if (root.nodeType === 1 && root.tagName === "TEXTAREA") el(root, l); return; }
    if (root.closest("[data-noi18n]")) return;
    el(root, l);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) {
      if (n.nodeType === 3) { const p = n.parentElement; if (p && !SKIP.has(p.tagName) && !p.closest("[data-noi18n]")) textNode(n, l); }
      else el(n, l);
    }
  }
  const obs = new MutationObserver((list) => {
    const l = cur(); if (l === "en") return;
    for (const m of list) {
      if (m.type === "characterData") walk(m.target, l);
      else if (m.type === "attributes") el(m.target, l);
      else m.addedNodes.forEach((n) => walk(n, l));
    }
    obs.takeRecords();
  });
  function start() {
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    BMI18N.refresh();
  }
  window.BMI18N = { tr, refresh: () => { const l = cur(); document.documentElement.lang = typeof appState !== "undefined" && appState ? appState.lang || "en" : "en"; if (l !== "en") walk(document.body, l); } };
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
