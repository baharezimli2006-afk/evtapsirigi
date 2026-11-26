package com.example.ui.teacher

import android.graphics.BitmapFactory
import android.provider.OpenableColumns
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AttachFile
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Grading
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.UploadFile
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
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
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.model.Assignment
import com.example.data.model.AssignmentType
import com.example.data.model.Classroom
import com.example.data.model.Submission
import com.example.data.model.SubmissionStatus
import com.example.ui.components.BadgeTone
import com.example.ui.components.EduCard
import com.example.ui.components.EmptyStateView
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatusBadge
import com.example.ui.components.formatMillisDateTime

@Composable
fun TeacherGradingScreen(
    classrooms: List<Classroom>,
    assignments: List<Assignment>,
    submissions: List<Submission>,
    isBusy: Boolean,
    onOpenCreateAssignment: () -> Unit,
    onGradeSubmission: (Submission, Long?, String, Boolean) -> Unit
) {
    var selectedTab by remember { mutableIntStateOf(0) } // 0 = Təqdimatlar, 1 = Verilmiş tapşırıqlar
    var searchQuery by remember { mutableStateOf("") }
    var statusFilter by remember { mutableStateOf("Hamısı") }
    var selectedAssignmentFilterId by remember { mutableStateOf<String?>(null) }
    var gradingTarget by remember { mutableStateOf<Submission?>(null) }

    val filteredSubs = remember(submissions, searchQuery, statusFilter, selectedAssignmentFilterId) {
        submissions.filter { sub ->
            val matchAsg = selectedAssignmentFilterId == null || sub.assignmentId == selectedAssignmentFilterId
            val matchQuery = searchQuery.isBlank() ||
                sub.studentName.contains(searchQuery, true) ||
                sub.assignmentTitle.contains(searchQuery, true) ||
                sub.subject.contains(searchQuery, true)
            val matchStatus = when (statusFilter) {
                "Yoxlanılmamış" -> sub.statusEnum() == SubmissionStatus.SUBMITTED || sub.statusEnum() == SubmissionStatus.RESUBMITTED
                "Qiymətləndirilmiş" -> sub.statusEnum() == SubmissionStatus.GRADED
                "Qaytarılmış" -> sub.statusEnum() == SubmissionStatus.RETURNED
                else -> true
            }
            matchAsg && matchQuery && matchStatus
        }
    }

    val filteredAssignments = remember(assignments, searchQuery) {
        assignments.filter {
            searchQuery.isBlank() || it.title.contains(searchQuery, true) || it.subject.contains(searchQuery, true)
        }
    }

    Scaffold(
        floatingActionButton = {
            if (classrooms.isNotEmpty()) {
                FloatingActionButton(
                    onClick = onOpenCreateAssignment,
                    modifier = Modifier.testTag("fab_create_assignment")
                ) {
                    Icon(Icons.Rounded.Add, contentDescription = "Yeni tapşırıq yarat")
                }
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
                    title = "Tapşırıqlar və qiymətləndirmə",
                    subtitle = "${submissions.size} təqdimat • ${assignments.size} tapşırıq"
                )
            }

            item {
                @OptIn(ExperimentalLayoutApi::class)
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    FilterChip(
                        selected = selectedTab == 0,
                        onClick = { selectedTab = 0 },
                        label = { Text("Təqdim edilmiş işlər") }
                    )
                    FilterChip(
                        selected = selectedTab == 1,
                        onClick = { selectedTab = 1 },
                        label = { Text("Verilmiş tapşırıqlar") }
                    )
                }
            }

            item {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    label = { Text("Axtar (şagird, tapşırıq, fənn)...") },
                    leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            }

            if (selectedTab == 0) {
                item {
                    @OptIn(ExperimentalLayoutApi::class)
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        listOf("Hamısı", "Yoxlanılmamış", "Qiymətləndirilmiş", "Qaytarılmış").forEach { st ->
                            FilterChip(
                                selected = statusFilter == st,
                                onClick = { statusFilter = st },
                                label = { Text(st) }
                            )
                        }
                        if (selectedAssignmentFilterId != null) {
                            val asgName = assignments.firstOrNull { it.id == selectedAssignmentFilterId }?.title ?: "Tapşırıq"
                            FilterChip(
                                selected = true,
                                onClick = { selectedAssignmentFilterId = null },
                                label = { Text("$asgName ✕") }
                            )
                        }
                    }
                }

                if (filteredSubs.isEmpty()) {
                    item {
                        EmptyStateView(
                            icon = Icons.Rounded.Grading,
                            title = "Təqdimat tapılmadı",
                            subtitle = "Şagirdlər tapşırıq göndərdikdə burada yoxlaya biləcəksiniz."
                        )
                    }
                } else {
                    items(filteredSubs, key = { it.id }) { sub ->
                        EduCard(onClick = { gradingTarget = sub }) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(sub.studentName, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                    Text(
                                        text = "${sub.assignmentTitle} • ${sub.className}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                val tone = when (sub.statusEnum()) {
                                    SubmissionStatus.GRADED -> BadgeTone.SUCCESS
                                    SubmissionStatus.RETURNED -> BadgeTone.ERROR
                                    else -> BadgeTone.WARNING
                                }
                                StatusBadge(text = sub.statusEnum().labelAz, tone = tone)
                            }
                            Spacer(Modifier.height(6.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = "Təqdim: ${formatMillisDateTime(sub.submittedAtMillis)}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                Text(
                                    text = if (sub.score != null) "Qiymət: ${sub.score}/${sub.maxScore}" else "Qiymət: —",
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = MaterialTheme.colorScheme.primary
                                )
                            }
                            if (!sub.attachmentName.isNullOrBlank()) {
                                Spacer(Modifier.height(4.dp))
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Rounded.AttachFile, contentDescription = null, modifier = Modifier.size(16.dp), tint = MaterialTheme.colorScheme.secondary)
                                    Spacer(Modifier.width(4.dp))
                                    Text(
                                        text = sub.attachmentName,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.secondary
                                    )
                                }
                            }
                            if (!sub.feedback.isNullOrBlank()) {
                                Spacer(Modifier.height(4.dp))
                                Text(
                                    text = "Rəy: ${sub.feedback}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }
                }
            } else {
                if (filteredAssignments.isEmpty()) {
                    item {
                        EmptyStateView(
                            icon = Icons.Rounded.Add,
                            title = "Tapşırıq yoxdur",
                            subtitle = "Siniflərinizə yeni tapşırıq yaratmaq üçün + düyməsini sıxın."
                        )
                    }
                } else {
                    items(filteredAssignments, key = { it.id }) { asg ->
                        val asgSubs = submissions.filter { it.assignmentId == asg.id }
                        val pending = asgSubs.count {
                            it.statusEnum() == SubmissionStatus.SUBMITTED || it.statusEnum() == SubmissionStatus.RESUBMITTED
                        }
                        EduCard(onClick = {
                            selectedAssignmentFilterId = asg.id
                            statusFilter = "Hamısı"
                            selectedTab = 0
                        }) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(asg.title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                                StatusBadge(text = "${asg.className} • ${asg.maxScore} bal", tone = BadgeTone.PRIMARY)
                            }
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = "${asg.subject} • ${asg.typeEnum().labelAz} • Mövzu: ${asg.topic}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Spacer(Modifier.height(4.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = "Son tarix: ${formatMillisDateTime(asg.dueAtMillis)}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.primary
                                )
                                Text(
                                    text = "${asgSubs.size} təqdimat" + if (pending > 0) " ($pending gözləyir)" else "",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.secondary
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    if (gradingTarget != null) {
        GradingDialog(
            submission = gradingTarget!!,
            isBusy = isBusy,
            onDismiss = { gradingTarget = null },
            onSubmit = { score, feedback, returnForRev ->
                onGradeSubmission(gradingTarget!!, score, feedback, returnForRev)
                gradingTarget = null
            }
        )
    }
}

@Composable
private fun GradingDialog(
    submission: Submission,
    isBusy: Boolean,
    onDismiss: () -> Unit,
    onSubmit: (Long?, String, Boolean) -> Unit
) {
    var scoreText by remember { mutableStateOf(submission.score?.toString() ?: "") }
    var feedback by remember { mutableStateOf(submission.feedback ?: "") }

    val decodedBitmap = remember(submission.attachmentPreview) {
        val preview = submission.attachmentPreview
        if (!preview.isNullOrBlank() && submission.attachmentMimeType?.startsWith("image/") == true) {
            runCatching {
                val bytes = Base64.decode(preview, Base64.DEFAULT)
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
            }.getOrNull()
        } else null
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Təqdimatı yoxla") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("${submission.studentName} • ${submission.assignmentTitle}", fontWeight = FontWeight.Bold)
                if (submission.late) {
                    StatusBadge(text = "Gecikmiş təqdimat", tone = BadgeTone.ERROR)
                }
                if (submission.textAnswer.isNotBlank()) {
                    Text("Şagirdin cavabı:", style = MaterialTheme.typography.labelMedium)
                    Text(submission.textAnswer, style = MaterialTheme.typography.bodySmall)
                }
                if (!submission.attachmentName.isNullOrBlank()) {
                    Text(
                        text = "Yüklənmiş fayl: ${submission.attachmentName} (${(submission.attachmentSizeBytes ?: 0L) / 1024} KB)",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.secondary
                    )
                }
                if (decodedBitmap != null) {
                    Image(
                        bitmap = decodedBitmap,
                        contentDescription = "Yüklənmiş şəkil önizləməsi",
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(160.dp),
                        contentScale = ContentScale.Fit
                    )
                } else if (!submission.attachmentPreview.isNullOrBlank() && submission.attachmentMimeType?.startsWith("image/") != true) {
                    Text(
                        text = "Fayl xülasəsi: ${submission.attachmentPreview.take(300)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }

                HorizontalDivider()
                OutlinedTextField(
                    value = scoreText,
                    onValueChange = { scoreText = it.filter { ch -> ch.isDigit() } },
                    label = { Text("Bal (0 – ${submission.maxScore})") },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("grading_score_input")
                )
                OutlinedTextField(
                    value = feedback,
                    onValueChange = { feedback = it },
                    label = { Text("Müəllimin yazılı rəyi") },
                    maxLines = 3,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("grading_feedback_input")
                )

                if (submission.revisionHistory.isNotEmpty()) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Rounded.History, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text("Dəyişiklik tarixçəsi:", style = MaterialTheme.typography.labelMedium)
                    }
                    submission.revisionHistory.forEach { entry ->
                        Text("• $entry", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        },
        confirmButton = {
            @OptIn(ExperimentalLayoutApi::class)
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                OutlinedButton(
                    onClick = {
                        onSubmit(scoreText.toLongOrNull(), feedback.ifBlank { "Zəhmət olmasa düzəliş edib yenidən göndərin." }, true)
                    },
                    enabled = !isBusy
                ) { Text("Qaytar") }
                Button(
                    onClick = {
                        val score = scoreText.toLongOrNull()?.coerceIn(0L, submission.maxScore)
                        if (score != null) {
                            onSubmit(score, feedback, false)
                        }
                    },
                    enabled = !isBusy && scoreText.toLongOrNull() in 0L..submission.maxScore,
                    modifier = Modifier.testTag("confirm_grade_btn")
                ) { Text("Təsdiqlə") }
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Bağla") }
        }
    )
}

@Composable
fun CreateAssignmentDialog(
    classrooms: List<Classroom>,
    defaultSubject: String,
    isBusy: Boolean,
    onDismiss: () -> Unit,
    onCreate: (
        selectedClassrooms: List<Classroom>,
        title: String,
        subject: String,
        topic: String,
        description: String,
        type: AssignmentType,
        dueAtMillis: Long,
        maxScore: Long,
        rubric: String,
        allowLate: Boolean,
        attachmentName: String?,
        attachmentSummary: String?
    ) -> Unit
) {
    var title by remember { mutableStateOf("") }
    var subject by remember { mutableStateOf(defaultSubject.ifBlank { classrooms.firstOrNull()?.subject ?: "Biologiya" }) }
    var selectedClassIds by remember { mutableStateOf(setOfNotNull(classrooms.firstOrNull()?.id)) }
    var topic by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var assignmentType by remember { mutableStateOf(AssignmentType.WRITTEN) }
    var daysUntilDue by remember { mutableStateOf("3") }
    var maxScore by remember { mutableStateOf("10") }
    var rubric by remember { mutableStateOf("Elmi dəqiqlik, tam izah və səliqəli tərtibat.") }
    var allowLate by remember { mutableStateOf(true) }
    val context = androidx.compose.ui.platform.LocalContext.current
    var materialName by remember { mutableStateOf("") }
    var materialSummary by remember { mutableStateOf("") }

    val materialPicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            var displayName = "material_fayli"
            var sizeBytes = 0L
            context.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
                val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                val sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE)
                if (cursor.moveToFirst()) {
                    if (nameIdx >= 0) displayName = cursor.getString(nameIdx) ?: displayName
                    if (sizeIdx >= 0) sizeBytes = cursor.getLong(sizeIdx)
                }
            }
            materialName = displayName
            if (materialSummary.isBlank()) {
                materialSummary = "Fayl əlavə edilib (${(sizeBytes / 1024).coerceAtLeast(1)} KB)"
            }
        }
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Yeni tapşırıq yarat") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Tapşırığın adı") },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("assignment_title_input")
                )
                OutlinedTextField(
                    value = subject,
                    onValueChange = { subject = it },
                    label = { Text("Fənn") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Text("Sinif seçimi (bir və ya bir neçə):", style = MaterialTheme.typography.labelMedium)
                classrooms.forEach { cls ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(
                            checked = cls.id in selectedClassIds,
                            onCheckedChange = { checked ->
                                selectedClassIds = if (checked) selectedClassIds + cls.id else selectedClassIds - cls.id
                            }
                        )
                        Text("${cls.name} (${cls.subject})", style = MaterialTheme.typography.bodySmall)
                    }
                }
                OutlinedTextField(
                    value = topic,
                    onValueChange = { topic = it },
                    label = { Text("Mövzu") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = description,
                    onValueChange = { description = it },
                    label = { Text("Ətraflı izah") },
                    maxLines = 3,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("assignment_desc_input")
                )
                Text("Tapşırıq növü:", style = MaterialTheme.typography.labelMedium)
                @OptIn(ExperimentalLayoutApi::class)
                FlowRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    AssignmentType.entries.forEach { type ->
                        FilterChip(
                            selected = assignmentType == type,
                            onClick = { assignmentType = type },
                            label = { Text(type.labelAz) }
                        )
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = daysUntilDue,
                        onValueChange = { daysUntilDue = it.filter { c -> c.isDigit() } },
                        label = { Text("Neçə günə?") },
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = maxScore,
                        onValueChange = { maxScore = it.filter { c -> c.isDigit() } },
                        label = { Text("Maks. bal") },
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                }
                OutlinedTextField(
                    value = rubric,
                    onValueChange = { rubric = it },
                    label = { Text("Qiymətləndirmə meyarları") },
                    maxLines = 2,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Gecikmiş təqdimata icazə ver", style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                    Switch(checked = allowLate, onCheckedChange = { allowLate = it })
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedButton(
                        onClick = {
                            materialPicker.launch(
                                arrayOf(
                                    "application/pdf",
                                    "application/msword",
                                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                                    "image/*"
                                )
                            )
                        },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Rounded.UploadFile, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(4.dp))
                        Text("Fayl seç")
                    }
                    if (materialName.isNotBlank()) {
                        OutlinedButton(onClick = { materialName = ""; materialSummary = "" }) {
                            Icon(Icons.Rounded.Close, contentDescription = "Faylı sil", modifier = Modifier.size(16.dp))
                        }
                    }
                }
                OutlinedTextField(
                    value = materialName,
                    onValueChange = { materialName = it },
                    label = { Text("Əlavə material adı (istəyə bağlı)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                if (materialName.isNotBlank()) {
                    OutlinedTextField(
                        value = materialSummary,
                        onValueChange = { materialSummary = it },
                        label = { Text("Material izahı / qısa xülasə") },
                        maxLines = 2,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val chosen = classrooms.filter { it.id in selectedClassIds }
                    val days = daysUntilDue.toLongOrNull()?.coerceIn(1L, 90L) ?: 3L
                    val dueMillis = System.currentTimeMillis() + days * 86_400_000L
                    val maxS = maxScore.toLongOrNull()?.coerceIn(1L, 1000L) ?: 10L
                    onCreate(
                        chosen, title, subject, topic, description, assignmentType,
                        dueMillis, maxS, rubric, allowLate,
                        materialName.takeIf { it.isNotBlank() },
                        materialSummary.takeIf { it.isNotBlank() }
                    )
                },
                enabled = !isBusy && selectedClassIds.isNotEmpty() && title.trim().length >= 2 && description.trim().length >= 2,
                modifier = Modifier.testTag("confirm_create_assignment_btn")
            ) {
                Text("Paylaş")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Ləğv et") }
        }
    )
}
