package com.example.ui.shared

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.Assignment
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.FamilyRestroom
import androidx.compose.material.icons.rounded.Grade
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.NotificationsNone
import androidx.compose.material.icons.rounded.Quiz
import androidx.compose.material.icons.rounded.Save
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.model.Assignment
import com.example.data.model.NotificationItem
import com.example.data.model.NotificationType
import com.example.data.model.Quiz
import com.example.data.model.UserProfile
import com.example.data.model.UserRole
import com.example.ui.components.BadgeTone
import com.example.ui.components.EduCard
import com.example.ui.components.EmptyStateView
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatusBadge
import com.example.ui.components.formatMillisDateTime

@Composable
fun NotificationsScreen(
    notifications: List<NotificationItem>,
    onMarkRead: (String) -> Unit
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            SectionHeader(
                title = "Bildiriş mərkəzi",
                subtitle = "${notifications.count { !it.read }} oxunmamış bildiriş"
            )
        }
        if (notifications.isEmpty()) {
            item {
                EmptyStateView(
                    icon = Icons.Rounded.NotificationsNone,
                    title = "Bildiriş yoxdur",
                    subtitle = "Yeni tapşırıq, qiymətləndirmə və ya test aktivləşdikdə burada görünəcək."
                )
            }
        } else {
            items(notifications, key = { it.id }) { item ->
                EduCard(onClick = { if (!item.read) onMarkRead(item.id) }) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        val icon = when (item.typeEnum()) {
                            NotificationType.ASSIGNMENT, NotificationType.DEADLINE, NotificationType.SUBMISSION -> Icons.Rounded.Assignment
                            NotificationType.GRADE -> Icons.Rounded.Grade
                            NotificationType.QUIZ, NotificationType.QUIZ_RESULT -> Icons.Rounded.Quiz
                            NotificationType.CLASSROOM -> Icons.Rounded.Notifications
                        }
                        Box(
                            modifier = Modifier
                                .size(40.dp)
                                .clip(CircleShape)
                                .background(
                                    if (item.read) MaterialTheme.colorScheme.surfaceVariant
                                    else MaterialTheme.colorScheme.primaryContainer
                                ),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = icon,
                                contentDescription = item.title,
                                tint = if (item.read) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.primary
                            )
                        }
                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = item.title,
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = if (item.read) FontWeight.Medium else FontWeight.Bold,
                                    modifier = Modifier.weight(1f)
                                )
                                if (!item.read) {
                                    StatusBadge(text = "Yeni", tone = BadgeTone.PRIMARY)
                                }
                            }
                            Text(
                                text = item.message,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Text(
                                text = item.typeEnum().labelAz,
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                    }
                }
            }
        }
    }
}

data class CalendarEventItem(
    val id: String,
    val title: String,
    val subject: String,
    val className: String,
    val timeMillis: Long,
    val isQuiz: Boolean
)

@Composable
fun CalendarDeadlinesScreen(
    assignments: List<Assignment>,
    quizzes: List<Quiz>
) {
    var selectedSubject by remember { mutableStateOf("Hamısı") }
    val subjects = remember(assignments, quizzes) {
        listOf("Hamısı") + (assignments.map { it.subject } + quizzes.map { it.subject }).distinct().sorted()
    }
    val events = remember(assignments, quizzes, selectedSubject) {
        val list = assignments.map {
            CalendarEventItem(it.id, it.title, it.subject, it.className, it.dueAtMillis, false)
        } + quizzes.map {
            CalendarEventItem(it.id, it.title, it.subject, it.className, it.endAtMillis, true)
        }
        list.filter { selectedSubject == "Hamısı" || it.subject == selectedSubject }
            .sortedBy { it.timeMillis }
    }
    val now = System.currentTimeMillis()

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            SectionHeader(
                title = "Son tarixlər təqvimi",
                subtitle = "Tapşırıq və testlərin təhvil vaxtları"
            )
        }
        item {
            @OptIn(ExperimentalLayoutApi::class)
            FlowRow(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                subjects.forEach { subj ->
                    FilterChip(
                        selected = selectedSubject == subj,
                        onClick = { selectedSubject = subj },
                        label = { Text(subj) }
                    )
                }
            }
        }
        if (events.isEmpty()) {
            item {
                EmptyStateView(
                    icon = Icons.Rounded.CalendarMonth,
                    title = "Planlaşdırılmış tarix yoxdur",
                    subtitle = "Tapşırıq və ya test əlavə edildikdə təqvimdə görünəcək."
                )
            }
        } else {
            items(events, key = { it.id }) { event ->
                val isOverdue = event.timeMillis < now
                val isSoon = !isOverdue && (event.timeMillis - now) <= 48 * 3_600_000L
                EduCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(
                                text = event.title,
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = "${event.className} • ${event.subject} • ${if (event.isQuiz) "Təkrar testi" else "Tapşırıq"}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Text(
                                text = "Son tarix: ${formatMillisDateTime(event.timeMillis)}",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                        StatusBadge(
                            text = when {
                                isOverdue -> "Müddət bitib"
                                isSoon -> "Yaxınlaşır"
                                else -> "Planlı"
                            },
                            tone = when {
                                isOverdue -> BadgeTone.ERROR
                                isSoon -> BadgeTone.WARNING
                                else -> BadgeTone.SUCCESS
                            }
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun ProfileSettingsScreen(
    profile: UserProfile,
    isDemoMode: Boolean,
    isBusy: Boolean,
    onSaveProfile: (
        fullName: String,
        subject: String?,
        gradeLevel: String?,
        notificationsEnabled: Boolean,
        darkModeEnabled: Boolean
    ) -> Unit,
    onLinkChildByCode: (String) -> Unit,
    onSignOut: () -> Unit
) {
    val context = LocalContext.current
    var fullName by remember(profile.fullName) { mutableStateOf(profile.fullName) }
    var subject by remember(profile.subject) { mutableStateOf(profile.subject ?: "") }
    var gradeLevel by remember(profile.gradeLevel) { mutableStateOf(profile.gradeLevel ?: "") }
    var notificationsEnabled by remember(profile.notificationsEnabled) { mutableStateOf(profile.notificationsEnabled) }
    var darkModeEnabled by remember(profile.darkModeEnabled) { mutableStateOf(profile.darkModeEnabled) }
    var childLinkInput by remember { mutableStateOf("") }
    var copiedNotice by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        SectionHeader(
            title = "Profil və parametrlər",
            subtitle = "${profile.roleEnum().labelAz} • ${profile.email}"
        )

        if (profile.roleEnum() == UserRole.STUDENT && !profile.studentLinkCode.isNullOrBlank()) {
            EduCard {
                Text(
                    text = "Valideyn əlaqələndirmə kodunuz",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = "Valideyniniz bu kodu öz hesabında daxil edərək sizin nəticələrinizi izləyə bilər:",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = profile.studentLinkCode,
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary
                    )
                    OutlinedButton(onClick = {
                        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                        cm.setPrimaryClip(ClipData.newPlainText("EduTrack Şagird Kodu", profile.studentLinkCode))
                        copiedNotice = true
                    }) {
                        Icon(Icons.Rounded.ContentCopy, contentDescription = "Kopyala", modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(if (copiedNotice) "Kopyalandı" else "Kopyala")
                    }
                }
            }
        }

        if (profile.roleEnum() == UserRole.PARENT && !isDemoMode) {
            EduCard {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Rounded.FamilyRestroom, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                    Text(
                        text = "Övlad bağlantısı",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold
                    )
                }
                Spacer(Modifier.height(6.dp))
                Text(
                    text = if (!profile.linkedStudentName.isNullOrBlank()) {
                        "Hazırda bağlı şagird: ${profile.linkedStudentName}"
                    } else {
                        "Övladınızın şagird hesabındakı kodu daxil edərək əlaqə yaradın."
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = childLinkInput,
                    onValueChange = { childLinkInput = it.uppercase() },
                    label = { Text("Şagird əlaqə kodu (məs: ST4829)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                Button(
                    onClick = {
                        if (childLinkInput.isNotBlank()) {
                            onLinkChildByCode(childLinkInput)
                            childLinkInput = ""
                        }
                    },
                    enabled = !isBusy && childLinkInput.trim().length >= 4,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Övladı hesaba bağla")
                }
            }
        }

        EduCard {
            Text(
                text = "Şəxsi məlumatların redaktəsi",
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold
            )
            Spacer(Modifier.height(10.dp))
            OutlinedTextField(
                value = fullName,
                onValueChange = { fullName = it },
                label = { Text("Ad və Soyad") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            if (profile.roleEnum() == UserRole.TEACHER) {
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = subject,
                    onValueChange = { subject = it },
                    label = { Text("Fənn") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            }
            if (profile.roleEnum() == UserRole.STUDENT) {
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = gradeLevel,
                    onValueChange = { gradeLevel = it },
                    label = { Text("Sinif səviyyəsi") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            }

            Spacer(Modifier.height(12.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Bildirişlər", style = MaterialTheme.typography.bodyMedium)
                Switch(checked = notificationsEnabled, onCheckedChange = { notificationsEnabled = it })
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Qaranlıq mövzu (Dark Mode)", style = MaterialTheme.typography.bodyMedium)
                Switch(checked = darkModeEnabled, onCheckedChange = { darkModeEnabled = it })
            }

            Spacer(Modifier.height(12.dp))
            Button(
                onClick = {
                    onSaveProfile(fullName, subject, gradeLevel, notificationsEnabled, darkModeEnabled)
                },
                enabled = !isBusy && fullName.trim().length >= 2,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("save_profile_button")
            ) {
                Icon(Icons.Rounded.Save, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp))
                Text("Dəyişiklikləri yadda saxla")
            }
        }

        EduCard {
            Text(
                text = "Firebase inteqrasiya qeydi",
                style = MaterialTheme.typography.titleSmall,
                fontWeight = FontWeight.Bold
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = "Google Sign-In (Credential Manager) və Cloud Firestore aktivdir. Böyük fayllar (PDF/DOCX > 1 MB) üçün Firebase Console-da Firebase Storage aktivləşdirilə bilər; hazırda təqdim edilən sənədlərin metadata və önizləmələri Firestore-da təhlükəsiz saxlanılır.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        OutlinedButton(
            onClick = onSignOut,
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp)
                .testTag("sign_out_button")
        ) {
            Icon(Icons.AutoMirrored.Rounded.Logout, contentDescription = null)
            Spacer(Modifier.width(8.dp))
            Text(if (isDemoMode) "Nümunə rejimindən çıx" else "Sistemdən çıxış")
        }
    }
}
