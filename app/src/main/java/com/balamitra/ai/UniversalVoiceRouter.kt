package com.balamitra.ai

import com.balamitra.core.model.AgeCategory
import com.balamitra.core.model.Language
import com.balamitra.data.local.ChildEntity
import com.balamitra.data.local.PostnatalWomanEntity
import com.balamitra.data.local.PregnantWomanEntity

sealed class VoiceCommandResult {
    data class OpenChild(val child: ChildEntity, val spokenReply: String) : VoiceCommandResult()
    data class OpenPregnant(val woman: PregnantWomanEntity, val spokenReply: String) : VoiceCommandResult()
    data class OpenPostnatal(val woman: PostnatalWomanEntity, val spokenReply: String) : VoiceCommandResult()
    data class Navigate(val destination: String, val spokenReply: String) : VoiceCommandResult()
    data class SearchQuery(val query: String, val spokenReply: String) : VoiceCommandResult()
    data class FilterAge(val category: AgeCategory, val spokenReply: String) : VoiceCommandResult()
    data class MarkAttendanceConfirm(val child: ChildEntity, val isPresent: Boolean, val spokenReply: String) : VoiceCommandResult()
    data class OpenHealthChecklist(val child: ChildEntity?, val spokenReply: String) : VoiceCommandResult()
    data class OpenHealthGallery(val child: ChildEntity?, val spokenReply: String) : VoiceCommandResult()
    data class DailySummary(val spokenReply: String) : VoiceCommandResult()
    data class ExportPoshanReport(val spokenReply: String) : VoiceCommandResult()
    data class VoiceDataEntryDraft(val utterance: String, val spokenReply: String) : VoiceCommandResult()
}

object UniversalVoiceRouter {

    private val multilingualAliases = mapOf(
        "raju" to listOf("raju", "రాజు", "राजू", "ರಾಜು"),
        "lakshmi" to listOf("lakshmi", "లక్ష్మి", "లక్ష్మీ", "लक्ष्मी", "ಲಕ್ಷ್ಮಿ"),
        "chitti" to listOf("chitti", "చిట్టి", "चिट्टी", "ಚಿಟ್ಟಿ"),
        "suresh" to listOf("suresh", "సురేష్", "सुरेश", "ಸುರೇಶ್"),
        "anita" to listOf("anita", "అనిత", "అనితా", "अनिता", "ಅನಿತಾ"),
        "ramesh" to listOf("ramesh", "రమేష్", "रमेश", "ರಮೇಶ್"),
        "bhavani" to listOf("bhavani", "భవాని", "भवानी", "ಭವಾನಿ"),
        "gopi" to listOf("gopi", "గోపి", "గోపీ", "गोपी", "ಗೋಪಿ"),
        "durga" to listOf("durga", "దుర్గ", "దుర్గా", "दुर्गा", "ದುರ್ಗಾ"),
        "shiva" to listOf("shiva", "శివ", "शिव", "शिवा", "ಶಿವ"),
        "radha" to listOf("radha", "రాధ", "రాధా", "राधा", "ರಾಧಾ"),
        "mahesh" to listOf("mahesh", "మహేష్", "महेश", "ಮಹೇಶ್"),
        "anji" to listOf("anji", "అంజి", "अंजी", "ಅಂಜಿ"),
        "venkatesh" to listOf("venkatesh", "వెంకటేష్", "वेंकटेश", "ವೆಂಕಟೇಶ್"),
        "swapna" to listOf("swapna", "స్వప్న", "स्वप्ना", "ಸ್ವಪ್ನ"),
        "aarav" to listOf("aarav", "ఆరవ్", "आरव", "ಆರವ್"),
        "diya" to listOf("diya", "దియా", "दिया", "ದಿಯಾ"),
        "karthik" to listOf("karthik", "కార్తీక్", "कार्तिक", "ಕಾರ್ತಿಕ್"),
        "sunitha" to listOf("sunitha", "sunita", "సునీత", "సునీతా", "सुनीता", "ಸುನೀತಾ"),
        "kavitha" to listOf("kavitha", "kavita", "కవిత", "कविता", "ಕವಿತಾ"),
        "priya" to listOf("priya", "ప్రియ", "ప్రియా", "प्रिया", "ಪ್ರಿಯಾ"),
        "anitha" to listOf("anitha", "అనిత", "अनिता", "ಅನಿತಾ"),
        "deepa" to listOf("deepa", "దీప", "దీపా", "दीपा", "ದೀಪಾ")
    )

    fun route(
        utterance: String,
        lang: Language,
        children: List<ChildEntity>,
        pregnantWomen: List<PregnantWomanEntity>,
        postnatalWomen: List<PostnatalWomanEntity>
    ): VoiceCommandResult {
        val clean = utterance.trim()
        val lower = clean.lowercase()

        // 1. Daily Summary Command
        if (containsAny(lower, "summary", "సారాంశం", "सारांश", "ಸಾರಾಂಶ", "daily work", "today report")) {
            return VoiceCommandResult.DailySummary(
                reply(lang, "Generating today's Anganwadi daily summary.", "నేటి అంగన్‌వాడీ సారాంశాన్ని చూపుతున్నాను.", "आज का आंगनवाड़ी सारांश दिखा रही हूँ।", "ಇಂದಿನ ಅಂಗನವಾಡಿ ಸಾರಾಂಶ ತೋರಿಸಲಾಗುತ್ತಿದೆ.", "आजचा अंगणवाडी सारांश दाखवत आहे.")
            )
        }

        // 2. Export / Report Command
        if (containsAny(lower, "export", "csv", "poshan", "report", "నివేదిక", "रिपोर्ट", "ವರದಿ", "अहवाल")) {
            return VoiceCommandResult.ExportPoshanReport(
                reply(lang, "Opening Poshan Tracker & Monthly Reports.", "పోషణ్ ట్రాకర్ మరియు నెలవారీ నివేదికను తెరుస్తున్నాను.", "पोषण ट्रैकर और मासिक रिपोर्ट खोल रही हूँ।", "ಪೋಷಣ್ ಟ್ರ್ಯಾಕರ್ ವರದಿ ತೆರೆಯಲಾಗುತ್ತಿದೆ.", "पोषण ट्रॅकर अहवाल उघडत आहे.")
            )
        }

        // 3. Disease & Health Picture Gallery Command
        if (containsAny(lower, "gallery", "picture", "disease", "cataract", "bow leg", "knock knee", "గ్యాలరీ", "చిత్ర", "వ్యాధి", "गैलरी", "चित्र", "रोग", "ಗ್ಯಾಲರಿ", "ಚಿತ್ರ", "गॅलरी", "आजार")) {
            val matchedChild = matchChild(lower, children)
            return VoiceCommandResult.OpenHealthGallery(
                matchedChild,
                reply(lang, "Opening Disease & Health Picture Gallery.", "వ్యాధులు & ఆరోగ్య చిత్ర గ్యాలరీని తెరుస్తున్నాను.", "रोग एवं स्वास्थ्य चित्र गैलरी खोल रही हूँ।", "ರೋಗ ಮತ್ತು ಆರೋಗ್ಯ ಚಿತ್ರ ಗ್ಯಾಲರಿ ತೆರೆಯಲಾಗುತ್ತಿದೆ.", "आजार व आरोग्य चित्र गॅलरी उघडत आहे.")
            )
        }

        // 4. Health Checklist Command
        if (containsAny(lower, "health check", "checklist", "ఆరోగ్య", "स्वास्थ्य जांच", "ಆರೋಗ್ಯ", "आरोग्य तपासणी", "referral", "రిఫరల్")) {
            val matchedChild = matchChild(lower, children)
            return VoiceCommandResult.OpenHealthChecklist(
                matchedChild,
                reply(lang, "Opening Child Health Observation Checklist.", "ఆరోగ్య పరిశీలన పట్టికను తెరుస్తున్నాను.", "बाल स्वास्थ्य जांच सूची खोल रही हूँ।", "ಮಕ್ಕಳ ಆರೋಗ್ಯ ತಪಾಸಣೆ ತೆರೆಯಲಾಗುತ್ತಿದೆ.", "बाल आरोग्य तपासणी यादी उघडत आहे.")
            )
        }

        // 4. Mark Attendance Command
        if (containsAny(lower, "attendance", "present", "absent", "హాజరు", "ఉపస్థితి", "उपस्थिति", "ಹಾಜರಾತಿ", "हजेरी")) {
            val matchedChild = matchChild(lower, children)
            if (matchedChild != null) {
                val isAbsent = containsAny(lower, "absent", "గైరు", "अनुपस्थित", "ಗೈರು", "गैरहजर")
                return VoiceCommandResult.MarkAttendanceConfirm(
                    matchedChild,
                    !isAbsent,
                    reply(lang, "Confirm marking ${matchedChild.name} as ${if (!isAbsent) "Present" else "Absent"}?", "${matchedChild.name} ను ${if (!isAbsent) "హాజరు" else "గైరు"} గా నమోదు చేయాలా?", "क्या ${matchedChild.name} को ${if (!isAbsent) "उपस्थित" else "अनुपस्थित"} दर्ज करें?", "${matchedChild.name} ಅವರನ್ನು ದಾಖಲಿಸಬೇಕೆ?", "${matchedChild.name} यांची हजेरी नोंदवायची का?")
                )
            }
            return VoiceCommandResult.Navigate(
                "ATTENDANCE",
                reply(lang, "Opening Attendance Register.", "హాజరు పట్టికను తెరుస్తున్నాను.", "उपस्थिति रजिस्टर खोल रही हूँ।", "ಹಾಜರಾತಿ ಪುಸ್ತಕ ತೆರೆಯಲಾಗುತ್ತಿದೆ.", "हजेरी नोंदवही उघडत आहे.")
            )
        }

        // 5. Data Entry Check (weight, height, meals, or developmental milestones -> route to structured extraction + confirmation)
        if (Regex("(?<![a-z])ate(?![a-z])").containsMatchIn(lower) || containsAny(
                lower,
                "kg", "kilo", "weight", "cm", "height", "rice", "dal", "egg", "milk", "banana", "khichdi", "meal", "food",
                "colour", "color", "instruction", "spoke", "walked", "milestone", "observation",
                "బరువు", "కిలో", "కేజీ", "ఎత్తు", "అన్నం", "పప్పు", "గుడ్డు", "గుట్టు", "పాలు", "తిన్నాడు", "తిన్నది", "మాటలు", "రంగులు",
                "वजन", "किलो", "चावल", "दाल", "अंडा", "दूध", "खाया", "खाई", "तिला",
                "ತೂಕ", "ಕೆಜಿ", "ಅನ್ನ", "ಬೇಳೆ", "ಮೊಟ್ಟೆ", "ಹಾಲು", "ತಿಂದ",
                "वजन", "किलो", "भात", "डाळ", "अंडे", "दूध", "खाल्ले"
            )
        ) {
            return VoiceCommandResult.VoiceDataEntryDraft(
                clean,
                reply(lang, "Extracted data from your voice. Please confirm before saving.", "మీ మాటల నుండి వివరాలు సేకరించాము. దయచేసి నిర్ధారించండి.", "आपकी आवाज़ से विवरण निकाल लिया गया है। कृपया पुष्टि करें।", "ನಿಮ್ಮ ಧ್ವನಿಯಿಂದ ವಿವರಗಳನ್ನು ಪಡೆಯಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಖಚಿತಪಡಿಸಿ.", "तुमच्या आवाजातून तपशील काढला आहे. कृपया खात्री करा.")
            )
        }

        // 6. Match Beneficiary by Name & Open Record (e.g., "Sunitha record open cheyyandi")
        val pregMatch = matchPregnant(lower, pregnantWomen)
        if (pregMatch != null) {
            return VoiceCommandResult.OpenPregnant(
                pregMatch,
                reply(lang, "Opening maternal record for ${pregMatch.name}.", "${pregMatch.name} గారి గర్భిణి రికార్డు తెరుస్తున్నాను.", "${pregMatch.name} का मातृत्व रिकॉर्ड खोल रही हूँ।", "${pregMatch.name} ಅವರ ದಾಖಲೆ ತೆರೆಯಲಾಗುತ್ತಿದೆ.", "${pregMatch.name} यांचे रेकॉर्ड उघडत आहे.")
            )
        }
        val pncMatch = matchPostnatal(lower, postnatalWomen)
        if (pncMatch != null) {
            return VoiceCommandResult.OpenPostnatal(
                pncMatch,
                reply(lang, "Opening postnatal record for ${pncMatch.name}.", "${pncMatch.name} గారి ప్రసవానంతర రికార్డు తెరుస్తున్నాను.", "${pncMatch.name} का प्रसवोत्तर रिकॉर्ड खोल रही हूँ।", "${pncMatch.name} ಅವರ ದಾಖಲೆ ತೆರೆಯಲಾಗುತ್ತಿದೆ.", "${pncMatch.name} यांचे रेकॉर्ड उघडत आहे.")
            )
        }
        val childMatch = matchChild(lower, children)
        if (childMatch != null) {
            return VoiceCommandResult.OpenChild(
                childMatch,
                reply(lang, "Opening profile for ${childMatch.name}.", "${childMatch.name} ప్రొఫైల్ తెరుస్తున్నాను.", "${childMatch.name} की प्रोफ़ाइल खोल रही हूँ।", "${childMatch.name} ಪ್ರೊಫೈಲ್ ತೆರೆಯಲಾಗುತ್ತಿದೆ.", "${childMatch.name} ची प्रोफाइल उघडत आहे.")
            )
        }

        // 7. Navigation Commands
        if (containsAny(lower, "pregnant", "postnatal", "maternal", "గర్భిణి", "గర్భవతి", "मातृ", "ಗರ್ಭಿಣಿ", "गरोदर")) {
            return VoiceCommandResult.Navigate(
                "MATERNAL",
                reply(lang, "Opening Maternal & Postnatal Care.", "మాతృ సంరక్షణ విభాగాన్ని తెరుస్తున్నాను.", "मातृ एवं शिशु देखभाल खोल रही हूँ।", "ತಾಯಿ ಆರೈಕೆ ವಿಭಾಗ ತೆರೆಯಲಾಗುತ್ತಿದೆ.", "मातृ सेवा विभाग उघडत आहे.")
            )
        }
        if (containsAny(lower, "classroom", "teacher", "face", "ముఖ", "फेस", "ಮುಖ", "चेहरा")) {
            return VoiceCommandResult.Navigate(
                "CLASSROOM",
                reply(lang, "Opening Pre-Primary Classroom & Face Attendance.", "ప్రీ-ప్రైమరీ తరగతి విభాగాన్ని తెరుస్తున్నాను.", "प्री-प्राइमरी कक्षा खोल रही हूँ।", "ತರಗತಿ ವಿಭಾಗ ತೆರೆಯಲಾಗುತ್ತಿದೆ.", "पूर्व-प्राथमिक वर्ग उघडत आहे.")
            )
        }
        if (containsAny(lower, "children", "kids", "register", "పిల్లలు", "बच्चे", "ಮಕ್ಕಳು", "मुले")) {
            return VoiceCommandResult.Navigate(
                "CHILDREN",
                reply(lang, "Opening Children Directory.", "పిల్లల జాబితాను తెరుస్తున్నాను.", "बच्चों की सूची खोल रही हूँ।", "ಮಕ್ಕಳ ನೋಂದಣಿ ತೆರೆಯಲಾಗುತ್ತಿದೆ.", "बाल नोंदणी उघडत आहे.")
            )
        }
        if (containsAny(lower, "observe", "update", "entry", "నమోదు", "अपडेट", "ದಾಖಲಿಸಿ", "नोंदवा")) {
            return VoiceCommandResult.Navigate(
                "OBSERVE",
                reply(lang, "Opening Observation & Update screen.", "పరిశీలన & అప్‌డేట్ స్క్రీన్ తెరుస్తున్నాను.", "अवलोकन और अपडेट स्क्रीन खोल रही हूँ।", "ವೀಕ್ಷಣೆ ಪರದೆ ತೆರೆಯಲಾಗುತ್ತಿದೆ.", "नोंद व अद्यतन स्क्रीन उघडत आहे.")
            )
        }
        if (containsAny(lower, "insight", "dashboard", "analytics", "విశ్లేషణ", "विश्लेषण", "ವಿಶ್ಲೇಷಣೆ")) {
            return VoiceCommandResult.Navigate(
                "INSIGHTS",
                reply(lang, "Opening Centre Insights.", "కేంద్రం విశ్లేషణ తెరుస్తున్నాను.", "केंद्र विश्लेषण खोल रही हूँ।", "ಕೇಂದ್ರ ವಿಶ್ಲೇಷಣೆ ತೆರೆಯಲಾಗುತ್ತಿದೆ.", "केंद्र विश्लेषण उघडत आहे.")
            )
        }
        if (containsAny(lower, "today", "home", "నేడు", "आज", "ಇಂದು")) {
            return VoiceCommandResult.Navigate(
                "TODAY",
                reply(lang, "Opening Today's Priorities.", "నేటి ప్రాధాన్యతలను తెరుస్తున్నాను.", "आज की प्राथमिकताएं खोल रही हूँ।", "ಇಂದಿನ ಆದ್ಯತೆ ತೆರೆಯಲಾಗುತ್ತಿದೆ.", "आजचे प्राधान्य उघडत आहे.")
            )
        }

        // 8. Search Fallback
        val searchTerm = clean.replace(Regex("(?i)\\b(search|find|open|show|record|profile|చేయండి|చూపించు|खोलें|दिखाएं|ತೆರೆಯಿರಿ|उघडा)\\b"), "").trim()
        return VoiceCommandResult.SearchQuery(
            searchTerm.ifBlank { clean },
            reply(lang, "Searching for '$searchTerm'.", "'$searchTerm' కోసం వెతుకుతున్నాను.", "'$searchTerm' खोज रही हूँ।", "'$searchTerm' ಹುಡುಕಲಾಗುತ್ತಿದೆ.", "'$searchTerm' शोधत आहे.")
        )
    }

    private fun matchChild(lower: String, children: List<ChildEntity>): ChildEntity? {
        return children.firstOrNull { child ->
            val key = child.name.lowercase()
            val aliases = multilingualAliases[key] ?: listOf(key)
            aliases.any { nameIn(lower, it) }
        }
    }

    /**
     * Latin-script names must stand alone ("Shiva" must not match "Shivani").
     * Indic-script names may be followed by a case ending ("రాజుకు"), so they match as a prefix of a word.
     */
    private fun nameIn(lower: String, alias: String): Boolean =
        if (alias.all { it.code < 128 }) Regex("(?<![a-z])" + Regex.escape(alias) + "(?![a-z])").containsMatchIn(lower)
        else lower.contains(alias)

    private fun matchPregnant(lower: String, list: List<PregnantWomanEntity>): PregnantWomanEntity? {
        return list.firstOrNull { woman ->
            val key = woman.name.lowercase()
            val aliases = multilingualAliases[key] ?: listOf(key)
            aliases.any { nameIn(lower, it) }
        }
    }

    private fun matchPostnatal(lower: String, list: List<PostnatalWomanEntity>): PostnatalWomanEntity? {
        return list.firstOrNull { woman ->
            val key = woman.name.lowercase()
            val aliases = multilingualAliases[key] ?: listOf(key)
            aliases.any { nameIn(lower, it) }
        }
    }

    private fun containsAny(text: String, vararg keywords: String): Boolean =
        keywords.any { text.contains(it) }

    private fun reply(lang: Language, en: String, te: String, hi: String, kn: String, mr: String): String =
        when (lang) {
            Language.ENGLISH -> en
            Language.TELUGU -> te
            Language.HINDI -> hi
            Language.KANNADA -> kn
            Language.MARATHI -> mr
        }
}
