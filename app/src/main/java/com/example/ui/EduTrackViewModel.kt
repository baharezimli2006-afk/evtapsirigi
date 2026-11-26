package com.example.ui

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.demo.DemoDataProvider
import com.example.data.firebase.EduTrackRepository
import com.example.data.model.Assignment
import com.example.data.model.AssignmentType
import com.example.data.model.AttemptStatus
import com.example.data.model.Classroom
import com.example.data.model.Lesson
import com.example.data.model.NotificationItem
import com.example.data.model.Quiz
import com.example.data.model.QuizAnswerKeyItem
import com.example.data.model.QuizAttempt
import com.example.data.model.QuizKey
import com.example.data.model.QuizQuestion
import com.example.data.model.ShowResultsMode
import com.example.data.model.StudentAnalyticsSummary
import com.example.data.model.StudentAnswerItem
import com.example.data.model.Submission
import com.example.data.model.SubmissionStatus
import com.example.data.model.TopicPerformance
import com.example.data.model.UiState
import com.example.data.model.UserProfile
import com.example.data.model.UserRole
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

@OptIn(ExperimentalCoroutinesApi::class)
class EduTrackViewModel(
    private val repository: EduTrackRepository?,
    private val currentUserId: String,
    val isDemoMode: Boolean = false,
    initialDemoRole: UserRole = UserRole.TEACHER
) : ViewModel() {

    private val _demoRole = MutableStateFlow(initialDemoRole)
    val demoRole: StateFlow<UserRole> = _demoRole.asStateFlow()

    private val _demoClassrooms = MutableStateFlow(listOf(DemoDataProvider.sampleClassroom))
    private val _demoLessons = MutableStateFlow(DemoDataProvider.sampleLessons)
    private val _demoAssignments = MutableStateFlow(DemoDataProvider.sampleAssignments)
    private val _demoSubmissions = MutableStateFlow(DemoDataProvider.sampleSubmissions)
    private val _demoQuizzes = MutableStateFlow(listOf(DemoDataProvider.sampleQuiz))
    private val _demoQuizKeys = MutableStateFlow(mapOf(DemoDataProvider.sampleQuiz.id to DemoDataProvider.sampleQuizKey))
    private val _demoAttempts = MutableStateFlow(DemoDataProvider.sampleAttempts)
    private val _demoNotifications = MutableStateFlow(DemoDataProvider.sampleNotifications)
    private val _demoDarkTheme = MutableStateFlow(false)

    private fun resolveActiveProfile(): UserProfile? {
        val fromFlow = (userProfile.value as? UiState.Success)?.data
        if (fromFlow != null) return fromFlow
        if (!isDemoMode) return null
        return when (_demoRole.value) {
            UserRole.TEACHER -> DemoDataProvider.teacherProfile
            UserRole.STUDENT -> DemoDataProvider.studentProfile
            UserRole.PARENT -> DemoDataProvider.parentProfile
        }
    }

    private val _isBusy = MutableStateFlow(false)
    val isBusy: StateFlow<Boolean> = _isBusy.asStateFlow()

    private val _actionMessage = MutableStateFlow<String?>(null)
    val actionMessage: StateFlow<String?> = _actionMessage.asStateFlow()

    private val _errorMessage = MutableStateFlow<String?>(null)
    val errorMessage: StateFlow<String?> = _errorMessage.asStateFlow()

    private fun <T> Flow<T>.toUiState(defaultError: String): StateFlow<UiState<T>> =
        this.map<T, UiState<T>> { UiState.Success(it) }
            .catch { error ->
                val firestoreError = generateSequence(error) { it.cause }
                    .filterIsInstance<FirebaseFirestoreException>()
                    .firstOrNull()
                if (firestoreError == null && error is CancellationException) throw error
                val rootError = firestoreError ?: error
                Log.w(TAG, defaultError, rootError)
                emit(UiState.Error(rootError.localizedMessage ?: defaultError))
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
                initialValue = UiState.Loading
            )

    val userProfile: StateFlow<UiState<UserProfile?>> = if (isDemoMode || repository == null) {
        _demoRole.flatMapLatest { role ->
            _demoDarkTheme.map { dark ->
                val base = when (role) {
                    UserRole.TEACHER -> DemoDataProvider.teacherProfile
                    UserRole.STUDENT -> DemoDataProvider.studentProfile
                    UserRole.PARENT -> DemoDataProvider.parentProfile
                }
                base.copy(darkModeEnabled = dark)
            }
        }.toUiState("Profil yüklənmədi")
    } else {
        repository.observeUserProfile(currentUserId).toUiState("Profil yüklənmədi")
    }

    val classrooms: StateFlow<UiState<List<Classroom>>> = if (isDemoMode || repository == null) {
        _demoClassrooms.toUiState("Siniflər yüklənmədi")
    } else {
        repository.observeClassrooms(currentUserId).toUiState("Siniflər yüklənmədi")
    }

    val lessons: StateFlow<UiState<List<Lesson>>> = if (isDemoMode || repository == null) {
        _demoLessons.toUiState("Dərslər yüklənmədi")
    } else {
        repository.observeLessons(currentUserId).toUiState("Dərslər yüklənmədi")
    }

    val assignments: StateFlow<UiState<List<Assignment>>> = if (isDemoMode || repository == null) {
        _demoAssignments.toUiState("Tapşırıqlar yüklənmədi")
    } else {
        repository.observeAssignments(currentUserId).toUiState("Tapşırıqlar yüklənmədi")
    }

    val submissions: StateFlow<UiState<List<Submission>>> = if (isDemoMode || repository == null) {
        _demoRole.flatMapLatest { role ->
            _demoSubmissions.map { list ->
                when (role) {
                    UserRole.TEACHER -> list
                    UserRole.STUDENT -> list.filter { it.studentId == DemoDataProvider.DEMO_STUDENT_1 }
                    UserRole.PARENT -> list.filter { DemoDataProvider.DEMO_PARENT_ID in it.parentIds }
                }
            }
        }.toUiState("Təqdimatlar yüklənmədi")
    } else {
        userProfile.flatMapLatest { state ->
            val profile = (state as? UiState.Success)?.data
            if (profile == null) {
                flowOf(emptyList())
            } else {
                when (profile.roleEnum()) {
                    UserRole.TEACHER -> repository.observeSubmissionsForTeacher(currentUserId)
                    UserRole.STUDENT -> repository.observeSubmissionsForStudent(currentUserId)
                    UserRole.PARENT -> repository.observeSubmissionsForParent(currentUserId)
                }
            }
        }.toUiState("Təqdimatlar yüklənmədi")
    }

    val quizzes: StateFlow<UiState<List<Quiz>>> = if (isDemoMode || repository == null) {
        _demoQuizzes.toUiState("Testlər yüklənmədi")
    } else {
        repository.observeQuizzes(currentUserId).toUiState("Testlər yüklənmədi")
    }

    val quizAttempts: StateFlow<UiState<List<QuizAttempt>>> = if (isDemoMode || repository == null) {
        _demoRole.flatMapLatest { role ->
            _demoAttempts.map { list ->
                when (role) {
                    UserRole.TEACHER -> list
                    UserRole.STUDENT -> list.filter { it.studentId == DemoDataProvider.DEMO_STUDENT_1 }
                    UserRole.PARENT -> list.filter { DemoDataProvider.DEMO_PARENT_ID in it.parentIds }
                }
            }
        }.toUiState("Test nəticələri yüklənmədi")
    } else {
        userProfile.flatMapLatest { state ->
            val profile = (state as? UiState.Success)?.data
            if (profile == null) {
                flowOf(emptyList())
            } else {
                when (profile.roleEnum()) {
                    UserRole.TEACHER -> repository.observeQuizAttemptsForTeacher(currentUserId)
                    UserRole.STUDENT -> repository.observeQuizAttemptsForStudent(currentUserId)
                    UserRole.PARENT -> repository.observeQuizAttemptsForParent(currentUserId)
                }
            }
        }.toUiState("Test nəticələri yüklənmədi")
    }

    val notifications: StateFlow<UiState<List<NotificationItem>>> = if (isDemoMode || repository == null) {
        _demoNotifications.toUiState("Bildirişlər yüklənmədi")
    } else {
        repository.observeNotifications(currentUserId).toUiState("Bildirişlər yüklənmədi")
    }

    fun switchDemoRole(role: UserRole) {
        if (isDemoMode) {
            _demoRole.value = role
        }
    }

    fun clearFeedback() {
        _actionMessage.value = null
        _errorMessage.value = null
    }

    private fun runMutation(successMessage: String? = null, block: suspend () -> Result<Any?>) {
        viewModelScope.launch {
            _isBusy.value = true
            _errorMessage.value = null
            val result = block()
            _isBusy.value = false
            result.onSuccess {
                if (successMessage != null) _actionMessage.value = successMessage
            }.onFailure { err ->
                _errorMessage.value = err.localizedMessage ?: "Əməliyyat zamanı xəta baş verdi."
            }
        }
    }

    // --- PROFILE ---

    fun registerProfile(
        fullName: String,
        role: UserRole,
        teacherCode: String?,
        subject: String?,
        gradeLevel: String?,
        parentChildLinkCode: String?
    ) {
        if (isDemoMode || repository == null) return
        runMutation("Profiliniz uğurla yaradıldı!") {
            repository.registerUserProfile(fullName, role, teacherCode, subject, gradeLevel, parentChildLinkCode)
        }
    }

    fun linkParentToStudent(linkCode: String) {
        if (isDemoMode || repository == null) return
        viewModelScope.launch {
            _isBusy.value = true
            val res = repository.linkParentToStudent(linkCode)
            _isBusy.value = false
            res.onSuccess { studentName ->
                _actionMessage.value = "$studentName hesabınıza uğurla bağlandı."
            }.onFailure { err ->
                _errorMessage.value = err.localizedMessage ?: "Bağlantı zamanı xəta baş verdi."
            }
        }
    }

    fun updateProfile(
        fullName: String,
        subject: String?,
        gradeLevel: String?,
        notificationsEnabled: Boolean,
        darkModeEnabled: Boolean
    ) {
        if (isDemoMode || repository == null) {
            _demoDarkTheme.value = darkModeEnabled
            _actionMessage.value = "Nümunə parametrləri yeniləndi."
            return
        }
        runMutation("Profil məlumatları yeniləndi.") {
            repository.updateUserProfile(fullName, subject, gradeLevel, notificationsEnabled, darkModeEnabled)
        }
    }

    // --- CLASSROOMS & LESSONS ---

    fun createClassroom(name: String, gradeLevel: String, subject: String) {
        val teacherName = (userProfile.value as? UiState.Success)?.data?.fullName ?: "Müəllim"
        if (isDemoMode || repository == null) {
            val newCls = Classroom(
                id = "demo_cls_${System.currentTimeMillis()}",
                name = name.trim(),
                gradeLevel = gradeLevel.trim(),
                subject = subject.trim(),
                joinCode = "DM${(1000..9999).random()}",
                teacherId = DemoDataProvider.DEMO_TEACHER_ID,
                teacherName = teacherName,
                memberUids = listOf(DemoDataProvider.DEMO_TEACHER_ID)
            )
            _demoClassrooms.value = listOf(newCls) + _demoClassrooms.value
            _actionMessage.value = "Nümunə sinif '${newCls.name}' yaradıldı."
            return
        }
        runMutation("Sinif yaradıldı! Qoşulma kodunu şagirdlərlə paylaşa bilərsiniz.") {
            repository.createClassroom(name, gradeLevel, subject, teacherName)
        }
    }

    fun joinClassroom(joinCode: String) {
        val profile = (userProfile.value as? UiState.Success)?.data ?: return
        if (isDemoMode || repository == null) {
            _actionMessage.value = "Nümunə rejimində şagird artıq 8A sinfinə qoşulub."
            return
        }
        viewModelScope.launch {
            _isBusy.value = true
            val res = repository.joinClassroomByCode(joinCode, profile.fullName, profile.studentLinkCode)
            _isBusy.value = false
            res.onSuccess { clsLabel ->
                _actionMessage.value = "$clsLabel sinfinə uğurla qoşuldunuz!"
            }.onFailure { err ->
                _errorMessage.value = err.localizedMessage ?: "Sinifə qoşulmaq alınmadı."
            }
        }
    }

    fun addStudentToClassroom(classroom: Classroom, studentLinkCode: String) {
        if (isDemoMode || repository == null) {
            _actionMessage.value = "Nümunə rejimində sinif siyahısı hazırdır."
            return
        }
        viewModelScope.launch {
            _isBusy.value = true
            val res = repository.addStudentToClassroomByLinkCode(classroom, studentLinkCode)
            _isBusy.value = false
            res.onSuccess { studentName ->
                _actionMessage.value = "$studentName sinfə əlavə edildi."
            }.onFailure { err ->
                _errorMessage.value = err.localizedMessage ?: "Şagird əlavə edilmədi."
            }
        }
    }

    fun logLesson(classroom: Classroom, title: String, topic: String, notes: String) {
        if (isDemoMode || repository == null) {
            val nextNum = classroom.lessonCount + 1L
            val newLesson = Lesson(
                id = "demo_lsn_$nextNum",
                classId = classroom.id,
                className = classroom.name,
                subject = classroom.subject,
                teacherId = classroom.teacherId,
                lessonNumber = nextNum,
                title = title.trim(),
                topic = topic.trim(),
                notes = notes.trim()
            )
            _demoLessons.value = listOf(newLesson) + _demoLessons.value
            _demoClassrooms.value = _demoClassrooms.value.map {
                if (it.id == classroom.id) it.copy(lessonCount = nextNum) else it
            }
            _actionMessage.value = if (nextNum % 5L == 0L) {
                "$nextNum-ci dərs qeyd edildi! 5 dərs tamamlandığı üçün Mövzu Təkrarı Testi açıldı."
            } else {
                "$nextNum-ci dərs qeyd edildi."
            }
            return
        }
        viewModelScope.launch {
            _isBusy.value = true
            val res = repository.logLesson(classroom, title, topic, notes)
            _isBusy.value = false
            res.onSuccess { lesson ->
                _actionMessage.value = if (lesson.lessonNumber % 5L == 0L) {
                    "${lesson.lessonNumber}-ci dərs qeyd edildi! 5 dərs tamamlandı — indi təkrar testi yarada bilərsiniz."
                } else {
                    "${lesson.lessonNumber}-ci dərs qeyd edildi."
                }
            }.onFailure { err ->
                _errorMessage.value = err.localizedMessage ?: "Dərs qeyd edilmədi."
            }
        }
    }

    // --- ASSIGNMENTS & SUBMISSIONS ---

    fun createAssignments(
        selectedClassrooms: List<Classroom>,
        title: String,
        subject: String,
        topic: String,
        description: String,
        assignmentType: AssignmentType,
        dueAtMillis: Long,
        maxScore: Long,
        rubric: String,
        allowLateSubmission: Boolean,
        attachmentName: String?,
        attachmentSummary: String?
    ) {
        val teacherName = (userProfile.value as? UiState.Success)?.data?.fullName ?: "Müəllim"
        if (isDemoMode || repository == null) {
            val newItems = selectedClassrooms.map { cls ->
                Assignment(
                    id = "demo_asg_${System.currentTimeMillis()}_${cls.id}",
                    title = title.trim(),
                    subject = subject.ifBlank { cls.subject },
                    classId = cls.id,
                    className = cls.name,
                    topic = topic.ifBlank { "Ümumi mövzu" },
                    description = description.trim(),
                    assignmentType = assignmentType.name,
                    dueAtMillis = dueAtMillis,
                    maxScore = maxScore,
                    rubric = rubric.trim(),
                    allowLateSubmission = allowLateSubmission,
                    attachmentName = attachmentName,
                    attachmentSummary = attachmentSummary,
                    teacherId = DemoDataProvider.DEMO_TEACHER_ID,
                    teacherName = teacherName,
                    memberUids = cls.memberUids
                )
            }
            _demoAssignments.value = newItems + _demoAssignments.value
            _actionMessage.value = "Tapşırıq ${selectedClassrooms.size} sinifə göndərildi."
            return
        }
        runMutation("Tapşırıq seçilmiş siniflərə göndərildi!") {
            repository.createAssignmentForClassrooms(
                selectedClassrooms, title, subject, topic, description,
                assignmentType, dueAtMillis, maxScore, rubric,
                allowLateSubmission, attachmentName, attachmentSummary, teacherName
            )
        }
    }

    fun submitAssignment(
        assignment: Assignment,
        textAnswer: String,
        attachmentName: String?,
        attachmentMimeType: String?,
        attachmentSizeBytes: Long?,
        attachmentPreview: String?,
        existingSubmission: Submission?
    ) {
        val profile = (userProfile.value as? UiState.Success)?.data ?: return

        if (isDemoMode || repository == null) {
            val now = System.currentTimeMillis()
            val isLate = now > assignment.dueAtMillis
            val sub = Submission(
                id = existingSubmission?.id ?: "demo_sub_${assignment.id}_${profile.userId}",
                assignmentId = assignment.id,
                assignmentTitle = assignment.title,
                subject = assignment.subject,
                classId = assignment.classId,
                className = assignment.className,
                teacherId = assignment.teacherId,
                studentId = profile.userId,
                studentName = profile.fullName,
                parentIds = listOf(DemoDataProvider.DEMO_PARENT_ID),
                textAnswer = textAnswer,
                attachmentName = attachmentName,
                attachmentMimeType = attachmentMimeType,
                attachmentSizeBytes = attachmentSizeBytes,
                attachmentPreview = attachmentPreview,
                status = if (existingSubmission != null) SubmissionStatus.RESUBMITTED.name else SubmissionStatus.SUBMITTED.name,
                late = isLate,
                maxScore = assignment.maxScore,
                revisionHistory = (existingSubmission?.revisionHistory ?: emptyList()) +
                    if (existingSubmission != null) "Yenidən təqdim edildi" else "Təqdim edildi",
                submittedAtMillis = now
            )
            _demoSubmissions.value = listOf(sub) + _demoSubmissions.value.filterNot { it.id == sub.id }
            _actionMessage.value = "Tapşırıq uğurla təqdim edildi!"
            return
        }

        runMutation("Tapşırığınız uğurla göndərildi!") {
            repository.submitAssignment(
                assignment, profile.fullName, profile.studentLinkCode, emptyList(),
                textAnswer, attachmentName, attachmentMimeType, attachmentSizeBytes,
                attachmentPreview, existingSubmission
            )
        }
    }

    fun gradeSubmission(submission: Submission, score: Long?, feedback: String, returnForRevision: Boolean) {
        if (isDemoMode || repository == null) {
            val status = if (returnForRevision) SubmissionStatus.RETURNED else SubmissionStatus.GRADED
            val updated = submission.copy(
                score = score,
                feedback = feedback,
                status = status.name,
                revisionHistory = submission.revisionHistory + (if (returnForRevision) "Qaytarıldı: $feedback" else "Qiymət: $score/${submission.maxScore}"),
                gradedAtMillis = System.currentTimeMillis()
            )
            _demoSubmissions.value = _demoSubmissions.value.map { if (it.id == submission.id) updated else it }
            _actionMessage.value = if (returnForRevision) "Tapşırıq düzəliş üçün qaytarıldı." else "Qiymət qeydə alındı."
            return
        }
        runMutation(if (returnForRevision) "Tapşırıq şagirdə qaytarıldı." else "Qiymət və rəy təsdiqləndi!") {
            repository.gradeSubmission(submission, score, feedback, returnForRevision)
        }
    }

    // --- QUIZZES ---

    fun createQuiz(
        classroom: Classroom,
        title: String,
        lessonRange: String,
        timeLimitMinutes: Long,
        startAtMillis: Long,
        endAtMillis: Long,
        showResultsMode: ShowResultsMode,
        questionsWithKeys: List<Pair<QuizQuestion, QuizAnswerKeyItem>>
    ) {
        val teacherName = resolveActiveProfile()?.fullName ?: "Müəllim"
        if (isDemoMode || repository == null) {
            val newQuizId = "demo_qz_${System.currentTimeMillis()}"
            val newQuiz = Quiz(
                id = newQuizId,
                title = title.trim(),
                subject = classroom.subject,
                classId = classroom.id,
                className = classroom.name,
                teacherId = classroom.teacherId,
                teacherName = teacherName,
                lessonRange = lessonRange,
                timeLimitMinutes = timeLimitMinutes,
                maxScore = questionsWithKeys.sumOf { it.first.points },
                startAtMillis = startAtMillis,
                endAtMillis = endAtMillis,
                showResultsMode = showResultsMode.name,
                published = true,
                questions = questionsWithKeys.map { it.first },
                memberUids = classroom.memberUids
            )
            _demoQuizzes.value = listOf(newQuiz) + _demoQuizzes.value
            _demoQuizKeys.value = _demoQuizKeys.value + (
                newQuizId to QuizKey(
                    id = newQuizId,
                    quizId = newQuizId,
                    teacherId = classroom.teacherId,
                    answers = questionsWithKeys.map { it.second }
                )
            )
            _actionMessage.value = "Mövzu təkrarı testi aktivləşdirildi!"
            return
        }
        runMutation("Mövzu təkrarı testi yaradıldı və şagirdlərə göndərildi!") {
            repository.createQuizWithKeys(
                classroom, title, lessonRange, timeLimitMinutes,
                startAtMillis, endAtMillis, showResultsMode, questionsWithKeys, teacherName
            )
        }
    }

    fun submitQuiz(
        quiz: Quiz,
        draftAnswers: Map<String, StudentAnswerItem>,
        startedAtMillis: Long,
        existingAttempt: QuizAttempt?,
        onCompleted: (QuizAttempt) -> Unit
    ) {
        val profile = resolveActiveProfile() ?: return

        if (isDemoMode || repository == null) {
            val keyMap = (_demoQuizKeys.value[quiz.id]?.answers ?: emptyList()).associateBy { it.questionId }
            var autoScore = 0L
            var hasOpenEnded = false
            val topicEarned = mutableMapOf<String, Long>()
            val topicPossible = mutableMapOf<String, Long>()
            val graded = quiz.questions.map { q ->
                val ans = draftAnswers[q.id] ?: StudentAnswerItem(questionId = q.id, maxPoints = q.points)
                val key = keyMap[q.id]
                val topicName = q.topic.ifEmpty { quiz.subject }
                topicPossible[topicName] = (topicPossible[topicName] ?: 0L) + q.points
                val ok = when {
                    q.type == "OPEN_ENDED" -> {
                        hasOpenEnded = true
                        false
                    }
                    key == null -> false
                    q.type == "FILL_BLANK" -> ans.textAnswer.trim().equals(key.correctText.trim(), ignoreCase = true)
                    q.type == "MATCHING" -> key.matchingPairs.isNotEmpty() && key.matchingPairs.all { (l, r) ->
                        ans.matchingAnswers[l]?.trim() == r.trim()
                    }
                    else -> ans.selectedIndices.toSet() == key.correctIndices.toSet()
                }
                val pts = if (ok) q.points else 0L
                autoScore += pts
                topicEarned[topicName] = (topicEarned[topicName] ?: 0L) + pts
                ans.copy(earnedPoints = pts, maxPoints = q.points, correct = ok)
            }
            val topicScores = topicPossible.mapValues { (t, maxP) ->
                if (maxP <= 0L) 0L else ((topicEarned[t] ?: 0L) * 100L) / maxP
            }
            val pct = if (quiz.maxScore > 0L) (autoScore * 100L) / quiz.maxScore else 0L
            val attempt = QuizAttempt(
                id = "${quiz.id}_${profile.userId}",
                quizId = quiz.id,
                quizTitle = quiz.title,
                subject = quiz.subject,
                classId = quiz.classId,
                className = quiz.className,
                teacherId = quiz.teacherId,
                studentId = profile.userId,
                studentName = profile.fullName,
                parentIds = listOf(DemoDataProvider.DEMO_PARENT_ID),
                answers = graded,
                topicScores = topicScores,
                autoScore = autoScore,
                totalScore = autoScore,
                maxScore = quiz.maxScore,
                percentage = pct,
                status = if (hasOpenEnded) AttemptStatus.PENDING_OPEN_GRADE.name else AttemptStatus.AUTO_GRADED.name,
                attemptNumber = (existingAttempt?.attemptNumber ?: 0L) + 1L,
                startedAtMillis = startedAtMillis,
                submittedAtMillis = System.currentTimeMillis()
            )
            _demoAttempts.value = listOf(attempt) + _demoAttempts.value.filterNot { it.id == attempt.id }
            _demoQuizzes.value = _demoQuizzes.value.map {
                if (it.id == quiz.id) it.copy(allowedRetryStudentIds = it.allowedRetryStudentIds - profile.userId) else it
            }
            _actionMessage.value = "Test avtomatik yoxlanıldı: $autoScore/${quiz.maxScore} ($pct%)"
            onCompleted(attempt)
            return
        }

        viewModelScope.launch {
            _isBusy.value = true
            val res = repository.submitAndAutoGradeQuiz(
                quiz, profile.fullName, profile.studentLinkCode, emptyList(),
                draftAnswers, startedAtMillis, existingAttempt
            )
            _isBusy.value = false
            res.onSuccess { attempt ->
                _actionMessage.value = "Test göndərildi! Nəticə: ${attempt.totalScore}/${attempt.maxScore} (${attempt.percentage}%)"
                onCompleted(attempt)
            }.onFailure { err ->
                _errorMessage.value = err.localizedMessage ?: "Test təqdim edilərkən xəta baş verdi."
            }
        }
    }

    suspend fun loadQuizKeyIfAvailable(quizId: String): QuizKey? {
        if (isDemoMode || repository == null) return _demoQuizKeys.value[quizId]
        return repository.getQuizKeyForDisplay(quizId).getOrNull()
    }

    fun grantQuizRetry(quizId: String, studentId: String) {
        if (isDemoMode || repository == null) {
            _demoQuizzes.value = _demoQuizzes.value.map {
                if (it.id == quizId) it.copy(allowedRetryStudentIds = (it.allowedRetryStudentIds + studentId).distinct())
                else it
            }
            _actionMessage.value = "Şagirdə yenidən test icazəsi verildi."
            return
        }
        runMutation("Şagirdə yenidən testə giriş icazəsi verildi.") {
            repository.grantQuizRetry(quizId, studentId)
        }
    }

    fun gradeOpenQuizAttempt(attempt: QuizAttempt, openScore: Long) {
        if (isDemoMode || repository == null) {
            val total = attempt.autoScore + openScore
            val pct = if (attempt.maxScore > 0L) (total * 100L) / attempt.maxScore else 0L
            _demoAttempts.value = _demoAttempts.value.map {
                if (it.id == attempt.id) {
                    it.copy(
                        openScore = openScore,
                        totalScore = total,
                        percentage = pct,
                        status = AttemptStatus.FULLY_GRADED.name
                    )
                } else it
            }
            _actionMessage.value = "Açıq sual balı qeydə alındı."
            return
        }
        runMutation("Açıq sual balı qeydə alındı.") {
            repository.gradeOpenQuizAttempt(attempt, openScore)
        }
    }

    fun markNotificationRead(notificationId: String) {
        if (isDemoMode || repository == null) {
            _demoNotifications.value = _demoNotifications.value.map {
                if (it.id == notificationId) it.copy(read = true) else it
            }
            return
        }
        viewModelScope.launch {
            repository.markNotificationRead(notificationId)
        }
    }

    // --- ANALYTICS ENGINE (REAL DATA ONLY) ---

    fun computeStudentAnalytics(studentId: String): StudentAnalyticsSummary {
        val allAssignments = (assignments.value as? UiState.Success)?.data
            ?: if (isDemoMode) _demoAssignments.value else emptyList()
        val allSubmissions = ((submissions.value as? UiState.Success)?.data
            ?: if (isDemoMode) _demoSubmissions.value else emptyList())
            .filter { it.studentId == studentId }
        val allAttempts = ((quizAttempts.value as? UiState.Success)?.data
            ?: if (isDemoMode) _demoAttempts.value else emptyList())
            .filter { it.studentId == studentId }

        val totalAsg = allAssignments.size
        val submittedAsg = allSubmissions.size
        val onTimeAsg = allSubmissions.count { !it.late }
        val lateAsg = allSubmissions.count { it.late }
        val gradedSubs = allSubmissions.filter { it.score != null && it.maxScore > 0L }

        val completionRate = if (totalAsg == 0) 0 else (submittedAsg * 100) / totalAsg
        val onTimeRate = if (submittedAsg == 0) 0 else (onTimeAsg * 100) / submittedAsg
        val avgAsgPct = if (gradedSubs.isEmpty()) 0 else {
            gradedSubs.map { ((it.score ?: 0L) * 100L / it.maxScore).toInt() }.average().toInt()
        }
        val avgQuizPct = if (allAttempts.isEmpty()) 0 else {
            allAttempts.map { it.percentage.toInt() }.average().toInt()
        }

        // Chronological score timeline from real graded assignments + quiz attempts
        val timelineItems = mutableListOf<Pair<Long, Pair<String, Int>>>()
        gradedSubs.forEach { s ->
            val pct = ((s.score ?: 0L) * 100L / s.maxScore).toInt()
            timelineItems.add((s.gradedAtMillis ?: s.submittedAtMillis) to (s.assignmentTitle.take(10) to pct))
        }
        allAttempts.forEach { a ->
            timelineItems.add(a.submittedAtMillis to (a.quizTitle.take(10) to a.percentage.toInt()))
        }
        val sortedTimeline = timelineItems.sortedBy { it.first }.map { it.second }.takeLast(8)

        val progressDelta = if (sortedTimeline.size >= 2) {
            sortedTimeline.last().second - sortedTimeline[sortedTimeline.size - 2].second
        } else 0

        // Subject/activity bars
        val activityBars = allAssignments.groupBy { it.subject }.map { (subj, list) ->
            val doneCount = list.count { asg -> allSubmissions.any { it.assignmentId == asg.id } }
            val pct = if (list.isEmpty()) 0 else (doneCount * 100) / list.size
            subj.take(10) to pct
        }

        // Topic breakdown from real quiz attempts
        val topicBuckets = mutableMapOf<String, MutableList<Int>>()
        allAttempts.forEach { attempt ->
            attempt.topicScores.forEach { (topic, scorePct) ->
                topicBuckets.getOrPut(topic) { mutableListOf() }.add(scorePct.toInt())
            }
        }
        val topicList = topicBuckets.map { (topic, scores) ->
            TopicPerformance(
                topic = topic,
                percentage = scores.average().toInt(),
                attemptsCount = scores.size
            )
        }.sortedByDescending { it.percentage }

        val toReview = topicList.filter { it.percentage < 75 }.sortedBy { it.percentage }

        return StudentAnalyticsSummary(
            completionRatePercent = completionRate,
            onTimeRatePercent = onTimeRate,
            averageQuizPercent = avgQuizPct,
            averageAssignmentPercent = avgAsgPct,
            totalAssignments = totalAsg,
            submittedAssignments = submittedAsg,
            gradedAssignments = gradedSubs.size,
            lateAssignments = lateAsg,
            completedQuizzes = allAttempts.size,
            scoreTimeline = sortedTimeline,
            assignmentActivityTimeline = activityBars,
            topicBreakdown = topicList,
            topicsToReview = toReview,
            progressDeltaPercent = progressDelta
        )
    }

    private companion object {
        const val TAG = "EduTrackVM"
        const val STOP_TIMEOUT_MILLIS = 5000L
    }
}
