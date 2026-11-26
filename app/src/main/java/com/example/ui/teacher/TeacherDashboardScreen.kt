package com.example.ui.teacher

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
import androidx.compose.material.icons.rounded.AssignmentTurnedIn
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Class
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.HourglassTop
import androidx.compose.material.icons.rounded.Quiz
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.Button
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.model.Assignment
import com.example.data.model.Classroom
import com.example.data.model.Quiz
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
import com.example.ui.theme.EduCyanTertiary
import com.example.ui.theme.EduError
import com.example.ui.theme.EduSuccess
import com.example.ui.theme.EduWarning

@Composable
fun TeacherDashboardScreen(
    profile: UserProfile,
    classrooms: List<Classroom>,
    assignments: List<Assignment>,
    submissions: List<Submission>,
    quizzes: List<Quiz>,
    onOpenClasses: () -> Unit,
    onOpenCreateAssignment: () -> Unit,
    onOpenGrading: () -> Unit,
    onOpenCreateQuiz: (Classroom?) -> Unit,
    onOpenClassroomDetail: (Classroom) -> Unit
) {
    val totalClasses = classrooms.size
    val totalStudents = classrooms.flatMap { it.studentIds }.distinct().size
    val totalAssignments = assignments.size
    val submittedCount = submissions.size
    val ungradedCount = submissions.count {
        it.statusEnum() == SubmissionStatus.SUBMITTED || it.statusEnum() == SubmissionStatus.RESUBMITTED
    }
    val gradedCount = submissions.count { it.statusEnum() == SubmissionStatus.GRADED }
    val lateCount = submissions.count { it.late }

    val pendingSubmissions = submissions.filter {
        it.statusEnum() == SubmissionStatus.SUBMITTED || it.statusEnum() == SubmissionStatus.RESUBMITTED
    }.take(4)

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = "Xoş gəldiniz, ${profile.fullName}",
                    style = MaterialTheme.typography.headlineMedium,
                    color = MaterialTheme.colorScheme.onBackground
                )
                Text(
                    text = "Müəllim İdarəetmə Paneli • ${profile.subject ?: "Ümumi fənlər"}",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        // Quick Action Row
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Button(
                    onClick = onOpenCreateAssignment,
                    modifier = Modifier
                        .weight(1f)
                        .testTag("teacher_new_assignment_btn")
                ) {
                    Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Tapşırıq ver", maxLines = 1)
                }
                FilledTonalButton(
                    onClick = { onOpenCreateQuiz(classrooms.firstOrNull()) },
                    enabled = classrooms.isNotEmpty(),
                    modifier = Modifier
                        .weight(1f)
                        .testTag("teacher_new_quiz_btn")
                ) {
                    Icon(Icons.Rounded.Quiz, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Test yarat", maxLines = 1)
                }
            }
        }

        // 7 Core Teacher Metrics (responsive 2-col on mobile, 3-col on wide screens)
        item {
            BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
                val isWide = maxWidth >= 520.dp
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        StatMetricCard(
                            title = "Ümumi sinif sayı",
                            value = totalClasses.toString(),
                            icon = Icons.Rounded.Class,
                            tint = MaterialTheme.colorScheme.primary,
                            containerColor = MaterialTheme.colorScheme.primaryContainer,
                            modifier = Modifier.weight(1f)
                        )
                        StatMetricCard(
                            title = "Ümumi şagird sayı",
                            value = totalStudents.toString(),
                            icon = Icons.Rounded.Groups,
                            tint = MaterialTheme.colorScheme.secondary,
                            containerColor = MaterialTheme.colorScheme.secondaryContainer,
                            modifier = Modifier.weight(1f)
                        )
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        StatMetricCard(
                            title = "Verilmiş tapşırıqlar",
                            value = totalAssignments.toString(),
                            icon = Icons.Rounded.Assignment,
                            tint = EduCyanTertiary,
                            containerColor = MaterialTheme.colorScheme.tertiaryContainer,
                            modifier = Modifier.weight(1f)
                        )
                        StatMetricCard(
                            title = "Təqdim edilmiş işlər",
                            value = submittedCount.toString(),
                            icon = Icons.Rounded.AssignmentTurnedIn,
                            tint = MaterialTheme.colorScheme.primary,
                            containerColor = MaterialTheme.colorScheme.primaryContainer,
                            modifier = Modifier.weight(1f)
                        )
                    }
                    if (isWide) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            StatMetricCard(
                                title = "Yoxlanılmamış",
                                value = ungradedCount.toString(),
                                icon = Icons.Rounded.HourglassTop,
                                tint = EduWarning,
                                containerColor = EduWarning.copy(alpha = 0.14f),
                                modifier = Modifier.weight(1f)
                            )
                            StatMetricCard(
                                title = "Qiymətləndirilmiş",
                                value = gradedCount.toString(),
                                icon = Icons.Rounded.CheckCircle,
                                tint = EduSuccess,
                                containerColor = EduSuccess.copy(alpha = 0.14f),
                                modifier = Modifier.weight(1f)
                            )
                            StatMetricCard(
                                title = "Gecikmiş",
                                value = lateCount.toString(),
                                icon = Icons.Rounded.WarningAmber,
                                tint = EduError,
                                containerColor = EduError.copy(alpha = 0.14f),
                                modifier = Modifier.weight(1f)
                            )
                        }
                    } else {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            StatMetricCard(
                                title = "Yoxlanılmamış",
                                value = ungradedCount.toString(),
                                icon = Icons.Rounded.HourglassTop,
                                tint = EduWarning,
                                containerColor = EduWarning.copy(alpha = 0.14f),
                                modifier = Modifier.weight(1f)
                            )
                            StatMetricCard(
                                title = "Qiymətləndirilmiş",
                                value = gradedCount.toString(),
                                icon = Icons.Rounded.CheckCircle,
                                tint = EduSuccess,
                                containerColor = EduSuccess.copy(alpha = 0.14f),
                                modifier = Modifier.weight(1f)
                            )
                        }
                        StatMetricCard(
                            title = "Gecikmiş təqdimatlar",
                            value = lateCount.toString(),
                            icon = Icons.Rounded.WarningAmber,
                            tint = EduError,
                            containerColor = EduError.copy(alpha = 0.14f),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }
        }

        // 5-Lesson Review Cycle Tracker per Classroom
        item {
            SectionHeader(
                title = "Siniflər və 5-dərs təkrar dövrü",
                subtitle = "Hər 5-ci dərsdə təkrar testi aktivləşir",
                trailing = {
                    OutlinedButton(onClick = onOpenClasses) {
                        Text("Hamısı")
                    }
                }
            )
        }

        if (classrooms.isEmpty()) {
            item {
                EmptyStateView(
                    icon = Icons.Rounded.Class,
                    title = "Hələ sinif yaradılmayıb",
                    subtitle = "Siniflər bölməsindən ilk sinfinizi (məs: 8A) yaradın.",
                    action = {
                        Button(onClick = onOpenClasses) { Text("Sinif yarat") }
                    }
                )
            }
        } else {
            items(classrooms.take(3), key = { it.id }) { cls ->
                val cyclePos = (cls.lessonCount % 5L).toInt()
                val displayStep = if (cls.lessonCount > 0L && cyclePos == 0) 5 else cyclePos
                EduCard(onClick = { onOpenClassroomDetail(cls) }) {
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
                                text = "${cls.studentIds.size} şagird • Kod: ${cls.joinCode}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        if (cls.lessonCount >= 5L && cyclePos == 0) {
                            StatusBadge(text = "5-ci dərs hazır!", tone = BadgeTone.SUCCESS)
                        } else {
                            StatusBadge(text = "$displayStep/5 dərs", tone = BadgeTone.PRIMARY)
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                    LinearProgressIndicator(
                        progress = { displayStep / 5f },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(6.dp)
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "Cəmi qeyd edilmiş dərs: ${cls.lessonCount} • Testlər: ${quizzes.count { it.classId == cls.id }}",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        // Pending Grading List
        item {
            SectionHeader(
                title = "Yoxlanılmağı gözləyən işlər",
                subtitle = "$ungradedCount təqdimat qiymət gözləyir",
                trailing = {
                    OutlinedButton(onClick = onOpenGrading) { Text("Yoxla") }
                }
            )
        }

        if (pendingSubmissions.isEmpty()) {
            item {
                EduCard {
                    Text(
                        text = "Hazırda yoxlanılmamış təqdimat yoxdur.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        } else {
            items(pendingSubmissions, key = { it.id }) { sub ->
                EduCard(onClick = onOpenGrading) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = sub.studentName,
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = "${sub.assignmentTitle} (${sub.className})",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Text(
                                text = "Təqdim: ${formatMillisDateTime(sub.submittedAtMillis)}",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                        StatusBadge(
                            text = if (sub.late) "Gecikib" else sub.statusEnum().labelAz,
                            tone = if (sub.late) BadgeTone.ERROR else BadgeTone.WARNING
                        )
                    }
                }
            }
        }
    }
}
