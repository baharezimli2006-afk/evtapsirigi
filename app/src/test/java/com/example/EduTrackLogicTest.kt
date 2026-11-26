package com.example

import com.example.data.demo.DemoDataProvider
import com.example.data.model.AttemptStatus
import com.example.data.model.Classroom
import com.example.data.model.QuestionType
import com.example.data.model.QuizAnswerKeyItem
import com.example.data.model.QuizAttempt
import com.example.data.model.QuizQuestion
import com.example.data.model.ShowResultsMode
import com.example.data.model.StudentAnswerItem
import com.example.data.model.UserRole
import com.example.ui.EduTrackViewModel
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class EduTrackLogicTest {

    @Test
    fun classroom_fiveLessonCycle_calculatesRemainingLessonsCorrectly() {
        val c0 = Classroom(lessonCount = 0L)
        assertEquals(5, c0.lessonsUntilNextReview)
        assertFalse(c0.reviewQuizUnlocked)

        val c3 = Classroom(lessonCount = 3L)
        assertEquals(2, c3.lessonsUntilNextReview)
        assertFalse(c3.reviewQuizUnlocked)

        val c5 = Classroom(lessonCount = 5L)
        assertEquals(0, c5.lessonsUntilNextReview)
        assertTrue(c5.reviewQuizUnlocked)

        val c7 = Classroom(lessonCount = 7L)
        assertEquals(3, c7.lessonsUntilNextReview)
        assertTrue(c7.reviewQuizUnlocked)
    }

    @Test
    fun demoMode_studentAnalytics_computesRealMetricsFromDemoDataset() {
        val vm = EduTrackViewModel(
            repository = null,
            currentUserId = DemoDataProvider.DEMO_TEACHER_ID,
            isDemoMode = true,
            initialDemoRole = UserRole.TEACHER
        )

        val stats = vm.computeStudentAnalytics(DemoDataProvider.DEMO_STUDENT_1)
        assertEquals(2, stats.totalAssignments)
        assertEquals(2, stats.submittedAssignments)
        assertEquals(100, stats.completionRatePercent)
        assertEquals(100, stats.onTimeRatePercent)
        assertEquals(80, stats.averageQuizPercent)
        assertEquals(95, stats.averageAssignmentPercent)
        assertEquals(1, stats.topicsToReview.size)
        assertEquals("Həzm", stats.topicsToReview.first().topic)
    }

    @Test
    fun demoMode_createAndSubmitQuiz_gradesAllTypesAndConsumesRetryToken() {
        val vm = EduTrackViewModel(
            repository = null,
            currentUserId = DemoDataProvider.DEMO_TEACHER_ID,
            isDemoMode = true,
            initialDemoRole = UserRole.TEACHER
        )

        val questionsWithKeys = listOf(
            QuizQuestion("q1", "Multi?", QuestionType.MULTI_CHOICE.name, listOf("A", "B", "C"), topic = "Hüceyrə", points = 5L) to
                QuizAnswerKeyItem("q1", correctIndices = listOf(0L, 2L)),
            QuizQuestion("q2", "Blank?", QuestionType.FILL_BLANK.name, topic = "Tənəffüs", points = 5L) to
                QuizAnswerKeyItem("q2", correctText = "Alveol"),
            QuizQuestion("q3", "Match?", QuestionType.MATCHING.name, listOf("Ürək", "Ağciyər"), listOf("Qan", "Nəfəs"), topic = "Qan dövranı", points = 5L) to
                QuizAnswerKeyItem("q3", matchingPairs = mapOf("Ürək" to "Qan", "Ağciyər" to "Nəfəs")),
            QuizQuestion("q4", "Open?", QuestionType.OPEN_ENDED.name, topic = "Həzm", points = 5L) to
                QuizAnswerKeyItem("q4")
        )

        val now = System.currentTimeMillis()
        vm.createQuiz(
            classroom = DemoDataProvider.sampleClassroom,
            title = "Qarışıq test",
            lessonRange = "Dərs 1–5",
            timeLimitMinutes = 15L,
            startAtMillis = now - 1000L,
            endAtMillis = now + 86_400_000L,
            showResultsMode = ShowResultsMode.IMMEDIATE,
            questionsWithKeys = questionsWithKeys
        )

        val createdQuiz = DemoDataProvider.sampleClassroom.let {
            // Grant retry token on the newly created quiz to verify consumption upon submission
            val methodField = EduTrackViewModel::class.java.getDeclaredField("_demoQuizzes")
            methodField.isAccessible = true
            @Suppress("UNCHECKED_CAST")
            val flow = methodField.get(vm) as kotlinx.coroutines.flow.MutableStateFlow<List<com.example.data.model.Quiz>>
            flow.value.first { it.title == "Qarışıq test" }
        }
        vm.grantQuizRetry(createdQuiz.id, DemoDataProvider.DEMO_STUDENT_1)
        vm.switchDemoRole(UserRole.STUDENT)

        var completed: QuizAttempt? = null
        vm.submitQuiz(
            quiz = createdQuiz,
            draftAnswers = mapOf(
                "q1" to StudentAnswerItem("q1", selectedIndices = listOf(0L, 2L)),
                "q2" to StudentAnswerItem("q2", textAnswer = "  alveol "),
                "q3" to StudentAnswerItem("q3", matchingAnswers = mapOf("Ürək" to "Qan", "Ağciyər" to "Nəfəs")),
                "q4" to StudentAnswerItem("q4", textAnswer = "Ətraflı cavab")
            ),
            startedAtMillis = now - 5000L,
            existingAttempt = null
        ) { completed = it }

        assertNotNull(completed)
        assertEquals(15L, completed!!.autoScore)
        assertEquals(20L, completed!!.maxScore)
        assertEquals(75L, completed!!.percentage)
        assertEquals(AttemptStatus.PENDING_OPEN_GRADE, completed!!.statusEnum())
        assertEquals(100L, completed!!.topicScores["Hüceyrə"])
        assertEquals(100L, completed!!.topicScores["Tənəffüs"])
        assertEquals(100L, completed!!.topicScores["Qan dövranı"])
        assertEquals(0L, completed!!.topicScores["Həzm"])

        // Verify retry token was consumed
        val quizzesField = EduTrackViewModel::class.java.getDeclaredField("_demoQuizzes")
        quizzesField.isAccessible = true
        @Suppress("UNCHECKED_CAST")
        val quizzesAfter = (quizzesField.get(vm) as kotlinx.coroutines.flow.MutableStateFlow<List<com.example.data.model.Quiz>>).value
        val updatedQuiz = quizzesAfter.first { it.id == createdQuiz.id }
        assertFalse(DemoDataProvider.DEMO_STUDENT_1 in updatedQuiz.allowedRetryStudentIds)

        // Verify open-ended teacher grading completes final score
        vm.switchDemoRole(UserRole.TEACHER)
        vm.gradeOpenQuizAttempt(completed!!, 5L)
        val attemptsField = EduTrackViewModel::class.java.getDeclaredField("_demoAttempts")
        attemptsField.isAccessible = true
        @Suppress("UNCHECKED_CAST")
        val gradedAttempt = (attemptsField.get(vm) as kotlinx.coroutines.flow.MutableStateFlow<List<QuizAttempt>>).value.first { it.id == completed!!.id }
        assertEquals(20L, gradedAttempt.totalScore)
        assertEquals(100L, gradedAttempt.percentage)
        assertEquals(AttemptStatus.FULLY_GRADED, gradedAttempt.statusEnum())
    }
}
