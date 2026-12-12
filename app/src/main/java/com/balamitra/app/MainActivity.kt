package com.balamitra.app

import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Assignment
import androidx.compose.material.icons.outlined.EditNote
import androidx.compose.material.icons.outlined.MenuBook
import androidx.compose.material.icons.outlined.PregnantWoman
import androidx.compose.material.icons.outlined.SentimentSatisfied
import androidx.compose.material.icons.outlined.WbSunny
import androidx.compose.material.icons.filled.Analytics
import androidx.compose.material.icons.filled.ChildCare
import androidx.compose.material.icons.filled.Face
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.PregnantWoman
import androidx.compose.material.icons.filled.RecordVoiceOver
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import com.balamitra.core.localization.ExtendedStrings
import com.balamitra.core.model.UserRole
import com.balamitra.ui.components.DirectVoiceSaveDialog
import com.balamitra.ui.components.FamilyProfileDialog
import com.balamitra.ui.components.HealthChecklistDialog
import com.balamitra.ui.components.HealthPictureGalleryDialog
import com.balamitra.ui.components.UniversalVoiceDialog
import com.balamitra.ui.screens.MaternalScreen
import com.balamitra.ui.screens.TeacherAttendanceScreen
import com.balamitra.ui.theme.BrandYellowPrimary
import com.balamitra.ui.theme.DeepBlack
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.animation.core.tween
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.balamitra.core.localization.LocalAppStrings
import com.balamitra.core.localization.getStrings
import com.balamitra.ui.components.ConnectTheDotsDialog
import com.balamitra.ui.components.HeaderBar
import com.balamitra.ui.components.ParentExplainDialog
import com.balamitra.ui.components.ReObserveDialog
import com.balamitra.ui.components.WhatChangedDialog
import com.balamitra.ui.components.WhyEvidenceDialog
import com.balamitra.ui.components.WorkerOverrideDialog
import com.balamitra.ui.screens.ChildrenScreen
import com.balamitra.ui.screens.HomeScreen
import com.balamitra.ui.screens.InsightsScreen
import com.balamitra.ui.screens.LoginScreen
import com.balamitra.ui.screens.ObserveScreen
import com.balamitra.ui.state.AppTab
import com.balamitra.ui.state.BalamitraViewModel
import com.balamitra.ui.state.BalamitraViewModelFactory
import com.balamitra.ui.theme.BalamitraTheme

class MainActivity : ComponentActivity() {

    private val viewModel: BalamitraViewModel by viewModels {
        val app = application as BalamitraApplication
        BalamitraViewModelFactory(app.repository)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val state by viewModel.uiState.collectAsState()
            val strings = getStrings(state.currentLanguage)

            val baseDensity = androidx.compose.ui.platform.LocalDensity.current
            // Cap text scaling between 1.0f and 1.15f to preserve clean, unclipped MVP card layouts
            val effectiveScale = when {
                state.textScale > 1.25f -> 1.15f
                state.textScale > 1.05f -> 1.08f
                else -> 1.0f
            }

            CompositionLocalProvider(
                LocalAppStrings provides strings,
                androidx.compose.ui.platform.LocalDensity provides androidx.compose.ui.unit.Density(
                    density = baseDensity.density,
                    fontScale = baseDensity.fontScale * effectiveScale
                )
            ) {
                BalamitraTheme {
                    if (!state.isAuthenticated) {
                        LoginScreen(viewModel = viewModel)
                    } else {
                        BalamitraApp(
                            viewModel = viewModel,
                            onShowToast = { msg ->
                                Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
                            }
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun BalamitraApp(
    viewModel: BalamitraViewModel,
    onShowToast: (String) -> Unit
) {
    val state by viewModel.uiState.collectAsState()
    val s = LocalAppStrings.current
    val haptic = LocalHapticFeedback.current

    LaunchedEffect(state.toastMessage) {
        state.toastMessage?.let { msg ->
            onShowToast(msg)
            viewModel.dismissToast()
        }
    }

    Scaffold(
        topBar = {
            HeaderBar(state = state, viewModel = viewModel)
        },
        floatingActionButton = {
            // 3D voice button: deep gold when off, neon green while the voice assistant is open
            com.balamitra.ui.components.VoiceMicButton(
                listening = state.isUniversalVoiceOpen || state.isListeningToVoice,
                onClick = {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    viewModel.setUniversalVoiceOpen(true)
                },
                contentDescription = "Universal Voice Assistant"
            )
        },
        containerColor = com.balamitra.ui.theme.WarmSandBackground,
        bottomBar = {
            val allowedTabs = when (state.userRole) {
                UserRole.ANGANWADI_WORKER -> listOf(AppTab.TODAY, AppTab.CHILDREN, AppTab.MATERNAL, AppTab.OBSERVE, AppTab.INSIGHTS)
                UserRole.PRE_PRIMARY_TEACHER -> listOf(AppTab.CHILDREN, AppTab.CLASSROOM, AppTab.OBSERVE, AppTab.INSIGHTS)
                UserRole.COMBINED -> listOf(AppTab.TODAY, AppTab.CHILDREN, AppTab.MATERNAL, AppTab.CLASSROOM, AppTab.OBSERVE, AppTab.INSIGHTS)
            }
            val tabs = allowedTabs.map { tab ->
                when (tab) {
                    AppTab.TODAY -> com.balamitra.ui.components.BarTab(tab, s.navToday, Icons.Outlined.WbSunny)
                    AppTab.CHILDREN -> com.balamitra.ui.components.BarTab(tab, s.navChildren, Icons.Outlined.SentimentSatisfied)
                    AppTab.MATERNAL -> com.balamitra.ui.components.BarTab(tab, ExtendedStrings.navMaternal(state.currentLanguage), Icons.Outlined.PregnantWoman)
                    AppTab.CLASSROOM -> com.balamitra.ui.components.BarTab(tab, ExtendedStrings.navClassroom(state.currentLanguage), Icons.Outlined.MenuBook)
                    AppTab.OBSERVE -> com.balamitra.ui.components.BarTab(tab, s.navObserve, Icons.Outlined.EditNote)
                    AppTab.INSIGHTS -> com.balamitra.ui.components.BarTab(tab, s.navInsights, Icons.Outlined.Assignment)
                }
            }
            com.balamitra.ui.components.SoftTabBar(
                tabs = tabs,
                selected = state.activeTab,
                onSelect = { key ->
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    viewModel.setActiveTab(key as AppTab)
                }
            )
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            AnimatedContent(
                targetState = state.activeTab,
                transitionSpec = {
                    fadeIn(animationSpec = tween(220, easing = FastOutSlowInEasing)) togetherWith
                    fadeOut(animationSpec = tween(180, easing = FastOutSlowInEasing))
                },
                label = "120HzTabTransition"
            ) { targetTab ->
                when (targetTab) {
                    AppTab.TODAY -> HomeScreen(state = state, viewModel = viewModel)
                    AppTab.CHILDREN -> ChildrenScreen(state = state, viewModel = viewModel)
                    AppTab.MATERNAL -> MaternalScreen(state = state, viewModel = viewModel)
                    AppTab.CLASSROOM -> TeacherAttendanceScreen(state = state, viewModel = viewModel)
                    AppTab.OBSERVE -> ObserveScreen(state = state, viewModel = viewModel)
                    AppTab.INSIGHTS -> InsightsScreen(state = state, viewModel = viewModel)
                }
            }

            // Hosted Dialogs
            if (state.isWhatChangedDialogOpen) {
                WhatChangedDialog(
                    result = state.whatChangedResult,
                    language = state.currentLanguage,
                    onDismiss = { viewModel.closeWhatChanged() }
                )
            }

            if (state.isConnectTheDotsDialogOpen) {
                ConnectTheDotsDialog(
                    result = state.connectTheDotsResult,
                    language = state.currentLanguage,
                    onDismiss = { viewModel.closeConnectTheDots() }
                )
            }

            if (state.isWhyDialogOpen) {
                WhyEvidenceDialog(
                    whyResult = state.currentRecommendation?.whyEvidence,
                    onDismiss = { viewModel.closeWhyDialog() }
                )
            }

            if (state.isOverrideDialogOpen) {
                WorkerOverrideDialog(
                    onDismiss = { viewModel.closeOverrideDialog() },
                    onConfirmOverride = { reason, note ->
                        viewModel.recordWorkerOverride(reason, note)
                    }
                )
            }

            if (state.isReObserveDialogOpen) {
                ReObserveDialog(
                    childName = state.selectedChild?.name ?: "Child",
                    activityTitle = state.currentRecommendation?.title ?: "Activity",
                    onDismiss = { viewModel.closeReObserveDialog() },
                    onOutcomeSelected = { outcome ->
                        viewModel.submitReObservation(outcome)
                    }
                )
            }

            if (state.isParentExplainDialogOpen) {
                ParentExplainDialog(
                    childName = state.selectedChild?.name ?: "Child",
                    messageText = state.parentExplanationText,
                    homeTip = state.parentHomeTip,
                    currentLanguage = state.parentExplainLanguage,
                    onLanguageSelected = { lang ->
                        viewModel.setParentExplainLanguage(lang)
                    },
                    onDismiss = { viewModel.closeParentExplainDialog() }
                )
            }


            
            if (state.isEvaluatorTourOpen) {
                com.balamitra.ui.components.EvaluatorTourDialog(
                    state = state,
                    viewModel = viewModel,
                    onDismiss = { viewModel.setEvaluatorTourOpen(false) }
                )
            }

            if (state.isPoshanCsvDialogOpen) {
                com.balamitra.ui.components.PoshanTrackerDialog(
                    viewModel = viewModel,
                    onDismiss = { viewModel.setPoshanCsvDialogOpen(false) }
                )
            }

            if (state.isAttendanceDialogOpen) {
                com.balamitra.ui.components.AttendanceDialog(
                    state = state,
                    viewModel = viewModel
                )
            }

            if (state.isAddChildDialogOpen) {
                com.balamitra.ui.components.AddChildDialog(
                    state = state,
                    viewModel = viewModel
                )
            }

            if (state.isUniversalVoiceOpen) {
                UniversalVoiceDialog(
                    state = state,
                    viewModel = viewModel,
                    onDismiss = { viewModel.setUniversalVoiceOpen(false) }
                )
            }

            if (state.isDirectVoiceSavePromptOpen && state.structuredDraft != null) {
                DirectVoiceSaveDialog(
                    draft = state.structuredDraft!!,
                    spokenText = state.voiceTranscript,
                    state = state,
                    onSave = { updated -> viewModel.confirmDirectVoiceDraft(updated) },
                    onDismiss = { viewModel.dismissDirectVoiceSavePrompt() }
                )
            }

            if (state.isFamilyProfileDialogOpen && state.selectedFamilyProfile != null) {
                FamilyProfileDialog(
                    family = state.selectedFamilyProfile!!,
                    state = state,
                    viewModel = viewModel,
                    onDismiss = { viewModel.closeFamilyProfileDialog() }
                )
            }

            if (state.isHealthChecklistDialogOpen && state.healthChecklistTargetChild != null) {
                HealthChecklistDialog(
                    child = state.healthChecklistTargetChild!!,
                    state = state,
                    viewModel = viewModel,
                    onDismiss = { viewModel.closeHealthChecklist() }
                )
            }

            if (state.isHealthGalleryOpen) {
                HealthPictureGalleryDialog(
                    initialChild = state.healthGalleryTargetChild,
                    state = state,
                    viewModel = viewModel,
                    onDismiss = { viewModel.closeHealthGallery() }
                )
            }

            if (state.isDailySummaryDialogOpen && state.dailySummaryText != null) {
                AlertDialog(
                    onDismissRequest = { viewModel.closeDailySummaryDialog() },
                    title = { Text("Daily Anganwadi Summary", fontWeight = FontWeight.Bold) },
                    text = { Text(state.dailySummaryText!!, fontSize = 12.5.sp) },
                    confirmButton = {
                        Button(onClick = { viewModel.closeDailySummaryDialog() }) { Text("Done") }
                    }
                )
            }

            com.balamitra.ui.components.DataUsageMonitorDialog(
                state = state,
                viewModel = viewModel
            )
        }
    }
}
