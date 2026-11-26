package com.example.ui.student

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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Assignment
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Class
import androidx.compose.material.icons.rounded.HourglassTop
import androidx.compose.material.icons.rounded.Quiz
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.model.Assignment
import com.example.data.model.Classroom
import com.example.data.model.QuizAttempt
import com.example.data.model.StudentAnalyticsSummary
import com.example.data.model.Submission
import com.example.data.model.SubmissionStatus
import com.example.data.model.UserProfile
import com.example.ui.components.BadgeTone
import com.example.ui.components.EduCard
import com.example.ui.components.EmptyStateView
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatMetricCard
import com.example.ui.components.StatusBadge
import com.example.ui.components.formatMillisDateTime
import com.example.ui.theme.EduError
import com.example.ui.theme.EduSuccess
import com.example.ui.theme.EduWarning

@Composable
fun StudentDashboardScreen(
    profile: UserProfile,
    classrooms: List<Classroom>,
    assignments: List<Assignment>,
    submissions: List<Submission>,
    attempts: List<QuizAttempt>,
    analytics: StudentAnalyticsSummary,
    isBusy: Boolean,
    onJoinClassroom: (String) -> Unit,
    onOpenAssignment: (Assignment) -> Unit,
    onOpenQuizzes: () -> Unit,
    onOpenAnalytics: () -> Unit
) {
    var showJoinDialog by remember { mutableStateOf(false) }
    val now = System.currentTimeMillis()
    val subByAsg = remember(submissions) { submissions.associateBy { it.assignmentId } }

    val todayTasks = assignments.filter {
        val diff = it.dueAtMillis - now
        diff in 0L..86_400_000L && subByAsg[it.id] == null
    }
    val upcomingTasks = assignments.filter {
        val diff = it.dueAtMillis - now
        diff in 86_400_001L..(4 * 86_400_000L) && subByAsg[it.id] == null
    }
    val overdueTasks = assignments.filter { it.dueAtMillis < now && subByAsg[it.id] == null }
    val completedCount = submissions.size
    val pendingGradeCount = submissions.count {
        it.statusEnum() == SubmissionStatus.SUBMITTED || it.statusEnum() == SubmissionStatus.RESUBMITTED
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            @OptIn(ExperimentalLayoutApi::class)
            FlowRow(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Column(
                    modifier = Modifier
                        .weight(1f, fill = false)
                        .align(Alignment.CenterVertically)
                ) {
                    Text(
                        text = "Salam, ${profile.fullName}",
                        style = MaterialTheme.typography.headlineMedium,
                        color = MaterialTheme.colorScheme.onBackground
                    )
                    Text(
                        text = "Şagird Paneli • ${profile.gradeLevel ?: "Sinif"}",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                FilledTonalButton(
                    onClick = { showJoinDialog = true },
                    modifier = Modifier
                        .align(Alignment.CenterVertically)
                        .testTag("join_class_button")
                ) {
                    Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("Sinifə qoşul")
                }
            }
        }

        // Overall Progress Card
        item {
            EduCard(onClick = onOpenAnalytics) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        "Ümumi irəliləyiş göstəricisi",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.weight(1f)
                    )
                    Text(
                        text = "${analytics.completionRatePercent}%",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
                Spacer(Modifier.height(8.dp))
                LinearProgressIndicator(
                    progress = { (analytics.completionRatePercent / 100f).coerceIn(0f, 1f) },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(8.dp)
                )
                Spacer(Modifier.height(8.dp))
                Text(
                    text = "Orta test nəticəsi: ${analytics.averageQuizPercent}% • Vaxtında təqdimat: ${analytics.onTimeRatePercent}%",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        // Core Metrics (responsive 2-col on mobile, 3-col on wide screens)
        item {
            BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
                val isWide = maxWidth >= 520.dp
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        StatMetricCard(
                            title = "Bu günün tapşırıqları",
                            value = todayTasks.size.toString(),
                            icon = Icons.Rounded.Schedule,
                            tint = MaterialTheme.colorScheme.primary,
                            containerColor = MaterialTheme.colorScheme.primaryContainer,
                            modifier = Modifier.weight(1f)
                        )
                        StatMetricCard(
                            title = "Yaxınlaşan tarixlər",
                            value = upcomingTasks.size.toString(),
                            icon = Icons.Rounded.Assignment,
                            tint = EduWarning,
                            containerColor = EduWarning.copy(alpha = 0.14f),
                            modifier = Modifier.weight(1f)
                        )
                    }
                    if (isWide) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            StatMetricCard(
                                title = "Gecikmiş",
                                value = overdueTasks.size.toString(),
                                icon = Icons.Rounded.WarningAmber,
                                tint = EduError,
                                containerColor = EduError.copy(alpha = 0.14f),
                                modifier = Modifier.weight(1f)
                            )
                            StatMetricCard(
                                title = "Tamamlanmış",
                                value = completedCount.toString(),
                                icon = Icons.Rounded.CheckCircle,
                                tint = EduSuccess,
                                containerColor = EduSuccess.copy(alpha = 0.14f),
                                modifier = Modifier.weight(1f)
                            )
                            StatMetricCard(
                                title = "Gözləyən qiymət",
                                value = pendingGradeCount.toString(),
                                icon = Icons.Rounded.HourglassTop,
                                tint = MaterialTheme.colorScheme.secondary,
                                containerColor = MaterialTheme.colorScheme.secondaryContainer,
                                modifier = Modifier.weight(1f)
                            )
                        }
                    } else {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            StatMetricCard(
                                title = "Gecikmiş",
                                value = overdueTasks.size.toString(),
                                icon = Icons.Rounded.WarningAmber,
                                tint = EduError,
                                containerColor = EduError.copy(alpha = 0.14f),
                                modifier = Modifier.weight(1f)
                            )
                            StatMetricCard(
                                title = "Tamamlanmış",
                                value = completedCount.toString(),
                                icon = Icons.Rounded.CheckCircle,
                                tint = EduSuccess,
                                containerColor = EduSuccess.copy(alpha = 0.14f),
                                modifier = Modifier.weight(1f)
                            )
                        }
                        StatMetricCard(
                            title = "Qiymət gözləyən işlər",
                            value = pendingGradeCount.toString(),
                            icon = Icons.Rounded.HourglassTop,
                            tint = MaterialTheme.colorScheme.secondary,
                            containerColor = MaterialTheme.colorScheme.secondaryContainer,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }
        }

        // My Classrooms & Teachers
        item {
            SectionHeader(
                title = "Siniflərim və müəllimlərim",
                subtitle = "${classrooms.size} sinif"
            )
        }
        if (classrooms.isEmpty()) {
            item {
                EmptyStateView(
                    icon = Icons.Rounded.Class,
                    title = "Hələ sinfə qoşulmamısınız",
                    subtitle = "Müəllimin verdiyi sinif qoşulma kodunu daxil edərək sinfə qoşulun.",
                    action = {
                        Button(onClick = { showJoinDialog = true }) { Text("Kod ilə qoşul") }
                    }
                )
            }
        } else {
            items(classrooms, key = { it.id }) { cls ->
                EduCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("${cls.name} • ${cls.subject}", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                            Text("Müəllim: ${cls.teacherName}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        StatusBadge(text = "${cls.lessonCount} dərs", tone = BadgeTone.PRIMARY)
                    }
                }
            }
        }

        // Priority Tasks
        val priorityTasks = (overdueTasks + todayTasks + upcomingTasks).take(4)
        item {
            SectionHeader(title = "Aktiv tapşırıqlar", subtitle = "Təqdim edilməyi gözləyənlər")
        }
        if (priorityTasks.isEmpty()) {
            item {
                EduCard {
                    Text(
                        text = "Bütün mövcud tapşırıqlar təqdim edilib!",
                        style = MaterialTheme.typography.bodyMedium,
                        color = EduSuccess
                    )
                }
            }
        } else {
            items(priorityTasks, key = { it.id }) { asg ->
                val isOverdue = asg.dueAtMillis < now
                EduCard(onClick = { onOpenAssignment(asg) }) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(asg.title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                            Text("${asg.subject} • ${asg.className}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text(
                                text = "Son tarix: ${formatMillisDateTime(asg.dueAtMillis)}",
                                style = MaterialTheme.typography.labelSmall,
                                color = if (isOverdue) EduError else MaterialTheme.colorScheme.primary
                            )
                        }
                        StatusBadge(
                            text = if (isOverdue) "Gecikib" else "Təqdim et",
                            tone = if (isOverdue) BadgeTone.ERROR else BadgeTone.PRIMARY
                        )
                    }
                }
            }
        }

        // Recent Quiz Results
        item {
            SectionHeader(
                title = "Son test nəticələri",
                trailing = {
                    OutlinedButton(onClick = onOpenQuizzes) {
                        Icon(Icons.Rounded.Quiz, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text("Testlər")
                    }
                }
            )
        }
        if (attempts.isEmpty()) {
            item {
                EduCard {
                    Text(
                        text = "Hələ test həll edilməyib.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        } else {
            items(attempts.take(3), key = { it.id }) { att ->
                EduCard(onClick = onOpenQuizzes) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(att.quizTitle, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                            Text("${att.subject} • ${att.statusEnum().labelAz}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        StatusBadge(
                            text = "${att.totalScore}/${att.maxScore} (${att.percentage}%)",
                            tone = if (att.percentage >= 70) BadgeTone.SUCCESS else BadgeTone.WARNING
                        )
                    }
                }
            }
        }
    }

    if (showJoinDialog) {
        var joinCode by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showJoinDialog = false },
            title = { Text("Sinifə qoşul") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Müəlliminizin verdiyi qoşulma kodunu daxil edin:", style = MaterialTheme.typography.bodySmall)
                    OutlinedTextField(
                        value = joinCode,
                        onValueChange = { joinCode = it.uppercase() },
                        label = { Text("Qoşulma kodu (məs: ET49AB)") },
                        singleLine = true,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("join_code_input")
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        onJoinClassroom(joinCode)
                        showJoinDialog = false
                    },
                    enabled = !isBusy && joinCode.trim().length >= 4,
                    modifier = Modifier.testTag("confirm_join_class_btn")
                ) { Text("Qoşul") }
            },
            dismissButton = {
                TextButton(onClick = { showJoinDialog = false }) { Text("Ləğv et") }
            }
        )
    }
}
