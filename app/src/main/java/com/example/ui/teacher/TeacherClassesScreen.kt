package com.example.ui.teacher

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Book
import androidx.compose.material.icons.rounded.Class
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.PictureAsPdf
import androidx.compose.material.icons.rounded.Quiz
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.data.model.Assignment
import com.example.data.model.AttemptStatus
import com.example.data.model.Classroom
import com.example.data.model.Lesson
import com.example.data.model.QuestionType
import com.example.data.model.Quiz
import com.example.data.model.QuizAttempt
import com.example.data.model.Submission
import com.example.data.model.SubmissionStatus
import com.example.ui.components.BadgeTone
import com.example.ui.components.EduCard
import com.example.ui.components.EmptyStateView
import com.example.ui.components.ExportHelper
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatusBadge
import com.example.ui.components.formatMillisDateTime

@Composable
fun TeacherClassesScreen(
    classrooms: List<Classroom>,
    defaultSubject: String,
    isBusy: Boolean,
    onCreateClassroom: (name: String, gradeLevel: String, subject: String) -> Unit,
    onSelectClassroom: (Classroom) -> Unit
) {
    var showCreateDialog by remember { mutableStateOf(false) }

    Scaffold(
        floatingActionButton = {
            FloatingActionButton(
                onClick = { showCreateDialog = true },
                modifier = Modifier.testTag("create_classroom_fab")
            ) {
                Icon(Icons.Rounded.Add, contentDescription = "Yeni sinif yarat")
            }
        }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                SectionHeader(
                    title = "Siniflərin idarə edilməsi",
                    subtitle = "${classrooms.size} aktiv sinif"
                )
            }

            if (classrooms.isEmpty()) {
                item {
                    EmptyStateView(
                        icon = Icons.Rounded.Class,
                        title = "Sinif siyahısı boşdur",
                        subtitle = "Aşağıdakı + düyməsi ilə yeni sinif (məs: 6A, 8A, 10A) yaradın.",
                        action = {
                            Button(onClick = { showCreateDialog = true }) {
                                Text("İlk sinfi yarat")
                            }
                        }
                    )
                }
            } else {
                items(classrooms, key = { it.id }) { cls ->
                    EduCard(onClick = { onSelectClassroom(cls) }) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "${cls.name} • ${cls.subject}",
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = "Səviyyə: ${cls.gradeLevel}-ci sinif • ${cls.studentIds.size} şagird",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            StatusBadge(text = "Kod: ${cls.joinCode}", tone = BadgeTone.PRIMARY)
                        }
                        Spacer(Modifier.height(8.dp))
                        val cycleStep = (cls.lessonCount % 5L).let { if (cls.lessonCount > 0 && it == 0L) 5 else it.toInt() }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "Keçilən dərslər: ${cls.lessonCount}",
                                style = MaterialTheme.typography.labelMedium
                            )
                            Text(
                                text = "Təkrar dövrü: $cycleStep/5",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.secondary
                            )
                        }
                    }
                }
            }
        }
    }

    if (showCreateDialog) {
        var name by remember { mutableStateOf("") }
        var grade by remember { mutableStateOf("8") }
        var subject by remember { mutableStateOf(defaultSubject.ifBlank { "Biologiya" }) }

        AlertDialog(
            onDismissRequest = { showCreateDialog = false },
            title = { Text("Yeni sinif yarat") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = { Text("Sinfin adı (məs: 8A, 9B)") },
                        singleLine = true,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("class_name_input")
                    )
                    OutlinedTextField(
                        value = grade,
                        onValueChange = { grade = it },
                        label = { Text("Sinif səviyyəsi (məs: 8)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = subject,
                        onValueChange = { subject = it },
                        label = { Text("Fənnin adı (məs: Biologiya)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        onCreateClassroom(name, grade, subject)
                        showCreateDialog = false
                    },
                    enabled = !isBusy && name.isNotBlank() && grade.isNotBlank() && subject.isNotBlank(),
                    modifier = Modifier.testTag("confirm_create_class_btn")
                ) {
                    Text("Yarat")
                }
            },
            dismissButton = {
                TextButton(onClick = { showCreateDialog = false }) { Text("Ləğv et") }
            }
        )
    }
}

@Composable
fun ClassroomDetailScreen(
    classroom: Classroom,
    lessons: List<Lesson>,
    assignments: List<Assignment>,
    submissions: List<Submission>,
    quizzes: List<Quiz>,
    attempts: List<QuizAttempt>,
    isBusy: Boolean,
    onBack: () -> Unit,
    onAddStudentByCode: (Classroom, String) -> Unit,
    onLogLesson: (Classroom, String, String, String) -> Unit,
    onOpenCreateAssignment: () -> Unit,
    onOpenCreateQuiz: (Classroom) -> Unit,
    onGrantQuizRetry: (String, String) -> Unit,
    onGradeOpenQuiz: (QuizAttempt, Long) -> Unit,
    onInspectStudentAnalytics: (String, String) -> Unit
) {
    val context = LocalContext.current
    var selectedTab by remember { mutableIntStateOf(0) }
    var showAddStudentDialog by remember { mutableStateOf(false) }
    var showLogLessonDialog by remember { mutableStateOf(false) }
    var copiedCode by remember { mutableStateOf(false) }
    var reportExportMessage by remember { mutableStateOf<String?>(null) }

    val classLessons = lessons.filter { it.classId == classroom.id }.sortedByDescending { it.lessonNumber }
    val classAssignments = assignments.filter { it.classId == classroom.id }
    val classSubmissions = submissions.filter { it.classId == classroom.id }
    val classQuizzes = quizzes.filter { it.classId == classroom.id }
    val classAttempts = attempts.filter { it.classId == classroom.id }

    Column(modifier = Modifier.fillMaxSize()) {
        // Top Header Bar
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Geri")
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "${classroom.name} • ${classroom.subject}",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "${classroom.studentIds.size} şagird • Qoşulma kodu: ${classroom.joinCode}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            IconButton(onClick = {
                val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("Sinif Qoşulma Kodu", classroom.joinCode))
                copiedCode = true
            }) {
                Icon(Icons.Rounded.ContentCopy, contentDescription = "Kodu kopyala")
            }
        }
        if (copiedCode) {
            Text(
                text = "Qoşulma kodu (${classroom.joinCode}) buferə kopyalandı.",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.padding(horizontal = 16.dp)
            )
        }

        TabRow(selectedTabIndex = selectedTab) {
            Tab(
                selected = selectedTab == 0,
                onClick = { selectedTab = 0 },
                text = { Text("Şagirdlər", maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis) }
            )
            Tab(
                selected = selectedTab == 1,
                onClick = { selectedTab = 1 },
                text = { Text("Dərslər (${classroom.lessonCount})", maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis) }
            )
            Tab(
                selected = selectedTab == 2,
                onClick = { selectedTab = 2 },
                text = { Text("Testlər", maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis) }
            )
            Tab(
                selected = selectedTab == 3,
                onClick = { selectedTab = 3 },
                text = { Text("Hesabat", maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis) }
            )
        }

        when (selectedTab) {
            0 -> {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    item {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Button(
                                onClick = { showAddStudentDialog = true },
                                modifier = Modifier.weight(1f)
                            ) {
                                Icon(Icons.Rounded.PersonAdd, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Şagird əlavə et")
                            }
                            OutlinedButton(
                                onClick = onOpenCreateAssignment,
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Tapşırıq ver")
                            }
                        }
                    }

                    if (classroom.studentIds.isEmpty()) {
                        item {
                            EmptyStateView(
                                icon = Icons.Rounded.PersonAdd,
                                title = "Sinifdə şagird yoxdur",
                                subtitle = "Şagirdlərə '${classroom.joinCode}' kodunu verin və ya onların şagird kodu ilə əlavə edin."
                            )
                        }
                    } else {
                        items(classroom.studentIds, key = { it }) { sid ->
                            val sName = classroom.studentNames[sid] ?: "Şagird"
                            val sSubs = classSubmissions.filter { it.studentId == sid }
                            val sAtts = classAttempts.filter { it.studentId == sid }
                            EduCard(onClick = { onInspectStudentAnalytics(sid, sName) }) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(sName, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                        Text(
                                            text = "Tapşırıq: ${sSubs.size}/${classAssignments.size} • Test: ${sAtts.size}/${classQuizzes.size}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    TextButton(onClick = { onInspectStudentAnalytics(sid, sName) }) {
                                        Text("İnkişafı gör")
                                    }
                                }
                            }
                        }
                    }
                }
            }

            1 -> {
                val mod = (classroom.lessonCount % 5L).toInt()
                val progressStep = if (classroom.lessonCount > 0L && mod == 0) 5 else mod
                val quizUnlocked = classroom.lessonCount >= 5L

                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    item {
                        EduCard {
                            Text(
                                text = "5-Dərslik Mövzu Təkrarı Dövrü",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold
                            )
                            Spacer(Modifier.height(6.dp))
                            Text(
                                text = if (quizUnlocked && mod == 0) {
                                    "Təbriklər! 5 dərs tamamlandı. İndi bu 5 dərsin mövzuları üzrə təkrar testi yarada bilərsiniz."
                                } else {
                                    "Növbəti mövzu təkrarı testinə ${5 - mod} dərs qalıb."
                                },
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Spacer(Modifier.height(10.dp))
                            LinearProgressIndicator(
                                progress = { progressStep / 5f },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(8.dp)
                            )
                            Spacer(Modifier.height(12.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(
                                    onClick = { showLogLessonDialog = true },
                                    modifier = Modifier
                                        .weight(1f)
                                        .testTag("log_lesson_btn")
                                ) {
                                    Icon(Icons.Rounded.Book, contentDescription = null, modifier = Modifier.size(18.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text("Dərs qeyd et")
                                }
                                FilledButtonOrTonal(
                                    enabled = quizUnlocked,
                                    onClick = { onOpenCreateQuiz(classroom) },
                                    modifier = Modifier
                                        .weight(1f)
                                        .testTag("unlock_review_quiz_btn")
                                ) {
                                    Icon(Icons.Rounded.Quiz, contentDescription = null, modifier = Modifier.size(18.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text("Təkrar testi")
                                }
                            }
                        }
                    }

                    if (classLessons.isEmpty()) {
                        item {
                            EmptyStateView(
                                icon = Icons.Rounded.Book,
                                title = "Hələ dərs qeyd edilməyib",
                                subtitle = "Keçdiyiniz hər dərsi qeyd edin; 5-ci dərsdə təkrar testi avtomatik açılacaq."
                            )
                        }
                    } else {
                        items(classLessons, key = { it.id }) { lsn ->
                            EduCard {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    StatusBadge(text = "${lsn.lessonNumber}-ci dərs", tone = BadgeTone.PRIMARY)
                                    Text(
                                        text = lsn.topic,
                                        style = MaterialTheme.typography.labelMedium,
                                        color = MaterialTheme.colorScheme.secondary
                                    )
                                }
                                Spacer(Modifier.height(6.dp))
                                Text(lsn.title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                if (lsn.notes.isNotBlank()) {
                                    Spacer(Modifier.height(4.dp))
                                    Text(
                                        text = lsn.notes,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                        }
                    }
                }
            }

            2 -> {
                var openGradeTarget by remember { mutableStateOf<Pair<Quiz, QuizAttempt>?>(null) }
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    item {
                        Button(
                            onClick = { onOpenCreateQuiz(classroom) },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Rounded.Add, contentDescription = null)
                            Spacer(Modifier.width(6.dp))
                            Text("Yeni mövzu təkrarı testi yarat")
                        }
                    }
                    if (classQuizzes.isEmpty()) {
                        item {
                            EmptyStateView(
                                icon = Icons.Rounded.Quiz,
                                title = "Bu sinifdə test yoxdur",
                                subtitle = "5 dərs tamamlandıqdan sonra və ya istənilən vaxt təkrar testi yarada bilərsiniz."
                            )
                        }
                    } else {
                        items(classQuizzes, key = { it.id }) { qz ->
                            val qAttempts = classAttempts.filter { it.quizId == qz.id }
                            EduCard {
                                Text(qz.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                                Text(
                                    text = "${qz.lessonRange} • ${qz.questions.size} sual • ${qz.timeLimitMinutes} dəq • Maks: ${qz.maxScore} bal",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                Spacer(Modifier.height(8.dp))
                                if (qAttempts.isEmpty()) {
                                    Text(
                                        text = "Hələ heç bir şagird testi tamamlamayıb.",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                } else {
                                    HorizontalDivider(Modifier.padding(vertical = 6.dp))
                                    qAttempts.forEach { att ->
                                        @OptIn(ExperimentalLayoutApi::class)
                                        FlowRow(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .padding(vertical = 4.dp),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalArrangement = Arrangement.spacedBy(4.dp)
                                        ) {
                                            Column(
                                                modifier = Modifier
                                                    .weight(1f, fill = false)
                                                    .align(Alignment.CenterVertically)
                                            ) {
                                                Text(att.studentName, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                                                Text(
                                                    text = "${att.totalScore}/${att.maxScore} (${att.percentage}%) • ${att.statusEnum().labelAz}",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = MaterialTheme.colorScheme.primary
                                                )
                                            }
                                            Row(modifier = Modifier.align(Alignment.CenterVertically)) {
                                                if (att.statusEnum() == AttemptStatus.PENDING_OPEN_GRADE) {
                                                    TextButton(onClick = { openGradeTarget = qz to att }) {
                                                        Text("Açıq bal")
                                                    }
                                                }
                                                if (att.studentId !in qz.allowedRetryStudentIds) {
                                                    TextButton(onClick = { onGrantQuizRetry(qz.id, att.studentId) }) {
                                                        Text("Yenidən icazə")
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                if (openGradeTarget != null) {
                    val (targetQuiz, targetAttempt) = openGradeTarget!!
                    var openPtsText by remember(targetAttempt.id) { mutableStateOf("0") }
                    val maxOpen = (targetAttempt.maxScore - targetAttempt.autoScore).coerceAtLeast(0L)
                    val openQuestions = targetQuiz.questions.filter { it.typeEnum() == QuestionType.OPEN_ENDED }
                    AlertDialog(
                        onDismissRequest = { openGradeTarget = null },
                        title = { Text("Açıq sualların qiymətləndirilməsi") },
                        text = {
                            Column(
                                modifier = Modifier.verticalScroll(rememberScrollState()),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Text("Şagird: ${targetAttempt.studentName}", fontWeight = FontWeight.Bold)
                                Text(
                                    text = "Avtomatik bal: ${targetAttempt.autoScore} • Açıq suallar üçün maks: $maxOpen",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                if (openQuestions.isNotEmpty()) {
                                    HorizontalDivider()
                                    openQuestions.forEachIndexed { idx, oq ->
                                        val studentAns = targetAttempt.answers.firstOrNull { it.questionId == oq.id }?.textAnswer
                                        Text(
                                            text = "${idx + 1}. ${oq.text} (${oq.points} bal)",
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                        Text(
                                            text = if (studentAns.isNullOrBlank()) "Şagird cavab yazmayıb." else "Şagirdin cavabı: $studentAns",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    HorizontalDivider()
                                }
                                OutlinedTextField(
                                    value = openPtsText,
                                    onValueChange = { openPtsText = it.filter { ch -> ch.isDigit() } },
                                    label = { Text("Açıq sual balı (0–$maxOpen)") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth()
                                )
                            }
                        },
                        confirmButton = {
                            Button(onClick = {
                                val pts = openPtsText.toLongOrNull()?.coerceIn(0L, maxOpen) ?: 0L
                                onGradeOpenQuiz(targetAttempt, pts)
                                openGradeTarget = null
                            }) { Text("Təsdiqlə") }
                        },
                        dismissButton = {
                            TextButton(onClick = { openGradeTarget = null }) { Text("Bağla") }
                        }
                    )
                }
            }

            3 -> {
                ClassroomReportTab(
                    classroom = classroom,
                    assignments = classAssignments,
                    submissions = classSubmissions,
                    onExportCsv = { rows ->
                        val res = ExportHelper.exportCsvAndShare(
                            context = context,
                            fileName = "EduTrack_${classroom.name}_Hesabat",
                            headers = listOf("Şagird", "Tapşırıq", "Status", "Bal", "Maksimum"),
                            rows = rows
                        )
                        reportExportMessage = if (res.isSuccess) "Excel (CSV) hesabatı hazırlandı." else "İxrac zamanı xəta baş verdi."
                    },
                    onExportPdf = { lines ->
                        val res = ExportHelper.exportPdfAndShare(
                            context = context,
                            fileName = "EduTrack_${classroom.name}_Hesabat",
                            title = "EduTrack - ${classroom.name} (${classroom.subject}) Hesabatı",
                            subtitle = "Müəllim: ${classroom.teacherName} • Şagird sayı: ${classroom.studentIds.size}",
                            lines = lines
                        )
                        reportExportMessage = if (res.isSuccess) "PDF hesabatı hazırlandı." else "PDF ixrac xətası."
                    },
                    exportMessage = reportExportMessage
                )
            }
        }
    }

    if (showAddStudentDialog) {
        var studentCode by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showAddStudentDialog = false },
            title = { Text("Sinfə şagird əlavə et") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "Şagirdin Profil bölməsindəki unikal kodunu daxil edin (və ya şagirdə '${classroom.joinCode}' sinif kodunu göndərin):",
                        style = MaterialTheme.typography.bodySmall
                    )
                    OutlinedTextField(
                        value = studentCode,
                        onValueChange = { studentCode = it.uppercase() },
                        label = { Text("Şagird kodu (məs: ST4829)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        onAddStudentByCode(classroom, studentCode)
                        showAddStudentDialog = false
                    },
                    enabled = !isBusy && studentCode.trim().length >= 4
                ) { Text("Əlavə et") }
            },
            dismissButton = {
                TextButton(onClick = { showAddStudentDialog = false }) { Text("Ləğv et") }
            }
        )
    }

    if (showLogLessonDialog) {
        var title by remember { mutableStateOf("") }
        var topic by remember { mutableStateOf("") }
        var notes by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showLogLessonDialog = false },
            title = { Text("${classroom.lessonCount + 1}-ci dərsi qeyd et") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = title,
                        onValueChange = { title = it },
                        label = { Text("Dərsin adı") },
                        singleLine = true,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("lesson_title_input")
                    )
                    OutlinedTextField(
                        value = topic,
                        onValueChange = { topic = it },
                        label = { Text("Mövzu (analitika üçün)") },
                        singleLine = true,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("lesson_topic_input")
                    )
                    OutlinedTextField(
                        value = notes,
                        onValueChange = { notes = it },
                        label = { Text("Qısa qeydlər") },
                        maxLines = 3,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        onLogLesson(classroom, title, topic, notes)
                        showLogLessonDialog = false
                    },
                    enabled = !isBusy && title.trim().length >= 2 && topic.trim().length >= 2,
                    modifier = Modifier.testTag("confirm_log_lesson_btn")
                ) { Text("Qeyd et") }
            },
            dismissButton = {
                TextButton(onClick = { showLogLessonDialog = false }) { Text("Ləğv et") }
            }
        )
    }
}

@Composable
private fun FilledButtonOrTonal(
    enabled: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit
) {
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier
    ) {
        content()
    }
}

private data class StudentReportRow(
    val studentName: String,
    val assignmentTitle: String,
    val statusLabel: String,
    val statusCategory: String,
    val scoreText: String,
    val scoreNumeric: Long,
    val maxScore: Long
)

@Composable
private fun ClassroomReportTab(
    classroom: Classroom,
    assignments: List<Assignment>,
    submissions: List<Submission>,
    onExportCsv: (List<List<String>>) -> Unit,
    onExportPdf: (List<String>) -> Unit,
    exportMessage: String?
) {
    var searchQuery by remember { mutableStateOf("") }
    var filterStatus by remember { mutableStateOf("Hamısı") }
    var sortByScoreDesc by remember { mutableStateOf(true) }

    val rows = remember(classroom, assignments, submissions, searchQuery, filterStatus, sortByScoreDesc) {
        val list = mutableListOf<StudentReportRow>()
        val now = System.currentTimeMillis()
        classroom.studentIds.forEach { sid ->
            val sName = classroom.studentNames[sid] ?: "Şagird"
            if (assignments.isEmpty()) {
                list.add(StudentReportRow(sName, "—", "Tapşırıq yoxdur", "Hamısı", "—", -1L, 0L))
            } else {
                assignments.forEach { asg ->
                    val sub = submissions.firstOrNull { it.assignmentId == asg.id && it.studentId == sid }
                    val (label, cat) = when {
                        sub == null && now > asg.dueAtMillis -> "Gecikib (Təqdim etməyib)" to "Gecikənlər"
                        sub == null -> "Təqdim etməyib" to "Etməyənlər"
                        sub.statusEnum() == SubmissionStatus.GRADED -> "Təqdim edib" to "Edənlər"
                        sub.late -> "Gecikmiş təqdimat" to "Gecikənlər"
                        else -> "Yoxlanılır" to "Yoxlanılmamış"
                    }
                    val scoreTxt = sub?.score?.toString() ?: "—"
                    list.add(
                        StudentReportRow(
                            studentName = sName,
                            assignmentTitle = asg.title,
                            statusLabel = label,
                            statusCategory = cat,
                            scoreText = scoreTxt,
                            scoreNumeric = sub?.score ?: -1L,
                            maxScore = asg.maxScore
                        )
                    )
                }
            }
        }
        val filtered = list.filter { row ->
            (searchQuery.isBlank() || row.studentName.contains(searchQuery, true) || row.assignmentTitle.contains(searchQuery, true)) &&
                (filterStatus == "Hamısı" || row.statusCategory == filterStatus)
        }
        if (sortByScoreDesc) filtered.sortedByDescending { it.scoreNumeric }
        else filtered.sortedBy { it.studentName }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                label = { Text("Şagird və ya tapşırıq axtar...") },
                leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
        }

        item {
            @OptIn(ExperimentalLayoutApi::class)
            FlowRow(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                listOf("Hamısı", "Edənlər", "Etməyənlər", "Gecikənlər", "Yoxlanılmamış").forEach { f ->
                    FilterChip(
                        selected = filterStatus == f,
                        onClick = { filterStatus = f },
                        label = { Text(f) }
                    )
                }
            }
        }

        item {
            @OptIn(ExperimentalLayoutApi::class)
            FlowRow(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = { sortByScoreDesc = !sortByScoreDesc }
                ) {
                    Text(if (sortByScoreDesc) "Sırala: Bal üzrə" else "Sırala: Ad üzrə")
                }
                OutlinedButton(
                    onClick = {
                        onExportCsv(rows.map { listOf(it.studentName, it.assignmentTitle, it.statusLabel, it.scoreText, it.maxScore.toString()) })
                    }
                ) {
                    Icon(Icons.Rounded.Download, contentDescription = "Excel/CSV", modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("Excel")
                }
                OutlinedButton(
                    onClick = {
                        onExportPdf(rows.map { "${it.studentName} | ${it.assignmentTitle} | ${it.statusLabel} | Bal: ${it.scoreText}" })
                    }
                ) {
                    Icon(Icons.Rounded.PictureAsPdf, contentDescription = "PDF", modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("PDF")
                }
            }
            if (exportMessage != null) {
                Text(
                    text = exportMessage,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.padding(top = 4.dp)
                )
            }
        }

        // Responsive Report Table
        item {
            EduCard {
                BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
                    val isCompact = maxWidth < 420.dp
                    Column {
                        if (!isCompact) {
                            Row(modifier = Modifier.fillMaxWidth()) {
                                Text("Şagird", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1.3f))
                                Text("Tapşırıq statusu", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1.3f))
                                Text("Bal", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, modifier = Modifier.weight(0.5f))
                            }
                            HorizontalDivider(Modifier.padding(vertical = 8.dp))
                        }
                        if (rows.isEmpty()) {
                            Text(
                                text = "Filtrə uyğun nəticə tapılmadı.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        } else {
                            rows.forEach { row ->
                                if (isCompact) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(vertical = 8.dp),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(row.studentName, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                                            Text(row.assignmentTitle, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                            Text(row.statusLabel, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.secondary)
                                        }
                                        Text(
                                            text = if (row.maxScore > 0 && row.scoreNumeric >= 0) "${row.scoreText}/${row.maxScore}" else row.scoreText,
                                            style = MaterialTheme.typography.titleSmall,
                                            fontWeight = FontWeight.Bold,
                                            color = MaterialTheme.colorScheme.primary
                                        )
                                    }
                                } else {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(vertical = 6.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Column(modifier = Modifier.weight(1.3f)) {
                                            Text(row.studentName, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold)
                                            Text(row.assignmentTitle, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                        }
                                        Text(
                                            text = row.statusLabel,
                                            style = MaterialTheme.typography.bodySmall,
                                            modifier = Modifier.weight(1.3f)
                                        )
                                        Text(
                                            text = row.scoreText,
                                            style = MaterialTheme.typography.bodyMedium,
                                            fontWeight = FontWeight.Bold,
                                            color = MaterialTheme.colorScheme.primary,
                                            modifier = Modifier.weight(0.5f)
                                        )
                                    }
                                }
                                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                            }
                        }
                    }
                }
            }
        }
    }
}
