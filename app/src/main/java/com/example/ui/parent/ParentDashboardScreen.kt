package com.example.ui.parent

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoGraph
import androidx.compose.material.icons.rounded.FamilyRestroom
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Quiz
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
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
import com.example.data.model.NotificationItem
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

@Composable
fun ParentDashboardScreen(
    profile: UserProfile,
    classrooms: List<Classroom>,
    assignments: List<Assignment>,
    submissions: List<Submission>,
    attempts: List<QuizAttempt>,
    notifications: List<NotificationItem>,
    analytics: StudentAnalyticsSummary,
    isBusy: Boolean,
    onLinkChildByCode: (String) -> Unit,
    onOpenChildAnalytics: () -> Unit,
    onOpenNotifications: () -> Unit
) {
    var linkInput by remember { mutableStateOf("") }
    val subByAsg = remember(submissions) { submissions.associateBy { it.assignmentId } }
    val now = System.currentTimeMillis()
    val unreadNotifs = notifications.count { !it.read }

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
                    text = if (!profile.linkedStudentName.isNullOrBlank()) {
                        "Valideyn Paneli • Övlad: ${profile.linkedStudentName}"
                    } else {
                        "Valideyn Paneli • Övlad bağlantısı gözlənilir"
                    },
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        if (profile.linkedStudentId.isNullOrBlank()) {
            item {
                EduCard {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Rounded.FamilyRestroom, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                        Text("Övladınızı hesabınıza bağlayın", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "Təhlükəsizlik üçün valideynlər yalnız əlaqə kodu ilə təsdiqlənmiş öz övladlarının məlumatlarını görə bilər.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(Modifier.height(10.dp))
                    OutlinedTextField(
                        value = linkInput,
                        onValueChange = { linkInput = it.uppercase() },
                        label = { Text("Şagird əlaqə kodu (məs: ST4829)") },
                        singleLine = true,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("parent_link_code_input")
                    )
                    Spacer(Modifier.height(10.dp))
                    Button(
                        onClick = {
                            if (linkInput.isNotBlank()) {
                                onLinkChildByCode(linkInput)
                                linkInput = ""
                            }
                        },
                        enabled = !isBusy && linkInput.trim().length >= 4,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("parent_link_btn")
                    ) {
                        Text("Bağlantını təsdiqlə")
                    }
                }
            }
        } else {
            // Child Overview Card
            item {
                EduCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(profile.linkedStudentName ?: "Şagird", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                            Text(
                                text = "Siniflər: ${classrooms.joinToString { "${it.name} (${it.subject})" }.ifBlank { "—" }}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        OutlinedButton(onClick = onOpenNotifications) {
                            Icon(Icons.Rounded.Notifications, contentDescription = null)
                            Text(" ($unreadNotifs)")
                        }
                    }
                }
            }

            // Parent Metrics (responsive 2-col on mobile, 3-col on wide screens)
            item {
                BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
                    if (maxWidth >= 520.dp) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            StatMetricCard(
                                title = "Vaxtında təqdimat",
                                value = "${analytics.onTimeRatePercent}%",
                                icon = Icons.Rounded.Schedule,
                                tint = EduSuccess,
                                containerColor = EduSuccess.copy(alpha = 0.14f),
                                modifier = Modifier.weight(1f)
                            )
                            StatMetricCard(
                                title = "Test orta nəticəsi",
                                value = "${analytics.averageQuizPercent}%",
                                icon = Icons.Rounded.Quiz,
                                tint = MaterialTheme.colorScheme.secondary,
                                containerColor = MaterialTheme.colorScheme.secondaryContainer,
                                modifier = Modifier.weight(1f)
                            )
                            StatMetricCard(
                                title = "İcra faizi",
                                value = "${analytics.completionRatePercent}%",
                                icon = Icons.Rounded.AutoGraph,
                                tint = MaterialTheme.colorScheme.primary,
                                containerColor = MaterialTheme.colorScheme.primaryContainer,
                                modifier = Modifier.weight(1f)
                            )
                        }
                    } else {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                StatMetricCard(
                                    title = "Vaxtında təqdimat",
                                    value = "${analytics.onTimeRatePercent}%",
                                    icon = Icons.Rounded.Schedule,
                                    tint = EduSuccess,
                                    containerColor = EduSuccess.copy(alpha = 0.14f),
                                    modifier = Modifier.weight(1f)
                                )
                                StatMetricCard(
                                    title = "Test orta nəticəsi",
                                    value = "${analytics.averageQuizPercent}%",
                                    icon = Icons.Rounded.Quiz,
                                    tint = MaterialTheme.colorScheme.secondary,
                                    containerColor = MaterialTheme.colorScheme.secondaryContainer,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                            StatMetricCard(
                                title = "Ümumi tapşırıq icra faizi",
                                value = "${analytics.completionRatePercent}%",
                                icon = Icons.Rounded.AutoGraph,
                                tint = MaterialTheme.colorScheme.primary,
                                containerColor = MaterialTheme.colorScheme.primaryContainer,
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                    }
                }
            }

            item {
                Button(
                    onClick = onOpenChildAnalytics,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Övladımın tam inkişaf qrafiklərinə bax")
                }
            }

            // Assignments & Timely Status
            item {
                SectionHeader(title = "Tapşırıqların vəziyyəti və müəllim rəyləri")
            }
            if (assignments.isEmpty()) {
                item {
                    EmptyStateView(
                        icon = Icons.Rounded.Schedule,
                        title = "Tapşırıq yoxdur",
                        subtitle = "Övladınızın siniflərində tapşırıq paylaşıldıqda burada görünəcək."
                    )
                }
            } else {
                items(assignments, key = { it.id }) { asg ->
                    val sub = subByAsg[asg.id]
                    val isLateOrMissing = (sub == null && now > asg.dueAtMillis) || (sub?.late == true)
                    EduCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(asg.title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                Text("${asg.subject} • Son tarix: ${formatMillisDateTime(asg.dueAtMillis)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            val (statusTxt, tone) = when {
                                sub?.statusEnum() == SubmissionStatus.GRADED && sub.late -> "Gecikmiş • ${sub.score}/${asg.maxScore}" to BadgeTone.WARNING
                                sub?.statusEnum() == SubmissionStatus.GRADED -> "Qiymət: ${sub.score}/${asg.maxScore}" to BadgeTone.SUCCESS
                                sub != null && sub.late -> "Gecikmiş təqdimat" to BadgeTone.WARNING
                                sub != null -> "Vaxtında təqdim edib" to BadgeTone.PRIMARY
                                isLateOrMissing -> "Gecikib (Təqdim etməyib)" to BadgeTone.ERROR
                                else -> "Gözləyir" to BadgeTone.NEUTRAL
                            }
                            StatusBadge(text = statusTxt, tone = tone)
                        }
                        if (!sub?.feedback.isNullOrBlank()) {
                            Spacer(Modifier.height(6.dp))
                            Text(
                                text = "Müəllim rəyi: ${sub!!.feedback}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                    }
                }
            }

            // Quiz Results
            item {
                SectionHeader(title = "Test nəticələri")
            }
            if (attempts.isEmpty()) {
                item {
                    EduCard {
                        Text("Hələ tamamlanmış test yoxdur.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            } else {
                items(attempts, key = { it.id }) { att ->
                    EduCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(att.quizTitle, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                Text("${att.subject} • ${formatMillisDateTime(att.submittedAtMillis)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            StatusBadge(
                                text = "${att.totalScore}/${att.maxScore} (${att.percentage}%)",
                                tone = if (att.percentage >= 70) BadgeTone.SUCCESS else BadgeTone.ERROR
                            )
                        }
                    }
                }
            }
        }
    }
}
