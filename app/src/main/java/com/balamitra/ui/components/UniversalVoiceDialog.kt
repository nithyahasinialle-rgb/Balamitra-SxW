package com.balamitra.ui.components

import android.app.Activity
import android.content.Intent
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Send
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.balamitra.ai.VoiceCommandResult
import com.balamitra.core.localization.ExtendedStrings
import com.balamitra.core.model.Language
import com.balamitra.core.model.StructuredObservationDraft
import com.balamitra.ui.state.BalamitraUiState
import com.balamitra.ui.state.BalamitraViewModel
import com.balamitra.ui.theme.BrandYellowPrimary
import com.balamitra.ui.theme.DeepBlack
import java.util.Locale

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun UniversalVoiceDialog(
    state: BalamitraUiState,
    viewModel: BalamitraViewModel,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    var commandText by remember { mutableStateOf(state.universalVoiceTranscript) }

    // TextToSpeech for 5-language spoken confirmation
    var tts by remember { mutableStateOf<TextToSpeech?>(null) }
    DisposableEffect(Unit) {
        val engine = TextToSpeech(context) { _ -> }
        tts = engine
        onDispose { engine.shutdown() }
    }

    LaunchedEffect(state.universalVoiceReply) {
        if (state.universalVoiceReply.isNotBlank()) {
            tts?.language = Locale.forLanguageTag(state.currentLanguage.localeTag)
            tts?.speak(state.universalVoiceReply, TextToSpeech.QUEUE_FLUSH, null, "uv_reply")
        }
    }

    var micListening by remember { mutableStateOf(false) }
    val speechLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        micListening = false
        if (result.resultCode == Activity.RESULT_OK) {
            val spoken = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
            if (!spoken.isNullOrBlank()) {
                commandText = spoken
                viewModel.updateUniversalVoiceTranscript(spoken)
                viewModel.processUniversalVoiceCommand(spoken)
            }
        }
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Mic, contentDescription = null, tint = DeepBlack)
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(ExtendedStrings.voiceAssistantTitle(state.currentLanguage), fontWeight = FontWeight.Bold, fontSize = 15.sp)
                }
                IconButton(onClick = onDismiss) { Icon(Icons.Default.Close, contentDescription = "Close") }
            }
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    ExtendedStrings.voiceAssistantHint(state.currentLanguage),
                    fontSize = 11.sp,
                    color = Color(0xFF485460)
                )

                // 3D voice button: deep gold when off, neon green while listening
                Column(
                    modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    VoiceMicButton(
                        listening = micListening,
                        size = 76.dp,
                        contentDescription = "Speak Command",
                        onClick = {
                            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                                putExtra(RecognizerIntent.EXTRA_LANGUAGE, state.currentLanguage.localeTag)
                                putExtra(RecognizerIntent.EXTRA_PROMPT, ExtendedStrings.voiceAssistantTitle(state.currentLanguage))
                            }
                            micListening = true
                            try { speechLauncher.launch(intent) } catch (e: Exception) { micListening = false }
                        }
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        "Tap to speak (${state.currentLanguage.nativeName})",
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 14.sp,
                        color = Color(0xFF2F3A44)
                    )
                }

                // 1-Tap Voice Command Examples (Navigation + Updating Details)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf(
                        "Raju weight 9.8 kg, ate egg",
                        "Open health gallery",
                        "Sunitha record open cheyyandi",
                        "Mark Raju present",
                        "Today summary"
                    ).forEach { sample ->
                        AssistChip(
                            onClick = {
                                commandText = sample
                                viewModel.processUniversalVoiceCommand(sample)
                            },
                            label = { Text(sample, fontSize = 10.sp) }
                        )
                    }
                }

                OutlinedTextField(
                    value = commandText,
                    onValueChange = { commandText = it },
                    label = { Text("Recognized Speech (Editable)") },
                    trailingIcon = {
                        IconButton(onClick = { if (commandText.isNotBlank()) viewModel.processUniversalVoiceCommand(commandText) }) {
                            Icon(Icons.Default.Send, contentDescription = "Execute")
                        }
                    },
                    modifier = Modifier.fillMaxWidth()
                )

                val pending = state.pendingVoiceConfirmation
                if (pending is VoiceCommandResult.MarkAttendanceConfirm) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .background(Color(0xFFFEF9E7))
                            .padding(10.dp)
                    ) {
                        Text(pending.spokenReply, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        Spacer(modifier = Modifier.height(6.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = { viewModel.confirmPendingVoiceAction() },
                                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF27AE60), contentColor = Color.White)
                            ) {
                                Icon(Icons.Default.Check, contentDescription = null, modifier = Modifier.size(15.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Confirm", fontSize = 11.5.sp)
                            }
                            OutlinedButton(onClick = { viewModel.setUniversalVoiceOpen(false) }) {
                                Text("Cancel", fontSize = 11.5.sp)
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = { if (commandText.isNotBlank()) viewModel.processUniversalVoiceCommand(commandText) },
                colors = ButtonDefaults.buttonColors(containerColor = DeepBlack, contentColor = Color.White)
            ) { Text("Run Command") }
        },
        dismissButton = { OutlinedButton(onClick = onDismiss) { Text("Close") } }
    )
}

@Composable
fun DirectVoiceSaveDialog(
    draft: StructuredObservationDraft,
    spokenText: String,
    state: BalamitraUiState,
    onSave: (StructuredObservationDraft) -> Unit,
    onDismiss: () -> Unit
) {
    val lang = state.currentLanguage
    var selectedChild by remember(draft, state.children) {
        mutableStateOf(
            state.children.find { it.id == draft.childId || it.name.equals(draft.childName, ignoreCase = true) }
                ?: state.selectedChild
                ?: state.children.firstOrNull()
        )
    }
    var childMenuOpen by remember { mutableStateOf(false) }
    var weightText by remember(draft) { mutableStateOf(draft.weightKg?.toString() ?: "") }
    var heightText by remember(draft) { mutableStateOf(draft.heightCm?.toString() ?: "") }
    var nutritionText by remember(draft) { mutableStateOf(draft.foodsObserved.joinToString(", ")) }
    var devText by remember(draft) { mutableStateOf(draft.developmentObservations.joinToString("; ")) }

    val titleText = when (lang) {
        Language.TELUGU -> "వివరాలను సేవ్ చేయాలా?"
        Language.HINDI -> "क्या विवरण सहेजें?"
        Language.KANNADA -> "ವಿವರಗಳನ್ನು ಉಳಿಸಬೇಕೇ?"
        Language.MARATHI -> "तपशील जतन करायचा का?"
        Language.ENGLISH -> "Save Updated Details?"
    }
    val saveLabel = when (lang) {
        Language.TELUGU -> "సేవ్ చేయండి"
        Language.HINDI -> "सहेजें"
        Language.KANNADA -> "ಉಳಿಸಿ"
        Language.MARATHI -> "जतन करा"
        Language.ENGLISH -> "Save"
    }
    val cancelLabel = when (lang) {
        Language.TELUGU -> "వద్దు / రద్దు"
        Language.HINDI -> "रद्द करें"
        Language.KANNADA -> "ಬೇಡ / ರದ್ದು"
        Language.MARATHI -> "नको / रद्द"
        Language.ENGLISH -> "Don't Save"
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(titleText, fontWeight = FontWeight.Bold, fontSize = 16.sp) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                if (spokenText.isNotBlank()) {
                    Text(
                        "\"$spokenText\"",
                        fontSize = 11.5.sp,
                        color = Color(0xFF485460),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .background(Color(0xFFF4F0E7))
                            .padding(8.dp)
                    )
                }

                // Child selector
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Child:", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    androidx.compose.foundation.layout.Box {
                        OutlinedButton(onClick = { childMenuOpen = true }) {
                            Text(selectedChild?.name ?: draft.childName, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        }
                        DropdownMenu(expanded = childMenuOpen, onDismissRequest = { childMenuOpen = false }) {
                            state.children.forEach { c ->
                                DropdownMenuItem(
                                    text = { Text("${c.name} (${c.ageYears}y)") },
                                    onClick = {
                                        selectedChild = c
                                        childMenuOpen = false
                                    }
                                )
                            }
                        }
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = weightText,
                        onValueChange = { weightText = it },
                        label = { Text("Weight (kg)") },
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = heightText,
                        onValueChange = { heightText = it },
                        label = { Text("Height (cm)") },
                        modifier = Modifier.weight(1f)
                    )
                }
                OutlinedTextField(
                    value = nutritionText,
                    onValueChange = { nutritionText = it },
                    label = { Text("Meal / Nutrition") },
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = devText,
                    onValueChange = { devText = it },
                    label = { Text("Observation / Milestone") },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val target = selectedChild
                    onSave(
                        draft.copy(
                            childId = target?.id ?: draft.childId,
                            childName = target?.name ?: draft.childName,
                            weightKg = weightText.toDoubleOrNull(),
                            heightCm = heightText.toDoubleOrNull(),
                            foodsObserved = nutritionText.split(",").map { it.trim() }.filter { it.isNotBlank() },
                            developmentObservations = devText.split(";").map { it.trim() }.filter { it.isNotBlank() }
                        )
                    )
                },
                colors = ButtonDefaults.buttonColors(containerColor = BrandYellowPrimary, contentColor = DeepBlack)
            ) {
                Icon(Icons.Default.Check, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(4.dp))
                Text(saveLabel, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            OutlinedButton(onClick = onDismiss) { Text(cancelLabel) }
        }
    )
}
