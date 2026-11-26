package com.example.data.model

import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp

sealed interface UiState<out T> {
    data object Loading : UiState<Nothing>
    data class Success<T>(val data: T) : UiState<T>
    data class Error(val message: String) : UiState<Nothing>
}

enum class UserRole(val labelAz: String) {
    TEACHER("Müəllim"),
    STUDENT("Şagird"),
    PARENT("Valideyn");

    companion object {
        fun fromRaw(raw: String?): UserRole =
            entries.firstOrNull { it.name == raw } ?: STUDENT
    }
}

enum class AssignmentType(val labelAz: String) {
    WRITTEN("Yazılı iş"),
    RESEARCH("Tədqiqat"),
    PROJECT("Layihə"),
    PRESENTATION("Təqdimat"),
    PRACTICAL("Praktiki iş");

    companion object {
        fun fromRaw(raw: String?): AssignmentType =
            entries.firstOrNull { it.name == raw } ?: WRITTEN
    }
}

enum class SubmissionStatus(val labelAz: String) {
    SUBMITTED("Təqdim edib"),
    GRADED("Qiymətləndirilib"),
    RETURNED("Yenidən işlənməyə qaytarılıb"),
    RESUBMITTED("Yenidən təqdim edib");

    companion object {
        fun fromRaw(raw: String?): SubmissionStatus =
            entries.firstOrNull { it.name == raw } ?: SUBMITTED
    }
}

enum class QuestionType(val labelAz: String) {
    SINGLE_CHOICE("Bir düzgün cavablı"),
    MULTI_CHOICE("Bir neçə düzgün cavablı"),
    TRUE_FALSE("Doğru / Yanlış"),
    MATCHING("Uyğunlaşdırma"),
    FILL_BLANK("Boşluqları doldurma"),
    OPEN_ENDED("Açıq tipli sual");

    companion object {
        fun fromRaw(raw: String?): QuestionType =
            entries.firstOrNull { it.name == raw } ?: SINGLE_CHOICE
    }
}

enum class ShowResultsMode(val labelAz: String) {
    IMMEDIATE("Test bitən kimi göstər"),
    AFTER_CLOSE("Bitmə tarixindən sonra göstər");

    companion object {
        fun fromRaw(raw: String?): ShowResultsMode =
            entries.firstOrNull { it.name == raw } ?: IMMEDIATE
    }
}

enum class AttemptStatus(val labelAz: String) {
    SUBMITTED("Təqdim edildi"),
    AUTO_GRADED("Avtomatik yoxlanıldı"),
    PENDING_OPEN_GRADE("Açıq suallar yoxlanılır"),
    FULLY_GRADED("Tam qiymətləndirildi");

    companion object {
        fun fromRaw(raw: String?): AttemptStatus =
            entries.firstOrNull { it.name == raw } ?: SUBMITTED
    }
}

enum class NotificationType(val labelAz: String) {
    ASSIGNMENT("Yeni tapşırıq"),
    DEADLINE("Yaxınlaşan son tarix"),
    SUBMISSION("Tapşırıq təqdimatı"),
    GRADE("Qiymətləndirmə"),
    QUIZ("Yeni təkrar testi"),
    QUIZ_RESULT("Test nəticəsi"),
    CLASSROOM("Sinif yeniliyi");

    companion object {
        fun fromRaw(raw: String?): NotificationType =
            entries.firstOrNull { it.name == raw } ?: ASSIGNMENT
    }
}

@Keep
@IgnoreExtraProperties
data class UserProfile(
    @DocumentId val id: String = "",
    val userId: String = "",
    val fullName: String = "",
    val email: String = "",
    val role: String = UserRole.STUDENT.name,
    val teacherCode: String? = null,
    val subject: String? = null,
    val gradeLevel: String? = null,
    val studentLinkCode: String? = null,
    val linkedStudentId: String? = null,
    val linkedStudentName: String? = null,
    val notificationsEnabled: Boolean = true,
    val darkModeEnabled: Boolean = false,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun roleEnum(): UserRole = UserRole.fromRaw(role)
}

@Keep
@IgnoreExtraProperties
data class StudentLink(
    @DocumentId val id: String = "",
    val linkCode: String = "",
    val studentId: String = "",
    val studentName: String = "",
    val gradeLevel: String = "",
    val parentIds: List<String> = emptyList(),
    val classIds: List<String> = emptyList(),
    val submissionIds: List<String> = emptyList(),
    val attemptIds: List<String> = emptyList(),
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class ClassInvite(
    @DocumentId val id: String = "",
    val joinCode: String = "",
    val classId: String = "",
    val className: String = "",
    val subject: String = "",
    val gradeLevel: String = "",
    val teacherId: String = "",
    val teacherName: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class Classroom(
    @DocumentId val id: String = "",
    val name: String = "",
    val gradeLevel: String = "",
    val subject: String = "",
    val joinCode: String = "",
    val teacherId: String = "",
    val teacherName: String = "",
    val lessonCount: Long = 0L,
    val studentIds: List<String> = emptyList(),
    val parentIds: List<String> = emptyList(),
    val memberUids: List<String> = emptyList(),
    val studentNames: Map<String, String> = emptyMap(),
    val assignmentIds: List<String> = emptyList(),
    val quizIds: List<String> = emptyList(),
    val lessonIds: List<String> = emptyList(),
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    val lessonsUntilNextReview: Int
        get() {
            val mod = (lessonCount % 5L).toInt()
            return if (lessonCount > 0L && mod == 0) 0 else 5 - mod
        }

    val reviewQuizUnlocked: Boolean
        get() = lessonCount >= 5L
}

@Keep
@IgnoreExtraProperties
data class Lesson(
    @DocumentId val id: String = "",
    val classId: String = "",
    val className: String = "",
    val subject: String = "",
    val teacherId: String = "",
    val lessonNumber: Long = 1L,
    val title: String = "",
    val topic: String = "",
    val notes: String = "",
    val memberUids: List<String> = emptyList(),
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class Assignment(
    @DocumentId val id: String = "",
    val title: String = "",
    val subject: String = "",
    val classId: String = "",
    val className: String = "",
    val topic: String = "",
    val description: String = "",
    val assignmentType: String = AssignmentType.WRITTEN.name,
    val dueAtMillis: Long = 0L,
    val maxScore: Long = 10L,
    val rubric: String = "",
    val allowLateSubmission: Boolean = true,
    val attachmentName: String? = null,
    val attachmentSummary: String? = null,
    val teacherId: String = "",
    val teacherName: String = "",
    val memberUids: List<String> = emptyList(),
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun typeEnum(): AssignmentType = AssignmentType.fromRaw(assignmentType)
}

@Keep
@IgnoreExtraProperties
data class Submission(
    @DocumentId val id: String = "",
    val assignmentId: String = "",
    val assignmentTitle: String = "",
    val subject: String = "",
    val classId: String = "",
    val className: String = "",
    val teacherId: String = "",
    val studentId: String = "",
    val studentName: String = "",
    val parentIds: List<String> = emptyList(),
    val textAnswer: String = "",
    val attachmentName: String? = null,
    val attachmentMimeType: String? = null,
    val attachmentSizeBytes: Long? = null,
    val attachmentPreview: String? = null,
    val status: String = SubmissionStatus.SUBMITTED.name,
    val late: Boolean = false,
    val score: Long? = null,
    val maxScore: Long = 10L,
    val feedback: String? = null,
    val revisionHistory: List<String> = emptyList(),
    val submittedAtMillis: Long = 0L,
    val gradedAtMillis: Long? = null,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun statusEnum(): SubmissionStatus = SubmissionStatus.fromRaw(status)
}

@Keep
@IgnoreExtraProperties
data class QuizQuestion(
    val id: String = "",
    val text: String = "",
    val type: String = QuestionType.SINGLE_CHOICE.name,
    val options: List<String> = emptyList(),
    val matchRightOptions: List<String> = emptyList(),
    val topic: String = "",
    val points: Long = 5L
) {
    fun typeEnum(): QuestionType = QuestionType.fromRaw(type)
}

@Keep
@IgnoreExtraProperties
data class Quiz(
    @DocumentId val id: String = "",
    val title: String = "",
    val subject: String = "",
    val classId: String = "",
    val className: String = "",
    val teacherId: String = "",
    val teacherName: String = "",
    val lessonRange: String = "",
    val timeLimitMinutes: Long = 15L,
    val maxScore: Long = 20L,
    val startAtMillis: Long = 0L,
    val endAtMillis: Long = 0L,
    val showResultsMode: String = ShowResultsMode.IMMEDIATE.name,
    val published: Boolean = true,
    val questions: List<QuizQuestion> = emptyList(),
    val memberUids: List<String> = emptyList(),
    val allowedRetryStudentIds: List<String> = emptyList(),
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun resultsModeEnum(): ShowResultsMode = ShowResultsMode.fromRaw(showResultsMode)
}

@Keep
@IgnoreExtraProperties
data class QuizAnswerKeyItem(
    val questionId: String = "",
    val correctIndices: List<Long> = emptyList(),
    val correctText: String = "",
    val matchingPairs: Map<String, String> = emptyMap()
)

@Keep
@IgnoreExtraProperties
data class QuizKey(
    @DocumentId val id: String = "",
    val quizId: String = "",
    val teacherId: String = "",
    val answers: List<QuizAnswerKeyItem> = emptyList(),
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class StudentAnswerItem(
    val questionId: String = "",
    val selectedIndices: List<Long> = emptyList(),
    val textAnswer: String = "",
    val matchingAnswers: Map<String, String> = emptyMap(),
    val earnedPoints: Long = 0L,
    val maxPoints: Long = 0L,
    val correct: Boolean = false
)

@Keep
@IgnoreExtraProperties
data class QuizAttempt(
    @DocumentId val id: String = "",
    val quizId: String = "",
    val quizTitle: String = "",
    val subject: String = "",
    val classId: String = "",
    val className: String = "",
    val teacherId: String = "",
    val studentId: String = "",
    val studentName: String = "",
    val parentIds: List<String> = emptyList(),
    val answers: List<StudentAnswerItem> = emptyList(),
    val topicScores: Map<String, Long> = emptyMap(),
    val autoScore: Long = 0L,
    val openScore: Long = 0L,
    val totalScore: Long = 0L,
    val maxScore: Long = 0L,
    val percentage: Long = 0L,
    val status: String = AttemptStatus.SUBMITTED.name,
    val attemptNumber: Long = 1L,
    val startedAtMillis: Long = 0L,
    val submittedAtMillis: Long = 0L,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun statusEnum(): AttemptStatus = AttemptStatus.fromRaw(status)
}

@Keep
@IgnoreExtraProperties
data class NotificationItem(
    @DocumentId val id: String = "",
    val recipientId: String = "",
    val senderId: String = "",
    val title: String = "",
    val message: String = "",
    val type: String = NotificationType.ASSIGNMENT.name,
    val relatedId: String = "",
    val read: Boolean = false,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
) {
    fun typeEnum(): NotificationType = NotificationType.fromRaw(type)
}

data class TopicPerformance(
    val topic: String,
    val percentage: Int,
    val attemptsCount: Int
)

data class StudentAnalyticsSummary(
    val completionRatePercent: Int = 0,
    val onTimeRatePercent: Int = 0,
    val averageQuizPercent: Int = 0,
    val averageAssignmentPercent: Int = 0,
    val totalAssignments: Int = 0,
    val submittedAssignments: Int = 0,
    val gradedAssignments: Int = 0,
    val lateAssignments: Int = 0,
    val completedQuizzes: Int = 0,
    val scoreTimeline: List<Pair<String, Int>> = emptyList(),
    val assignmentActivityTimeline: List<Pair<String, Int>> = emptyList(),
    val topicBreakdown: List<TopicPerformance> = emptyList(),
    val topicsToReview: List<TopicPerformance> = emptyList(),
    val progressDeltaPercent: Int = 0
)
