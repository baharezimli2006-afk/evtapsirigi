package com.example.data.demo

import com.example.data.model.Assignment
import com.example.data.model.AssignmentType
import com.example.data.model.AttemptStatus
import com.example.data.model.Classroom
import com.example.data.model.Lesson
import com.example.data.model.NotificationItem
import com.example.data.model.NotificationType
import com.example.data.model.QuestionType
import com.example.data.model.Quiz
import com.example.data.model.QuizAnswerKeyItem
import com.example.data.model.QuizAttempt
import com.example.data.model.QuizKey
import com.example.data.model.QuizQuestion
import com.example.data.model.ShowResultsMode
import com.example.data.model.StudentAnswerItem
import com.example.data.model.Submission
import com.example.data.model.SubmissionStatus
import com.example.data.model.UserProfile
import com.example.data.model.UserRole

/**
 * Section 14 Demo / Sample Dataset:
 * Strictly isolated in-memory dataset for interactive preview without mixing into real user data.
 */
object DemoDataProvider {
    const val DEMO_TEACHER_ID = "demo_teacher_nigar"
    const val DEMO_STUDENT_1 = "demo_student_aysel"
    const val DEMO_STUDENT_2 = "demo_student_murad"
    const val DEMO_STUDENT_3 = "demo_student_leyla"
    const val DEMO_PARENT_ID = "demo_parent_aysel"
    const val DEMO_CLASS_ID = "demo_class_8a"

    val teacherProfile = UserProfile(
        id = DEMO_TEACHER_ID,
        userId = DEMO_TEACHER_ID,
        fullName = "Nigar Məmmədova",
        email = "nigar.mammadova@edutrack.az",
        role = UserRole.TEACHER.name,
        subject = "Biologiya"
    )

    val studentProfile = UserProfile(
        id = DEMO_STUDENT_1,
        userId = DEMO_STUDENT_1,
        fullName = "Aysel Məmmədova",
        email = "aysel.mammadova@edutrack.az",
        role = UserRole.STUDENT.name,
        gradeLevel = "8A",
        studentLinkCode = "ST8A01"
    )

    val parentProfile = UserProfile(
        id = DEMO_PARENT_ID,
        userId = DEMO_PARENT_ID,
        fullName = "Kamal Məmmədov",
        email = "kamal.mammadov@edutrack.az",
        role = UserRole.PARENT.name,
        linkedStudentId = DEMO_STUDENT_1,
        linkedStudentName = "Aysel Məmmədova"
    )

    val sampleClassroom = Classroom(
        id = DEMO_CLASS_ID,
        name = "8A",
        gradeLevel = "8",
        subject = "Biologiya",
        joinCode = "BIO8A5",
        teacherId = DEMO_TEACHER_ID,
        teacherName = "Nigar Məmmədova",
        lessonCount = 5L,
        studentIds = listOf(DEMO_STUDENT_1, DEMO_STUDENT_2, DEMO_STUDENT_3),
        parentIds = listOf(DEMO_PARENT_ID),
        memberUids = listOf(DEMO_TEACHER_ID, DEMO_STUDENT_1, DEMO_STUDENT_2, DEMO_STUDENT_3, DEMO_PARENT_ID),
        studentNames = mapOf(
            DEMO_STUDENT_1 to "Aysel Məmmədova",
            DEMO_STUDENT_2 to "Murad Əliyev",
            DEMO_STUDENT_3 to "Leyla Həsənova"
        ),
        assignmentIds = listOf("demo_asg_1", "demo_asg_2"),
        quizIds = listOf("demo_quiz_1"),
        lessonIds = listOf("demo_l1", "demo_l2", "demo_l3", "demo_l4", "demo_l5")
    )

    val sampleLessons = listOf(
        Lesson(id = "demo_l5", classId = DEMO_CLASS_ID, className = "8A", subject = "Biologiya", teacherId = DEMO_TEACHER_ID, lessonNumber = 5L, title = "Ürəyin işi və qan dövranı dairələri", topic = "Qan dövranı", notes = "Böyük və kiçik qan dövranı sxemi"),
        Lesson(id = "demo_l4", classId = DEMO_CLASS_ID, className = "8A", subject = "Biologiya", teacherId = DEMO_TEACHER_ID, lessonNumber = 4L, title = "Qanın tərkibi və formalı elementləri", topic = "Qan dövranı", notes = "Eritrositlər, leykositlər, trombositlər"),
        Lesson(id = "demo_l3", classId = DEMO_CLASS_ID, className = "8A", subject = "Biologiya", teacherId = DEMO_TEACHER_ID, lessonNumber = 3L, title = "Tənəffüs orqanları və qazlar mübadiləsi", topic = "Tənəffüs", notes = "Alveollarda diffuziya prosesi"),
        Lesson(id = "demo_l2", classId = DEMO_CLASS_ID, className = "8A", subject = "Biologiya", teacherId = DEMO_TEACHER_ID, lessonNumber = 2L, title = "Həzm sistemi və fermentlər", topic = "Həzm", notes = "Mədə və nazik bağırsaqda həzm"),
        Lesson(id = "demo_l1", classId = DEMO_CLASS_ID, className = "8A", subject = "Biologiya", teacherId = DEMO_TEACHER_ID, lessonNumber = 1L, title = "Hüceyrənin quruluşu və orqanoidləri", topic = "Hüceyrə", notes = "Mitoxondri, ribosom və nüvənin funksiyaları")
    )

    private val now = System.currentTimeMillis()

    val sampleAssignments = listOf(
        Assignment(
            id = "demo_asg_1",
            title = "Qanın tərkibi və funksiyaları",
            subject = "Biologiya",
            classId = DEMO_CLASS_ID,
            className = "8A",
            topic = "Qan dövranı",
            description = "Qanın formalı elementlərinin (eritrosit, leykosit, trombosit) quruluşunu və əsas funksiyalarını müqayisəli cədvəl şəklində təqdim edin.",
            assignmentType = AssignmentType.WRITTEN.name,
            dueAtMillis = now + 2 * 86_400_000L,
            maxScore = 10L,
            rubric = "Düzgün təsnifat (4 bal), funksiyaların izahı (4 bal), səliqəli təqdimat (2 bal).",
            allowLateSubmission = true,
            attachmentName = "Qan_sxemi_metodik_vesait.pdf",
            attachmentSummary = "Qanın plazması və hüceyrələri haqqında əlavə oxu materialı.",
            teacherId = DEMO_TEACHER_ID,
            teacherName = "Nigar Məmmədova",
            memberUids = sampleClassroom.memberUids
        ),
        Assignment(
            id = "demo_asg_2",
            title = "Hüceyrə orqanoidlərinin modeli",
            subject = "Biologiya",
            classId = DEMO_CLASS_ID,
            className = "8A",
            topic = "Hüceyrə",
            description = "Bitki və heyvan hüceyrələrinin fərqli cəhətlərini göstərən təqdimat və ya sxem hazırlayın.",
            assignmentType = AssignmentType.PRESENTATION.name,
            dueAtMillis = now - 86_400_000L,
            maxScore = 10L,
            rubric = "Elmi dəqiqlik (5 bal), vizual sxem (5 bal).",
            allowLateSubmission = true,
            teacherId = DEMO_TEACHER_ID,
            teacherName = "Nigar Məmmədova",
            memberUids = sampleClassroom.memberUids
        )
    )

    val sampleSubmissions = listOf(
        Submission(
            id = "demo_sub_1",
            assignmentId = "demo_asg_1",
            assignmentTitle = "Qanın tərkibi və funksiyaları",
            subject = "Biologiya",
            classId = DEMO_CLASS_ID,
            className = "8A",
            teacherId = DEMO_TEACHER_ID,
            studentId = DEMO_STUDENT_1,
            studentName = "Aysel Məmmədova",
            parentIds = listOf(DEMO_PARENT_ID),
            textAnswer = "Eritrositlər hemoqlobin vasitəsilə oksigen daşıyır, leykositlər immun müdafiəni təmin edir, trombositlər isə qanın laxtalanmasında iştirak edir.",
            attachmentName = "aysel_qan_terkibi.pdf",
            attachmentMimeType = "application/pdf",
            attachmentSizeBytes = 245_120L,
            status = SubmissionStatus.GRADED.name,
            late = false,
            score = 10L,
            maxScore = 10L,
            feedback = "Çox dəqiq və sistemli izahdır, afərin!",
            revisionHistory = listOf("Təqdim edildi (vaxtında)", "Qiymət: 10/10"),
            submittedAtMillis = now - 36_000_000L,
            gradedAtMillis = now - 18_000_000L
        ),
        Submission(
            id = "demo_sub_2",
            assignmentId = "demo_asg_1",
            assignmentTitle = "Qanın tərkibi və funksiyaları",
            subject = "Biologiya",
            classId = DEMO_CLASS_ID,
            className = "8A",
            teacherId = DEMO_TEACHER_ID,
            studentId = DEMO_STUDENT_2,
            studentName = "Murad Əliyev",
            parentIds = emptyList(),
            textAnswer = "Qan plazma və formalı elementlərdən ibarətdir.",
            status = SubmissionStatus.GRADED.name,
            late = false,
            score = 8L,
            maxScore = 10L,
            feedback = "Yaxşıdır, lakin trombositlərin rolu daha ətraflı yazıla bilərdi.",
            revisionHistory = listOf("Təqdim edildi", "Qiymət: 8/10"),
            submittedAtMillis = now - 28_000_000L,
            gradedAtMillis = now - 12_000_000L
        ),
        Submission(
            id = "demo_sub_3",
            assignmentId = "demo_asg_1",
            assignmentTitle = "Qanın tərkibi və funksiyaları",
            subject = "Biologiya",
            classId = DEMO_CLASS_ID,
            className = "8A",
            teacherId = DEMO_TEACHER_ID,
            studentId = DEMO_STUDENT_3,
            studentName = "Leyla Həsənova",
            parentIds = emptyList(),
            textAnswer = "Leykositlər orqanizmi infeksiyalardan qoruyur, eritrositlər nüvəsiz qırmızı qan hüceyrələridir.",
            attachmentName = "leyla_cedvel.docx",
            attachmentMimeType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            attachmentSizeBytes = 128_400L,
            status = SubmissionStatus.SUBMITTED.name,
            late = false,
            maxScore = 10L,
            revisionHistory = listOf("Təqdim edildi"),
            submittedAtMillis = now - 7_200_000L
        ),
        Submission(
            id = "demo_sub_4",
            assignmentId = "demo_asg_2",
            assignmentTitle = "Hüceyrə orqanoidlərinin modeli",
            subject = "Biologiya",
            classId = DEMO_CLASS_ID,
            className = "8A",
            teacherId = DEMO_TEACHER_ID,
            studentId = DEMO_STUDENT_1,
            studentName = "Aysel Məmmədova",
            parentIds = listOf(DEMO_PARENT_ID),
            textAnswer = "Bitki hüceyrəsində xloroplast və sellüloza qılafı mövcuddur.",
            status = SubmissionStatus.GRADED.name,
            late = false,
            score = 9L,
            maxScore = 10L,
            feedback = "Müqayisə çox uğurludur.",
            revisionHistory = listOf("Təqdim edildi", "Qiymət: 9/10"),
            submittedAtMillis = now - 120_000_000L,
            gradedAtMillis = now - 95_000_000L
        )
    )

    val sampleQuiz = Quiz(
        id = "demo_quiz_1",
        title = "Qan dövranı sistemi (1–5-ci dərslərin təkrarı)",
        subject = "Biologiya",
        classId = DEMO_CLASS_ID,
        className = "8A",
        teacherId = DEMO_TEACHER_ID,
        teacherName = "Nigar Məmmədova",
        lessonRange = "Dərs 1–5",
        timeLimitMinutes = 15L,
        maxScore = 25L,
        startAtMillis = now - 86_400_000L,
        endAtMillis = now + 5 * 86_400_000L,
        showResultsMode = ShowResultsMode.IMMEDIATE.name,
        published = true,
        questions = listOf(
            QuizQuestion(
                id = "dq1",
                text = "Hüceyrənin enerji stansiyası hansı orqanoiddir?",
                type = QuestionType.SINGLE_CHOICE.name,
                options = listOf("Mitoxondri", "Ribosom", "Lizosom", "Vakuol"),
                topic = "Hüceyrə",
                points = 5L
            ),
            QuizQuestion(
                id = "dq2",
                text = "Qanın formalı elementlərini seçin (bir neçə cavab):",
                type = QuestionType.MULTI_CHOICE.name,
                options = listOf("Eritrositlər", "Alveollar", "Leykositlər", "Trombositlər"),
                topic = "Qan dövranı",
                points = 5L
            ),
            QuizQuestion(
                id = "dq3",
                text = "Kiçik qan dövranı ürəyin sağ mədəciyindən başlayır.",
                type = QuestionType.TRUE_FALSE.name,
                options = listOf("Doğru", "Yanlış"),
                topic = "Qan dövranı",
                points = 5L
            ),
            QuizQuestion(
                id = "dq4",
                text = "Ağciyərlərdə qazlar mübadiləsinin getdiyi qovuqcuqlar ________ adlanır.",
                type = QuestionType.FILL_BLANK.name,
                topic = "Tənəffüs",
                points = 5L
            ),
            QuizQuestion(
                id = "dq5",
                text = "Mədə şirəsinin əsas fermenti zülalları parçalayan hansı fermentdir?",
                type = QuestionType.SINGLE_CHOICE.name,
                options = listOf("Pepsin", "Amilaza", "Lipaza"),
                topic = "Həzm",
                points = 5L
            )
        ),
        memberUids = sampleClassroom.memberUids
    )

    val sampleQuizKey = QuizKey(
        id = "demo_quiz_1",
        quizId = "demo_quiz_1",
        teacherId = DEMO_TEACHER_ID,
        answers = listOf(
            QuizAnswerKeyItem("dq1", correctIndices = listOf(0L)),
            QuizAnswerKeyItem("dq2", correctIndices = listOf(0L, 2L, 3L)),
            QuizAnswerKeyItem("dq3", correctIndices = listOf(0L)),
            QuizAnswerKeyItem("dq4", correctText = "alveol"),
            QuizAnswerKeyItem("dq5", correctIndices = listOf(0L))
        )
    )

    val sampleAttempts = listOf(
        QuizAttempt(
            id = "demo_quiz_1_$DEMO_STUDENT_1",
            quizId = "demo_quiz_1",
            quizTitle = "Qan dövranı sistemi",
            subject = "Biologiya",
            classId = DEMO_CLASS_ID,
            className = "8A",
            teacherId = DEMO_TEACHER_ID,
            studentId = DEMO_STUDENT_1,
            studentName = "Aysel Məmmədova",
            parentIds = listOf(DEMO_PARENT_ID),
            answers = listOf(
                StudentAnswerItem("dq1", selectedIndices = listOf(0L), earnedPoints = 5L, maxPoints = 5L, correct = true),
                StudentAnswerItem("dq2", selectedIndices = listOf(0L, 2L, 3L), earnedPoints = 5L, maxPoints = 5L, correct = true),
                StudentAnswerItem("dq3", selectedIndices = listOf(0L), earnedPoints = 5L, maxPoints = 5L, correct = true),
                StudentAnswerItem("dq4", textAnswer = "Alveol", earnedPoints = 5L, maxPoints = 5L, correct = true),
                StudentAnswerItem("dq5", selectedIndices = listOf(1L), earnedPoints = 0L, maxPoints = 5L, correct = false)
            ),
            topicScores = mapOf(
                "Hüceyrə" to 90L,
                "Qan dövranı" to 85L,
                "Tənəffüs" to 85L,
                "Həzm" to 60L
            ),
            autoScore = 20L,
            openScore = 0L,
            totalScore = 20L,
            maxScore = 25L,
            percentage = 80L,
            status = AttemptStatus.AUTO_GRADED.name,
            attemptNumber = 1L,
            startedAtMillis = now - 60_000_000L,
            submittedAtMillis = now - 59_200_000L
        )
    )

    val sampleNotifications = listOf(
        NotificationItem(
            id = "demo_ntf_1",
            recipientId = DEMO_PARENT_ID,
            senderId = DEMO_TEACHER_ID,
            title = "Tapşırıq qiymətləndirildi",
            message = "Aysel Məmmədova 'Qanın tərkibi və funksiyaları' tapşırığından 10/10 bal topladı.",
            type = NotificationType.GRADE.name,
            relatedId = "demo_sub_1",
            read = false
        ),
        NotificationItem(
            id = "demo_ntf_2",
            recipientId = DEMO_STUDENT_1,
            senderId = DEMO_TEACHER_ID,
            title = "Yeni təkrar testi aktivdir",
            message = "8A sinfi üçün 'Qan dövranı sistemi' (Dərs 1–5) testi aktivləşdirildi.",
            type = NotificationType.QUIZ.name,
            relatedId = "demo_quiz_1",
            read = false
        )
    )
}
