package com.balamitra.ui.state

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.balamitra.ai.OnDeviceIndicNluEngine
import com.balamitra.ai.UniversalVoiceRouter
import com.balamitra.ai.VoiceCommandResult
import com.balamitra.core.model.ActivityOutcome
import com.balamitra.core.model.ActivityRecommendation
import com.balamitra.core.model.AgeCategory
import com.balamitra.core.model.BenchmarkMetrics
import com.balamitra.core.model.CentreInsightSummary
import com.balamitra.core.model.ConnectTheDotsResult
import com.balamitra.core.model.HealthScreeningOutcome
import com.balamitra.core.model.Language
import com.balamitra.core.model.OverrideReason
import com.balamitra.core.model.StructuredObservationDraft
import com.balamitra.core.model.UserRole
import com.balamitra.core.model.WhatChangedResult
import com.balamitra.domain.biometric.FaceMatchOutcome
import com.balamitra.domain.biometric.FaceRecognitionEngine
import com.balamitra.domain.biometric.MatchStatus
import com.balamitra.domain.nutrition.MultiDayNutritionResult
import com.balamitra.data.local.AttendanceRecordEntity
import com.balamitra.data.local.ChildEntity
import com.balamitra.data.local.DevelopmentObservationEntity
import com.balamitra.data.local.ExtendedSeedData
import com.balamitra.data.local.FaceTemplateEntity
import com.balamitra.data.local.FamilyProfileEntity
import com.balamitra.data.local.GrowthObservationEntity
import com.balamitra.data.local.HealthChecklistEntity
import com.balamitra.data.local.MaterialInventoryEntity
import com.balamitra.data.local.NutritionObservationEntity
import com.balamitra.data.local.PostnatalWomanEntity
import com.balamitra.data.local.PregnantWomanEntity
import com.balamitra.data.local.SyncQueueEntity
import com.balamitra.data.model.AnganwadiWorker
import com.balamitra.data.model.CenterDailyStatus
import com.balamitra.data.model.DefaultWorkerSession
import com.balamitra.data.repository.ChildRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class AppTab {
    TODAY,
    CHILDREN,
    MATERNAL,
    CLASSROOM,
    OBSERVE,
    INSIGHTS
}

data class BalamitraUiState(
    val isAuthenticated: Boolean = false, // Shows login screen initially for role authentication
    val userRole: UserRole = UserRole.COMBINED,
    val attendanceMap: Map<String, Boolean> = emptyMap(),
    val isAttendanceDialogOpen: Boolean = false,
    val currentWorker: AnganwadiWorker = DefaultWorkerSession.defaultWorker,
    val centerStatus: CenterDailyStatus = DefaultWorkerSession.defaultDailyStatus,
    val currentLanguage: Language = Language.ENGLISH,
    val activeTab: AppTab = AppTab.TODAY,
    val isOfflineProofActive: Boolean = true,
    val isNetworkConnected: Boolean = false,
    val isDemoMode: Boolean = true,
    val isBusyMode: Boolean = false,
    val children: List<ChildEntity> = emptyList(),
    val selectedChild: ChildEntity? = null,
    val selectedAgeCategoryFilter: AgeCategory? = null,
    val childrenSearchQuery: String = "",
    val families: List<FamilyProfileEntity> = emptyList(),
    val pregnantWomen: List<PregnantWomanEntity> = emptyList(),
    val postnatalWomen: List<PostnatalWomanEntity> = emptyList(),
    val selectedPregnantWoman: PregnantWomanEntity? = null,
    val selectedPostnatalWoman: PostnatalWomanEntity? = null,
    val healthChecklists: List<HealthChecklistEntity> = emptyList(),
    val isHealthChecklistDialogOpen: Boolean = false,
    val healthChecklistTargetChild: ChildEntity? = null,
    val isHealthGalleryOpen: Boolean = false,
    val healthGalleryTargetChild: ChildEntity? = null,
    val isFamilyProfileDialogOpen: Boolean = false,
    val selectedFamilyProfile: FamilyProfileEntity? = null,
    val faceTemplates: List<FaceTemplateEntity> = emptyList(),
    val todayAttendanceRecords: List<AttendanceRecordEntity> = emptyList(),
    val monthlyAttendanceRecords: List<AttendanceRecordEntity> = emptyList(),
    val lastFaceMatchOutcomes: List<FaceMatchOutcome> = emptyList(),
    val syncQueueItems: List<SyncQueueEntity> = emptyList(),
    val pendingSyncCount: Int = 0,
    val isUniversalVoiceOpen: Boolean = false,
    val universalVoiceTranscript: String = "",
    val universalVoiceReply: String = "",
    val pendingVoiceConfirmation: VoiceCommandResult? = null,
    val dailySummaryText: String? = null,
    val isDailySummaryDialogOpen: Boolean = false,
    val duplicateChildWarning: String? = null,
    val growthHistory: List<GrowthObservationEntity> = emptyList(),
    val nutritionHistory: List<NutritionObservationEntity> = emptyList(),
    val developmentHistory: List<DevelopmentObservationEntity> = emptyList(),
    val materials: List<MaterialInventoryEntity> = emptyList(),
    val currentRecommendation: ActivityRecommendation? = null,
    val whatChangedResult: WhatChangedResult? = null,
    val connectTheDotsResult: ConnectTheDotsResult? = null,
    val isWhatChangedDialogOpen: Boolean = false,
    val isConnectTheDotsDialogOpen: Boolean = false,
    val isWhyDialogOpen: Boolean = false,
    val isOverrideDialogOpen: Boolean = false,
    val isReObserveDialogOpen: Boolean = false,
    val isParentExplainDialogOpen: Boolean = false,
    val parentExplanationText: String = "",
    val parentHomeTip: String = "",
    val parentExplainLanguage: Language = Language.ENGLISH,
    val isListeningToVoice: Boolean = false,
    val voiceTranscript: String = "",
    val audioAmplitude: Float = 0f,
    val structuredDraft: StructuredObservationDraft? = null,
    val isVoiceConfirmationOpen: Boolean = false,
    val isDirectVoiceSavePromptOpen: Boolean = false,
    val centreInsights: CentreInsightSummary? = null,
    val benchmarkMetrics: BenchmarkMetrics? = null,
    val toastMessage: String? = null,
    val textScale: Float = 1.0f,
    val isCameraActivityDialogOpen: Boolean = false,
    val multiDayNutritionResult: MultiDayNutritionResult? = null,
    val dataUsedTodayBytes: Long = 0L,
    val dataSavedVsCloudBytes: Long = 44_920_000L,
    val cloudSyncQueueCount: Int = 3,
    val isDataMonitorDialogOpen: Boolean = false,
    val isCloudSyncSimulating: Boolean = false,
    val isAddChildDialogOpen: Boolean = false,
    val isEvaluatorTourOpen: Boolean = false,
    val evaluatorTourStep: Int = 1,
    val isPoshanCsvDialogOpen: Boolean = false
)

class BalamitraViewModel(private val repository: ChildRepository) : ViewModel() {

    private val _uiState = MutableStateFlow(BalamitraUiState())
    val uiState: StateFlow<BalamitraUiState> = _uiState.asStateFlow()

    init {
        loadChildren()
        loadMaterials()
        refreshCentreInsights()
        loadExtendedModules()
    }

    private fun loadExtendedModules() {
        viewModelScope.launch {
            repository.getAllFamilies().collectLatest { list ->
                _uiState.update { it.copy(families = list) }
            }
        }
        viewModelScope.launch {
            repository.getAllPregnantWomen().collectLatest { list ->
                _uiState.update { it.copy(pregnantWomen = list) }
            }
        }
        viewModelScope.launch {
            repository.getAllPostnatalWomen().collectLatest { list ->
                _uiState.update { it.copy(postnatalWomen = list) }
            }
        }
        viewModelScope.launch {
            repository.getAllHealthChecklists().collectLatest { list ->
                _uiState.update { it.copy(healthChecklists = list) }
            }
        }
        viewModelScope.launch {
            repository.getAllFaceTemplates().collectLatest { list ->
                _uiState.update { it.copy(faceTemplates = list) }
            }
        }
        viewModelScope.launch {
            repository.getAttendanceForDate(ExtendedSeedData.todayDateKey()).collectLatest { list ->
                _uiState.update { it.copy(todayAttendanceRecords = list) }
            }
        }
        viewModelScope.launch {
            val monthPrefix = ExtendedSeedData.todayDateKey().substring(0, 7)
            repository.getAttendanceForMonth(monthPrefix).collectLatest { list ->
                _uiState.update { it.copy(monthlyAttendanceRecords = list) }
            }
        }
        viewModelScope.launch {
            repository.getAllSyncItems().collectLatest { items ->
                _uiState.update { it.copy(syncQueueItems = items) }
            }
        }
        viewModelScope.launch {
            repository.countPendingSync().collectLatest { count ->
                _uiState.update { it.copy(pendingSyncCount = count, cloudSyncQueueCount = count) }
            }
        }
    }

    fun login(workerId: String, centerCode: String, pin: String, role: UserRole = UserRole.COMBINED) {
        val roleTitle = when (role) {
            UserRole.ANGANWADI_WORKER -> "Anganwadi Worker"
            UserRole.PRE_PRIMARY_TEACHER -> "Pre-Primary Teacher"
            UserRole.COMBINED -> "Combined AWW & Teacher"
        }
        val defaultTab = when (role) {
            UserRole.PRE_PRIMARY_TEACHER -> AppTab.CLASSROOM
            else -> AppTab.TODAY
        }
        _uiState.update {
            it.copy(
                isAuthenticated = true,
                userRole = role,
                activeTab = defaultTab,
                currentWorker = it.currentWorker.copy(
                    workerId = workerId.ifBlank { it.currentWorker.workerId },
                    centerCode = centerCode.ifBlank { it.currentWorker.centerCode }
                ),
                toastMessage = "Signed in as $roleTitle"
            )
        }
    }

    fun logout() {
        _uiState.update { it.copy(isAuthenticated = false) }
    }

    fun setLanguage(language: Language) {
        _uiState.update { it.copy(currentLanguage = language, parentExplainLanguage = language) }
        _uiState.value.selectedChild?.let { selectChild(it) }
    }

    fun setActiveTab(tab: AppTab) {
        _uiState.update { it.copy(activeTab = tab) }
        if (tab == AppTab.INSIGHTS) {
            refreshCentreInsights()
        }
    }

    fun toggleOfflineProof() {
        _uiState.update { it.copy(isOfflineProofActive = !it.isOfflineProofActive) }
    }

    fun toggleDemoMode() {
        val newDemo = !_uiState.value.isDemoMode
        _uiState.update { it.copy(isDemoMode = newDemo) }
        loadChildren()
    }

    fun toggleBusyMode() {
        _uiState.update { it.copy(isBusyMode = !it.isBusyMode) }
    }

    private fun loadChildren() {
        viewModelScope.launch {
            repository.getChildren(_uiState.value.isDemoMode).collectLatest { list ->
                _uiState.update { state ->
                    state.copy(
                        children = list,
                        selectedChild = state.selectedChild ?: list.find { it.id == "child_ravi" } ?: list.firstOrNull()
                    )
                }
                _uiState.value.selectedChild?.let { selectChild(it) }
            }
        }
    }

    private fun loadMaterials() {
        viewModelScope.launch {
            repository.getMaterials().collectLatest { mats ->
                _uiState.update { it.copy(materials = mats) }
            }
        }
    }

    fun selectChild(child: ChildEntity) {
        _uiState.update { it.copy(selectedChild = child) }
        viewModelScope.launch {
            val growths = repository.getGrowthHistory(child.id).first()
            val nutrs = repository.getNutritionHistory(child.id).first()
            val devs = repository.getDevelopmentHistory(child.id).first()
            val rec = repository.getPersonalizedRecommendation(child.id, _uiState.value.currentLanguage)
            val nutritionAnalysis = repository.getMultiDayNutritionAnalysis(child.id, _uiState.value.currentLanguage)

            _uiState.update {
                it.copy(
                    growthHistory = growths,
                    nutritionHistory = nutrs,
                    developmentHistory = devs,
                    currentRecommendation = rec,
                    multiDayNutritionResult = nutritionAnalysis
                )
            }
        }
    }

    fun openWhatChanged() {
        viewModelScope.launch {
            val childId = _uiState.value.selectedChild?.id ?: return@launch
            val result = repository.computeWhatChanged(childId, _uiState.value.currentLanguage)
            _uiState.update {
                it.copy(whatChangedResult = result, isWhatChangedDialogOpen = true)
            }
        }
    }

    fun closeWhatChanged() {
        _uiState.update { it.copy(isWhatChangedDialogOpen = false) }
    }

    fun openConnectTheDots() {
        viewModelScope.launch {
            val childId = _uiState.value.selectedChild?.id ?: return@launch
            val result = repository.computeConnectTheDots(childId, _uiState.value.currentLanguage)
            _uiState.update {
                it.copy(connectTheDotsResult = result, isConnectTheDotsDialogOpen = true)
            }
        }
    }

    fun closeConnectTheDots() {
        _uiState.update { it.copy(isConnectTheDotsDialogOpen = false) }
    }

    fun openWhyDialog() {
        _uiState.update { it.copy(isWhyDialogOpen = true) }
    }

    fun closeWhyDialog() {
        _uiState.update { it.copy(isWhyDialogOpen = false) }
    }

    fun openOverrideDialog() {
        _uiState.update { it.copy(isOverrideDialogOpen = true) }
    }

    fun closeOverrideDialog() {
        _uiState.update { it.copy(isOverrideDialogOpen = false) }
    }

    fun recordWorkerOverride(reason: OverrideReason, note: String?) {
        viewModelScope.launch {
            val child = _uiState.value.selectedChild ?: return@launch
            val currentRec = _uiState.value.currentRecommendation ?: return@launch
            repository.logWorkerOverride(child.id, currentRec.id, null, reason, note)
            val updatedRec = repository.getPersonalizedRecommendation(child.id, _uiState.value.currentLanguage)
            _uiState.update {
                it.copy(
                    currentRecommendation = updatedRec,
                    isOverrideDialogOpen = false,
                    toastMessage = "Worker preference saved. Suggestion adapted."
                )
            }
        }
    }

    fun openReObserveDialog() {
        _uiState.update { it.copy(isReObserveDialogOpen = true) }
    }

    fun closeReObserveDialog() {
        _uiState.update { it.copy(isReObserveDialogOpen = false) }
    }

    fun submitReObservation(outcome: ActivityOutcome) {
        viewModelScope.launch {
            val child = _uiState.value.selectedChild ?: return@launch
            val currentRec = _uiState.value.currentRecommendation ?: return@launch

            val note = when (outcome) {
                ActivityOutcome.INDEPENDENT -> "Child completed the activity with high focus and independence."
                ActivityOutcome.NEEDED_HELP -> "Child required adult guidance and physical demonstrations."
                ActivityOutcome.COULD_NOT_DO -> "Child paused or felt frustrated; simpler scaffold needed."
            }

            repository.recordActivityAttempt(
                childId = child.id,
                activityId = currentRec.id,
                outcome = outcome,
                workerNotes = note,
                materialsUsed = currentRec.requiredMaterials.joinToString(", ")
            )

            val newRec = repository.getPersonalizedRecommendation(child.id)
            _uiState.update {
                it.copy(
                    currentRecommendation = newRec,
                    isReObserveDialogOpen = false,
                    toastMessage = "BALAMITRA learned: Recorded outcome to adapt future activities."
                )
            }
        }
    }

    fun openParentExplainDialog() {
        viewModelScope.launch {
            val childId = _uiState.value.selectedChild?.id ?: return@launch
            val lang = _uiState.value.parentExplainLanguage
            val (text, homeTip) = repository.getParentExplanation(childId, lang)
            _uiState.update {
                it.copy(
                    parentExplanationText = text,
                    parentHomeTip = homeTip,
                    isParentExplainDialogOpen = true
                )
            }
        }
    }

    fun setParentExplainLanguage(lang: Language) {
        _uiState.update { it.copy(parentExplainLanguage = lang) }
        openParentExplainDialog()
    }

    fun closeParentExplainDialog() {
        _uiState.update { it.copy(isParentExplainDialogOpen = false) }
    }

    fun toggleMaterial(id: String, isAvailable: Boolean) {
        viewModelScope.launch {
            repository.updateMaterialAvailability(id, isAvailable)
            _uiState.value.selectedChild?.let { child ->
                val newRec = repository.getPersonalizedRecommendation(child.id)
                _uiState.update { it.copy(currentRecommendation = newRec) }
            }
        }
    }

    fun setListeningState(isListening: Boolean) {
        _uiState.update { it.copy(isListeningToVoice = isListening) }
    }

    fun showToast(message: String) {
        _uiState.update { it.copy(toastMessage = message) }
    }

    fun startVoiceObservation(language: Language) {
        viewModelScope.launch {
            _uiState.update { it.copy(isListeningToVoice = true, voiceTranscript = "") }
            try {
                repository.sttEngine.startListening(language).collectLatest { utterance ->
                    _uiState.update { it.copy(voiceTranscript = utterance, isListeningToVoice = false) }
                    processVoiceUtterance(utterance, language.code, _uiState.value.selectedChild)
                }
            } catch (e: Exception) {
                _uiState.update {
                    it.copy(
                        isListeningToVoice = false,
                        toastMessage = "Could not record audio. Please try again or type observation below."
                    )
                }
            }
        }
    }

    fun processVoiceUtterance(utterance: String, langCode: String, child: ChildEntity? = null) {
        viewModelScope.launch {
            val targetChild = child ?: _uiState.value.selectedChild
            val (draft, metrics) = (repository.llmEngine as? OnDeviceIndicNluEngine)?.extractStructuredObservation(
                rawUtterance = utterance,
                targetLanguageCode = langCode,
                contextChild = targetChild
            ) ?: repository.llmEngine.extractStructuredObservation(utterance, langCode)

            _uiState.update {
                it.copy(
                    voiceTranscript = utterance,
                    structuredDraft = draft,
                    benchmarkMetrics = metrics,
                    isVoiceConfirmationOpen = true
                )
            }
        }
    }

    fun confirmAndSaveDraft() {
        viewModelScope.launch {
            val draft = _uiState.value.structuredDraft ?: return@launch
            repository.saveConfirmedObservation(draft)

            val matchedChild = _uiState.value.children.find {
                it.id == draft.childId || it.name.equals(draft.childName, ignoreCase = true)
            } ?: _uiState.value.selectedChild

            matchedChild?.let { selectChild(it) }

            _uiState.update {
                it.copy(
                    isVoiceConfirmationOpen = false,
                    structuredDraft = null,
                    voiceTranscript = "",
                    toastMessage = "Observation for ${draft.childName} verified & saved!"
                )
            }
        }
    }

    fun dismissVoiceConfirmation() {
        _uiState.update { it.copy(isVoiceConfirmationOpen = false, structuredDraft = null) }
    }

    fun confirmDirectVoiceDraft(updatedDraft: StructuredObservationDraft) {
        viewModelScope.launch {
            repository.saveConfirmedObservation(updatedDraft)
            val matchedChild = _uiState.value.children.find {
                it.id == updatedDraft.childId || it.name.equals(updatedDraft.childName, ignoreCase = true)
            } ?: _uiState.value.selectedChild
            matchedChild?.let { selectChild(it) }
            _uiState.update {
                it.copy(
                    isDirectVoiceSavePromptOpen = false,
                    isVoiceConfirmationOpen = false,
                    structuredDraft = null,
                    voiceTranscript = "",
                    toastMessage = "✓ ${updatedDraft.childName} details saved!"
                )
            }
        }
    }

    fun dismissDirectVoiceSavePrompt() {
        _uiState.update {
            it.copy(
                isDirectVoiceSavePromptOpen = false,
                isVoiceConfirmationOpen = false,
                structuredDraft = null
            )
        }
    }

    fun dismissToast() {
        _uiState.update { it.copy(toastMessage = null) }
    }

    fun setTextScale(scale: Float) {
        _uiState.update { it.copy(textScale = scale) }
    }

    fun cycleTextScale() {
        val next = when (_uiState.value.textScale) {
            1.0f -> 1.18f
            1.18f -> 1.35f
            else -> 1.0f
        }
        _uiState.update { it.copy(textScale = next) }
    }

    fun openCameraActivityDialog() {
        _uiState.update { it.copy(isCameraActivityDialogOpen = true) }
    }

    fun closeCameraActivityDialog() {
        _uiState.update { it.copy(isCameraActivityDialogOpen = false) }
    }

    fun saveCameraActivityOutcome(outcome: ActivityOutcome, evidenceNote: String) {
        viewModelScope.launch {
            val child = _uiState.value.selectedChild ?: return@launch
            val currentRec = _uiState.value.currentRecommendation
            repository.recordActivityAttempt(
                childId = child.id,
                activityId = currentRec?.id ?: "act_camera_verified",
                outcome = outcome,
                workerNotes = evidenceNote,
                materialsUsed = "Camera-verified child action (Computer Vision + LLM)"
            )
            selectChild(child)
            _uiState.update {
                it.copy(
                    isCameraActivityDialogOpen = false,
                    toastMessage = "AI Camera Milestone logged for ${child.name}!"
                )
            }
        }
    }

    fun openDataMonitorDialog() {
        _uiState.update { it.copy(isDataMonitorDialogOpen = true) }
    }

    fun closeDataMonitorDialog() {
        _uiState.update { it.copy(isDataMonitorDialogOpen = false) }
    }

    fun simulateCloudSync() {
        viewModelScope.launch {
            _uiState.update { it.copy(isCloudSyncSimulating = true) }
            kotlinx.coroutines.delay(1200)
            _uiState.update {
                it.copy(
                    isCloudSyncSimulating = false,
                    cloudSyncQueueCount = 0,
                    dataUsedTodayBytes = 620L,
                    toastMessage = "Delta JSON (~0.6 KB) synced to State ICDS Server!"
                )
            }
        }
    }

    fun openAddChildDialog() {
        _uiState.update { it.copy(isAddChildDialogOpen = true) }
    }

    fun closeAddChildDialog() {
        _uiState.update { it.copy(isAddChildDialogOpen = false) }
    }

    fun registerChild(
        name: String,
        ageYears: Int,
        gender: String,
        fatherName: String,
        motherName: String,
        villageWard: String,
        weightKg: Double?,
        heightCm: Double?,
        notes: String,
        forceEnroll: Boolean = false
    ) {
        viewModelScope.launch {
            if (!forceEnroll) {
                val duplicates = repository.findDuplicateChildren(name, fatherName)
                if (duplicates.isNotEmpty()) {
                    _uiState.update {
                        it.copy(
                            duplicateChildWarning = "Possible duplicate found: ${duplicates.first().name} (${duplicates.first().enrollmentId}). Tap Enroll again to confirm.",
                            toastMessage = "⚠️ Possible duplicate child detected: ${duplicates.first().name}"
                        )
                    }
                    return@launch
                }
            }
            val now = System.currentTimeMillis()
            val randomSuffix = (1000..9999).random()
            val familyId = "FAM-BCH-$randomSuffix"
            val newChild = ChildEntity(
                id = "child_${name.lowercase().filter { it.isLetter() }}_$randomSuffix",
                name = name,
                ageYears = ageYears,
                gender = gender,
                preferredLanguage = _uiState.value.currentLanguage.code,
                baselineNotes = notes.ifBlank { "Newly enrolled student at Bachupally Anganwadi Center." },
                fatherName = fatherName.ifBlank { "Sri Guardian" },
                motherName = motherName.ifBlank { "Smt. Guardian" },
                enrollmentId = "ICDS-TG-BCH-2026-$randomSuffix",
                villageWard = villageWard.ifBlank { "Bachupally Ward-1" },
                aadhaarLast4 = "$randomSuffix",
                isDemoChild = false,
                familyId = familyId,
                dobEpochMs = now - (ageYears.coerceAtLeast(0) * 365L * 86_400_000L),
                syncStatus = "PENDING_SYNC",
                createdAtEpochMs = now
            )
            repository.registerNewChild(newChild, weightKg, heightCm)
            repository.enqueueSync("CHILD", newChild.id, "UPSERT", "Enrolled child: $name ($ageYears y)")
            selectChild(newChild)
            _uiState.update {
                it.copy(
                    isAddChildDialogOpen = false,
                    duplicateChildWarning = null,
                    toastMessage = "✓ $name was successfully enrolled in Anganwadi!"
                )
            }
        }
    }

    fun setAttendanceDialogOpen(open: Boolean) {
        _uiState.update { it.copy(isAttendanceDialogOpen = open) }
    }

    fun toggleAttendance(childId: String) {
        val currentMap = _uiState.value.attendanceMap.toMutableMap()
        val currentVal = currentMap[childId] ?: true
        currentMap[childId] = !currentVal
        _uiState.update { it.copy(attendanceMap = currentMap) }
    }

    fun markAllPresent() {
        val allMap = _uiState.value.children.associate { it.id to true }
        _uiState.update { it.copy(attendanceMap = allMap) }
    }

    fun setEvaluatorTourOpen(open: Boolean) {
        _uiState.update { it.copy(isEvaluatorTourOpen = open, evaluatorTourStep = 1) }
    }

    fun setEvaluatorTourStep(step: Int) {
        _uiState.update { it.copy(evaluatorTourStep = step.coerceIn(1, 6)) }
    }

    fun setPoshanCsvDialogOpen(open: Boolean) {
        _uiState.update { it.copy(isPoshanCsvDialogOpen = open) }
    }

    fun copyPoshanCsvToClipboard(context: android.content.Context, csvContent: String) {
        val clipboard = context.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
        val clip = android.content.ClipData.newPlainText("Poshan Tracker CSV", csvContent)
        clipboard.setPrimaryClip(clip)
        _uiState.update { it.copy(toastMessage = "✓ Poshan Tracker CSV copied to clipboard!") }
    }

    // --- Age Category & Search Filters ---
    fun setAgeCategoryFilter(cat: AgeCategory?) {
        _uiState.update { it.copy(selectedAgeCategoryFilter = cat) }
    }

    fun setChildrenSearchQuery(query: String) {
        _uiState.update { it.copy(childrenSearchQuery = query) }
    }

    // --- Maternal: Pregnant & Postnatal ---
    fun selectPregnantWoman(woman: PregnantWomanEntity?) {
        _uiState.update { it.copy(selectedPregnantWoman = woman) }
    }

    fun selectPostnatalWoman(woman: PostnatalWomanEntity?) {
        _uiState.update { it.copy(selectedPostnatalWoman = woman) }
    }

    fun savePregnantWoman(woman: PregnantWomanEntity) {
        viewModelScope.launch {
            repository.upsertPregnantWoman(woman)
            _uiState.update { it.copy(toastMessage = "✓ Maternal ANC record saved for ${woman.name}") }
        }
    }

    fun savePostnatalWoman(woman: PostnatalWomanEntity) {
        viewModelScope.launch {
            repository.upsertPostnatalWoman(woman)
            _uiState.update { it.copy(toastMessage = "✓ Postnatal PNC record saved for ${woman.name}") }
        }
    }

    // --- Family Profile & Medical History ---
    fun openFamilyProfile(familyId: String) {
        viewModelScope.launch {
            val existing = repository.getFamilyById(familyId) ?: FamilyProfileEntity(
                familyId = familyId,
                headOfFamily = "Head of Family",
                familyType = "NUCLEAR",
                totalMembers = 4,
                siblingsCount = 1,
                childrenCount = 1,
                primaryCaregiver = "Mother",
                guardianPhone = "9848000000",
                villageWard = "Bachupally Ward-1",
                householdNotes = "Standard household"
            )
            _uiState.update { it.copy(selectedFamilyProfile = existing, isFamilyProfileDialogOpen = true) }
        }
    }

    fun closeFamilyProfileDialog() {
        _uiState.update { it.copy(isFamilyProfileDialogOpen = false) }
    }

    fun saveFamilyProfile(family: FamilyProfileEntity) {
        viewModelScope.launch {
            val attentionNeeded = family.hasDiabetes || family.hasHypertension || family.hasCardiovascular || family.hasHereditary || family.hasCongenital
            val reason = if (attentionNeeded && family.attentionReason.isBlank()) {
                "Documented family medical history — schedule periodic follow-up & consultation."
            } else family.attentionReason
            val updated = family.copy(requiresAttentionFlag = attentionNeeded, attentionReason = reason)
            repository.upsertFamily(updated)
            _uiState.update { it.copy(selectedFamilyProfile = updated, isFamilyProfileDialogOpen = false, toastMessage = "✓ Family profile ${family.familyId} saved") }
        }
    }

    // --- Child Health Observation Checklist & Referral ---
    fun openHealthChecklist(child: ChildEntity?) {
        _uiState.update {
            it.copy(
                healthChecklistTargetChild = child ?: it.selectedChild ?: it.children.firstOrNull(),
                isHealthChecklistDialogOpen = true
            )
        }
    }

    fun closeHealthChecklist() {
        _uiState.update { it.copy(isHealthChecklistDialogOpen = false) }
    }

    fun openHealthGallery(child: ChildEntity? = null) {
        _uiState.update {
            it.copy(
                healthGalleryTargetChild = child ?: it.selectedChild ?: it.children.firstOrNull(),
                isHealthGalleryOpen = true
            )
        }
    }

    fun closeHealthGallery() {
        _uiState.update { it.copy(isHealthGalleryOpen = false) }
    }

    fun saveHealthChecklist(checklist: HealthChecklistEntity) {
        viewModelScope.launch {
            repository.saveHealthChecklist(checklist)
            val toast = if (checklist.outcome == com.balamitra.core.model.HealthScreeningOutcome.MEDICAL_EVALUATION_RECOMMENDED) {
                "✓ Doctor Visit Suggested! PHC/RBSK referral saved for ${checklist.childName}."
            } else {
                "✓ Health screening saved (${checklist.outcome.name.replace('_', ' ')})"
            }
            _uiState.update {
                it.copy(
                    isHealthChecklistDialogOpen = false,
                    toastMessage = toast
                )
            }
        }
    }

    fun updateChecklistReferralStatus(id: Long, status: String, comments: String) {
        viewModelScope.launch {
            repository.updateChecklistReferralStatus(id, status, comments)
            _uiState.update { it.copy(toastMessage = "✓ Referral status updated to $status") }
        }
    }

    // --- Facial Recognition Attendance & Biometric Consent ---
    fun enrollChildFace(child: ChildEntity, bitmap: android.graphics.Bitmap, guardianName: String) {
        viewModelScope.launch {
            val vectors = FaceRecognitionEngine.extractFaceVectorsFromBitmap(bitmap, maxFaces = 1)
            val vec = vectors.firstOrNull() ?: return@launch
            val encrypted = FaceRecognitionEngine.encryptTemplate(vec)
            repository.enrollFaceTemplate(
                FaceTemplateEntity(
                    childId = child.id,
                    childName = child.name,
                    encryptedTemplate = encrypted,
                    consentGranted = true,
                    guardianName = guardianName.ifBlank { child.motherName }
                )
            )
            _uiState.update { it.copy(toastMessage = "✓ Encrypted facial template enrolled for ${child.name} (consent logged)") }
        }
    }

    fun withdrawFaceConsentAndDelete(childId: String, childName: String) {
        viewModelScope.launch {
            repository.deleteFaceTemplate(childId)
            _uiState.update { it.copy(toastMessage = "✓ Consent withdrawn & biometric template deleted for $childName") }
        }
    }

    fun runFacialAttendanceRecognition(bitmap: android.graphics.Bitmap) {
        viewModelScope.launch {
            val templates = repository.getAllFaceTemplatesSync()
            val outcomes = FaceRecognitionEngine.matchFaces(bitmap, templates)
            var newlyMarked = 0
            var duplicatesSkipped = 0
            outcomes.forEach { outcome ->
                if (outcome.status == MatchStatus.MATCHED && outcome.matchedTemplate != null) {
                    val marked = repository.markAttendanceSafely(
                        childId = outcome.matchedTemplate.childId,
                        childName = outcome.matchedTemplate.childName,
                        isPresent = true,
                        method = "FACIAL",
                        confidence = outcome.confidence,
                        role = _uiState.value.userRole.id,
                        allowOverwrite = false
                    )
                    if (marked) {
                        newlyMarked++
                        val map = _uiState.value.attendanceMap.toMutableMap()
                        map[outcome.matchedTemplate.childId] = true
                        _uiState.update { it.copy(attendanceMap = map) }
                    } else {
                        duplicatesSkipped++
                    }
                }
            }
            _uiState.update {
                it.copy(
                    lastFaceMatchOutcomes = outcomes,
                    toastMessage = "Face scan: $newlyMarked marked present, $duplicatesSkipped already marked today"
                )
            }
        }
    }

    fun markPersistedAttendance(child: ChildEntity, isPresent: Boolean, method: String = "MANUAL") {
        viewModelScope.launch {
            repository.markAttendanceSafely(
                childId = child.id,
                childName = child.name,
                isPresent = isPresent,
                method = method,
                confidence = 1.0f,
                role = _uiState.value.userRole.id,
                allowOverwrite = true
            )
            val map = _uiState.value.attendanceMap.toMutableMap()
            map[child.id] = isPresent
            _uiState.update { it.copy(attendanceMap = map) }
        }
    }

    // --- Universal Voice Assistant ---
    fun setUniversalVoiceOpen(open: Boolean) {
        _uiState.update { it.copy(isUniversalVoiceOpen = open, pendingVoiceConfirmation = null) }
    }

    fun updateUniversalVoiceTranscript(text: String) {
        _uiState.update { it.copy(universalVoiceTranscript = text) }
    }

    fun processUniversalVoiceCommand(utterance: String) {
        val s = _uiState.value
        val result = UniversalVoiceRouter.route(
            utterance = utterance,
            lang = s.currentLanguage,
            children = s.children,
            pregnantWomen = s.pregnantWomen,
            postnatalWomen = s.postnatalWomen
        )
        // The pre-primary teacher has no access to maternal records; voice must not open them either.
        val maternalTarget = result is VoiceCommandResult.OpenPregnant || result is VoiceCommandResult.OpenPostnatal ||
            (result is VoiceCommandResult.Navigate && result.destination == "MATERNAL")
        if (s.userRole == UserRole.PRE_PRIMARY_TEACHER && maternalTarget) {
            val msg = when (s.currentLanguage) {
                Language.TELUGU -> "గర్భిణీ, బాలింతల రికార్డులు అంగన్‌వాడీ కార్యకర్తకు మాత్రమే."
                Language.HINDI -> "गर्भवती और धात्री महिलाओं के रिकॉर्ड केवल आंगनवाड़ी कार्यकर्ता के लिए हैं।"
                Language.KANNADA -> "ಗರ್ಭಿಣಿ ಮತ್ತು ಬಾಣಂತಿಯರ ದಾಖಲೆಗಳು ಅಂಗನವಾಡಿ ಕಾರ್ಯಕರ್ತೆಗೆ ಮಾತ್ರ."
                Language.MARATHI -> "गरोदर व स्तनदा मातांच्या नोंदी फक्त अंगणवाडी सेविकेसाठी आहेत."
                else -> "Pregnancy and mother records are only for the Anganwadi worker."
            }
            _uiState.update { it.copy(universalVoiceReply = msg, toastMessage = msg) }
            return
        }
        when (result) {
            is VoiceCommandResult.OpenChild -> {
                selectChild(result.child)
                _uiState.update {
                    it.copy(
                        activeTab = AppTab.CHILDREN,
                        universalVoiceReply = result.spokenReply,
                        isUniversalVoiceOpen = false
                    )
                }
            }
            is VoiceCommandResult.OpenPregnant -> {
                _uiState.update {
                    it.copy(
                        activeTab = AppTab.MATERNAL,
                        selectedPregnantWoman = result.woman,
                        universalVoiceReply = result.spokenReply,
                        isUniversalVoiceOpen = false
                    )
                }
            }
            is VoiceCommandResult.OpenPostnatal -> {
                _uiState.update {
                    it.copy(
                        activeTab = AppTab.MATERNAL,
                        selectedPostnatalWoman = result.woman,
                        universalVoiceReply = result.spokenReply,
                        isUniversalVoiceOpen = false
                    )
                }
            }
            is VoiceCommandResult.Navigate -> {
                val targetTab = when (result.destination) {
                    "MATERNAL" -> AppTab.MATERNAL
                    "CLASSROOM" -> AppTab.CLASSROOM
                    "CHILDREN" -> AppTab.CHILDREN
                    "OBSERVE" -> AppTab.OBSERVE
                    "INSIGHTS" -> AppTab.INSIGHTS
                    else -> AppTab.TODAY
                }
                _uiState.update {
                    it.copy(
                        activeTab = targetTab,
                        isAttendanceDialogOpen = result.destination == "ATTENDANCE",
                        universalVoiceReply = result.spokenReply,
                        isUniversalVoiceOpen = false
                    )
                }
            }
            is VoiceCommandResult.SearchQuery -> {
                _uiState.update {
                    it.copy(
                        activeTab = AppTab.CHILDREN,
                        selectedChild = null,
                        childrenSearchQuery = result.query,
                        universalVoiceReply = result.spokenReply,
                        isUniversalVoiceOpen = false
                    )
                }
            }
            is VoiceCommandResult.FilterAge -> {
                _uiState.update {
                    it.copy(
                        activeTab = AppTab.CHILDREN,
                        selectedChild = null,
                        selectedAgeCategoryFilter = result.category,
                        universalVoiceReply = result.spokenReply,
                        isUniversalVoiceOpen = false
                    )
                }
            }
            is VoiceCommandResult.OpenHealthChecklist -> {
                _uiState.update {
                    it.copy(
                        healthChecklistTargetChild = result.child ?: it.selectedChild ?: it.children.firstOrNull(),
                        isHealthChecklistDialogOpen = true,
                        universalVoiceReply = result.spokenReply,
                        isUniversalVoiceOpen = false
                    )
                }
            }
            is VoiceCommandResult.OpenHealthGallery -> {
                _uiState.update {
                    it.copy(
                        healthGalleryTargetChild = result.child ?: it.selectedChild ?: it.children.firstOrNull(),
                        isHealthGalleryOpen = true,
                        universalVoiceReply = result.spokenReply,
                        isUniversalVoiceOpen = false
                    )
                }
            }
            is VoiceCommandResult.DailySummary -> {
                val summary = generateDailyWorkSummaryText()
                _uiState.update {
                    it.copy(
                        dailySummaryText = summary,
                        isDailySummaryDialogOpen = true,
                        universalVoiceReply = result.spokenReply,
                        isUniversalVoiceOpen = false
                    )
                }
            }
            is VoiceCommandResult.ExportPoshanReport -> {
                _uiState.update {
                    it.copy(
                        activeTab = AppTab.INSIGHTS,
                        isPoshanCsvDialogOpen = true,
                        universalVoiceReply = result.spokenReply,
                        isUniversalVoiceOpen = false
                    )
                }
            }
            is VoiceCommandResult.MarkAttendanceConfirm -> {
                _uiState.update {
                    it.copy(
                        pendingVoiceConfirmation = result,
                        universalVoiceReply = result.spokenReply
                    )
                }
            }
            is VoiceCommandResult.VoiceDataEntryDraft -> {
                viewModelScope.launch {
                    val (draft, metrics) = repository.llmEngine.extractStructuredObservation(result.utterance, s.currentLanguage.code)
                    _uiState.update {
                        it.copy(
                            structuredDraft = draft,
                            benchmarkMetrics = metrics,
                            voiceTranscript = result.utterance,
                            isDirectVoiceSavePromptOpen = true,
                            isVoiceConfirmationOpen = false,
                            universalVoiceReply = result.spokenReply,
                            isUniversalVoiceOpen = false
                        )
                    }
                }
            }
        }
    }

    fun confirmPendingVoiceAction() {
        val pending = _uiState.value.pendingVoiceConfirmation ?: return
        if (pending is VoiceCommandResult.MarkAttendanceConfirm) {
            markPersistedAttendance(pending.child, pending.isPresent, "VOICE")
            _uiState.update {
                it.copy(
                    pendingVoiceConfirmation = null,
                    isUniversalVoiceOpen = false,
                    toastMessage = "✓ Marked ${pending.child.name} as ${if (pending.isPresent) "Present" else "Absent"}"
                )
            }
        }
    }

    fun closeDailySummaryDialog() {
        _uiState.update { it.copy(isDailySummaryDialogOpen = false) }
    }

    // --- Offline Sync & Network Toggle ---
    fun toggleNetworkConnectivityAndSync(online: Boolean) {
        _uiState.update { it.copy(isNetworkConnected = online, isOfflineProofActive = !online) }
        if (online) {
            triggerOfflineSync()
        }
    }

    fun triggerOfflineSync() {
        viewModelScope.launch {
            val count = repository.synchronizePendingRecords()
            _uiState.update {
                it.copy(
                    toastMessage = if (count > 0) "✓ Synchronized $count offline records cleanly" else "✓ All records up to date"
                )
            }
        }
    }

    // --- Automated Daily Work Summary & Monthly Report CSV ---
    fun generateDailyWorkSummaryText(): String {
        val s = _uiState.value
        val totalKids = s.children.size
        val presentKids = s.attendanceMap.values.count { it }.coerceAtLeast(s.todayAttendanceRecords.count { it.isPresent })
        val highRiskPreg = s.pregnantWomen.count { it.isHighRisk }
        val pendingRefs = s.healthChecklists.count { it.referralStatus == "PENDING_PHC" }
        return buildString {
            append("BALAMITRA DAILY WORK SUMMARY\n")
            append("Centre: ${s.currentWorker.centerName} (${s.currentWorker.centerCode})\n")
            append("• Attendance: $presentKids / $totalKids children present today\n")
            append("• Maternal Care: ${s.pregnantWomen.size} pregnant ($highRiskPreg high-risk), ${s.postnatalWomen.size} postnatal\n")
            append("• Health Screenings: ${s.healthChecklists.size} completed ($pendingRefs referrals pending)\n")
            append("• Offline Sync Queue: ${s.pendingSyncCount} records pending sync")
        }
    }

    fun generateMonthlyReportCsv(): String {
        val s = _uiState.value
        val sb = StringBuilder()
        sb.append("Record_Type,ID,Name,Age_Category,Family_ID,Status_Or_Outcome,Sync_Status\n")
        s.children.forEach { c ->
            val cat = AgeCategory.fromDob(c.effectiveDobEpochMs()).name
            sb.append("Child,${c.enrollmentId},\"${c.name}\",$cat,${c.familyId},Active,${c.syncStatus}\n")
        }
        s.pregnantWomen.forEach { p ->
            sb.append("Pregnant,${p.id},\"${p.name}\",Trimester_${p.trimester},${p.familyId},${if (p.isHighRisk) "HighRisk" else "Normal"},${p.syncStatus}\n")
        }
        s.postnatalWomen.forEach { p ->
            sb.append("Postnatal,${p.id},\"${p.name}\",PNC_${p.pncVisitsCompleted},${p.familyId},${p.newbornName},${p.syncStatus}\n")
        }
        s.healthChecklists.forEach { h ->
            sb.append("HealthCheck,${h.id},\"${h.childName}\",Screening,N/A,${h.outcome.name},${h.syncStatus}\n")
        }
        return sb.toString()
    }

    private fun refreshCentreInsights() {
        viewModelScope.launch {
            val insights = repository.getCentreInsights()
            _uiState.update { it.copy(centreInsights = insights) }
        }
    }
}

class BalamitraViewModelFactory(private val repository: ChildRepository) : ViewModelProvider.Factory {
    override fun <T : ViewModel> create(modelClass: Class<T>): T {
        if (modelClass.isAssignableFrom(BalamitraViewModel::class.java)) {
            @Suppress("UNCHECKED_CAST")
            return BalamitraViewModel(repository) as T
        }
        throw IllegalArgumentException("Unknown ViewModel class")
    }
}
