package com.example.ui.student

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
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
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Assignment
import androidx.compose.material.icons.rounded.AttachFile
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.model.Assignment
import com.example.data.model.Submission
import com.example.data.model.SubmissionStatus
import com.example.ui.components.BadgeTone
import com.example.ui.components.EduCard
import com.example.ui.components.EmptyStateView
import com.example.ui.components.ErrorBanner
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatusBadge
import com.example.ui.components.formatMillisDateTime
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream

@Composable
fun StudentAssignmentsScreen(
    assignments: List<Assignment>,
    submissions: List<Submission>,
    onSelectAssignment: (Assignment) -> Unit
) {
    var searchQuery by remember { mutableStateOf("") }
    var filterTab by remember { mutableStateOf("Hamısı") }
    val subByAsg = remember(submissions) { submissions.associateBy { it.assignmentId } }
    val now = System.currentTimeMillis()

    val filtered = remember(assignments, subByAsg, searchQuery, filterTab) {
        assignments.filter { asg ->
            val sub = subByAsg[asg.id]
            val matchQuery = searchQuery.isBlank() || asg.title.contains(searchQuery, true) || asg.subject.contains(searchQuery, true)
            val matchTab = when (filterTab) {
                "Gözləyən" -> sub == null
                "Təqdim edilmiş" -> sub != null && sub.statusEnum() != SubmissionStatus.GRADED
                "Qiymətləndirilmiş" -> sub?.statusEnum() == SubmissionStatus.GRADED
                "Gecikmiş" -> sub == null && now > asg.dueAtMillis
                else -> true
            }
            matchQuery && matchTab
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            SectionHeader(
                title = "Tapşırıqlarım",
                subtitle = "${assignments.size} tapşırıq • ${submissions.size} təqdimat"
            )
        }
        item {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                label = { Text("Tapşırıq və ya fənn axtar...") },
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
                listOf("Hamısı", "Gözləyən", "Təqdim edilmiş", "Qiymətləndirilmiş", "Gecikmiş").forEach { tab ->
                    FilterChip(
                        selected = filterTab == tab,
                        onClick = { filterTab = tab },
                        label = { Text(tab) }
                    )
                }
            }
        }

        if (filtered.isEmpty()) {
            item {
                EmptyStateView(
                    icon = Icons.Rounded.Assignment,
                    title = "Tapşırıq tapılmadı",
                    subtitle = "Seçilmiş filtrə uyğun tapşırıq yoxdur."
                )
            }
        } else {
            items(filtered, key = { it.id }) { asg ->
                val sub = subByAsg[asg.id]
                val isOverdue = sub == null && now > asg.dueAtMillis
                EduCard(onClick = { onSelectAssignment(asg) }) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(asg.title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                            Text("${asg.subject} • ${asg.className} • ${asg.typeEnum().labelAz}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        val (label, tone) = when {
                            sub?.statusEnum() == SubmissionStatus.GRADED -> "Bal: ${sub.score}/${asg.maxScore}" to BadgeTone.SUCCESS
                            sub?.statusEnum() == SubmissionStatus.RETURNED -> "Qaytarılıb" to BadgeTone.ERROR
                            sub != null -> sub.statusEnum().labelAz to BadgeTone.WARNING
                            isOverdue -> "Gecikib" to BadgeTone.ERROR
                            else -> "Gözləyir" to BadgeTone.PRIMARY
                        }
                        StatusBadge(text = label, tone = tone)
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "Son tarix: ${formatMillisDateTime(asg.dueAtMillis)} • Maks: ${asg.maxScore} bal",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }
}

private data class PickedAttachment(
    val name: String,
    val mimeType: String,
    val sizeBytes: Long,
    val previewPayload: String?
)

@Composable
fun AssignmentSubmitScreen(
    assignment: Assignment,
    existingSubmission: Submission?,
    isBusy: Boolean,
    onBack: () -> Unit,
    onSubmit: (
        textAnswer: String,
        attachmentName: String?,
        attachmentMimeType: String?,
        attachmentSizeBytes: Long?,
        attachmentPreview: String?
    ) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var textAnswer by remember(existingSubmission) { mutableStateOf(existingSubmission?.textAnswer ?: "") }
    var pickedAttachment by remember(existingSubmission) {
        mutableStateOf(
            existingSubmission?.attachmentName?.let {
                PickedAttachment(
                    name = it,
                    mimeType = existingSubmission.attachmentMimeType ?: "application/octet-stream",
                    sizeBytes = existingSubmission.attachmentSizeBytes ?: 0L,
                    previewPayload = existingSubmission.attachmentPreview
                )
            }
        )
    }
    var fileError by remember { mutableStateOf<String?>(null) }
    var isProcessingFile by remember { mutableStateOf(false) }

    val now = System.currentTimeMillis()
    val isPastDue = now > assignment.dueAtMillis
    val isLockedByGrade = existingSubmission?.statusEnum() == SubmissionStatus.GRADED
    val canEdit = !isLockedByGrade && (!isPastDue || assignment.allowLateSubmission)

    val documentPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            isProcessingFile = true
            fileError = null
            scope.launch {
                val result = withContext(Dispatchers.IO) {
                    extractValidatedAttachment(context, uri)
                }
                isProcessingFile = false
                result.onSuccess {
                    pickedAttachment = it
                }.onFailure { err ->
                    fileError = err.localizedMessage ?: "Fayl seçilə bilmədi."
                }
            }
        }
    }

    Column(modifier = Modifier.fillMaxSize()) {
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
                Text(assignment.title, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                Text("${assignment.subject} • ${assignment.className} • ${assignment.teacherName}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            EduCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    StatusBadge(text = assignment.typeEnum().labelAz, tone = BadgeTone.PRIMARY)
                    StatusBadge(text = "Maks: ${assignment.maxScore} bal", tone = BadgeTone.SECONDARY)
                }
                Spacer(Modifier.height(8.dp))
                Text("Tapşırığın izahı", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                Text(assignment.description, style = MaterialTheme.typography.bodyMedium)
                Spacer(Modifier.height(8.dp))
                Text("Qiymətləndirmə meyarları", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                Text(assignment.rubric.ifBlank { "Standart qiymətləndirmə" }, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(8.dp))
                Text(
                    text = "Son təhvil tarixi: ${formatMillisDateTime(assignment.dueAtMillis)}",
                    style = MaterialTheme.typography.labelMedium,
                    color = if (isPastDue) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary
                )
                if (!assignment.attachmentName.isNullOrBlank()) {
                    HorizontalDivider(Modifier.padding(vertical = 8.dp))
                    Text("Müəllimin əlavə materialı: ${assignment.attachmentName}", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
                    if (!assignment.attachmentSummary.isNullOrBlank()) {
                        Text(assignment.attachmentSummary, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }

            if (existingSubmission != null) {
                EduCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Təqdimat statusu: ${existingSubmission.statusEnum().labelAz}",
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.weight(1f)
                        )
                        if (existingSubmission.statusEnum() == SubmissionStatus.RETURNED) {
                            StatusBadge(text = "Düzəliş tələb olunur", tone = BadgeTone.ERROR)
                        }
                    }
                    if (existingSubmission.score != null) {
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "Qiymət: ${existingSubmission.score}/${assignment.maxScore}",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                    if (!existingSubmission.feedback.isNullOrBlank()) {
                        Spacer(Modifier.height(4.dp))
                        Text("Müəllim rəyi: ${existingSubmission.feedback}", style = MaterialTheme.typography.bodyMedium)
                    }
                    if (existingSubmission.revisionHistory.isNotEmpty()) {
                        Spacer(Modifier.height(6.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.History, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("Tarixçə:", style = MaterialTheme.typography.labelMedium)
                        }
                        existingSubmission.revisionHistory.forEach { entry ->
                            Text(
                                text = "• $entry",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }

            if (fileError != null) {
                ErrorBanner(message = fileError!!)
            }

            EduCard {
                Text("Cavabınızı təqdim edin", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = textAnswer,
                    onValueChange = { textAnswer = it },
                    enabled = canEdit,
                    label = { Text("Cavab mətni") },
                    minLines = 4,
                    maxLines = 8,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("submission_text_input")
                )
                Spacer(Modifier.height(10.dp))
                OutlinedButton(
                    onClick = {
                        documentPicker.launch(
                            arrayOf(
                                "application/pdf",
                                "application/msword",
                                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                                "image/jpeg",
                                "image/png"
                            )
                        )
                    },
                    enabled = canEdit && !isProcessingFile,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Rounded.AttachFile, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(
                        if (isProcessingFile) "Fayl hazırlanır..."
                        else "Fayl əlavə et (PDF, DOCX, DOC, JPG, PNG • maks 5 MB)"
                    )
                }

                if (pickedAttachment != null) {
                    val att = pickedAttachment!!
                    Spacer(Modifier.height(6.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Seçilmiş fayl: ${att.name} (${(att.sizeBytes / 1024).coerceAtLeast(1)} KB)",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.secondary,
                            modifier = Modifier.weight(1f)
                        )
                        if (canEdit) {
                            TextButton(onClick = { pickedAttachment = null }) {
                                Icon(Icons.Rounded.Close, contentDescription = "Faylı sil", modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("Sil")
                            }
                        }
                    }
                    val previewBmp = remember(att.previewPayload, att.mimeType) {
                        if (!att.previewPayload.isNullOrBlank() && att.mimeType.startsWith("image/")) {
                            runCatching {
                                val bytes = Base64.decode(att.previewPayload, Base64.DEFAULT)
                                BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
                            }.getOrNull()
                        } else null
                    }
                    if (previewBmp != null) {
                        Spacer(Modifier.height(6.dp))
                        Image(
                            bitmap = previewBmp,
                            contentDescription = "Seçilmiş şəkil önizləməsi",
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(140.dp),
                            contentScale = ContentScale.Fit
                        )
                    }
                }

                Spacer(Modifier.height(14.dp))
                if (isLockedByGrade) {
                    Text(
                        text = "Bu tapşırıq artıq müəllim tərəfindən qiymətləndirilib. Redaktə yalnız müəllim düzəlişə qaytardıqda mümkündür.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                } else if (isPastDue && !assignment.allowLateSubmission) {
                    Text(
                        text = "Son təhvil müddəti bitib və gecikmiş təqdimata icazə verilmir.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.error
                    )
                } else {
                    Button(
                        onClick = {
                            onSubmit(
                                textAnswer,
                                pickedAttachment?.name,
                                pickedAttachment?.mimeType,
                                pickedAttachment?.sizeBytes,
                                pickedAttachment?.previewPayload
                            )
                        },
                        enabled = !isBusy && !isProcessingFile && (textAnswer.isNotBlank() || pickedAttachment != null),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(50.dp)
                            .testTag("submit_assignment_btn")
                    ) {
                        Icon(Icons.Rounded.Send, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(if (existingSubmission == null) "Təqdim et" else "Yenidən təqdim et")
                    }
                }
            }
        }
    }
}

private fun extractValidatedAttachment(context: Context, uri: Uri): Result<PickedAttachment> = runCatching {
    val resolver = context.contentResolver
    val mimeType = resolver.getType(uri) ?: "application/octet-stream"
    val allowedMimes = setOf(
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "image/jpeg",
        "image/png"
    )
    var name = "fayl"
    var size = 0L
    resolver.query(uri, null, null, null, null)?.use { cursor ->
        val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
        val sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE)
        if (cursor.moveToFirst()) {
            if (nameIdx >= 0) name = cursor.getString(nameIdx) ?: "fayl"
            if (sizeIdx >= 0) size = cursor.getLong(sizeIdx)
        }
    }
    val ext = name.substringAfterLast('.', "").lowercase()
    require(mimeType in allowedMimes || ext in setOf("pdf", "doc", "docx", "jpg", "jpeg", "png")) {
        "Yalnız PDF, DOCX, DOC, JPG və PNG formatları dəstəklənir."
    }
    require(size <= 5L * 1024L * 1024L) {
        "Fayl ölçüsü 5 MB-dan böyük ola bilməz."
    }

    val preview: String? = if (mimeType.startsWith("image/")) {
        val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        resolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream, null, boundsOpts)
        }
        val maxDim = 600
        var sampleSize = 1
        while (boundsOpts.outWidth / sampleSize > maxDim * 2 || boundsOpts.outHeight / sampleSize > maxDim * 2) {
            sampleSize *= 2
        }
        val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sampleSize }
        resolver.openInputStream(uri)?.use { stream ->
            val original = BitmapFactory.decodeStream(stream, null, decodeOpts)
            if (original != null) {
                val scale = minOf(maxDim.toFloat() / original.width, maxDim.toFloat() / original.height, 1f)
                val scaled = Bitmap.createScaledBitmap(
                    original,
                    (original.width * scale).toInt().coerceAtLeast(1),
                    (original.height * scale).toInt().coerceAtLeast(1),
                    true
                )
                val baos = ByteArrayOutputStream()
                scaled.compress(Bitmap.CompressFormat.JPEG, 65, baos)
                if (scaled != original) scaled.recycle()
                original.recycle()
                Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP).take(400_000)
            } else null
        }
    } else {
        "Sənəd əlavə edildi: $name (${(size / 1024).coerceAtLeast(1)} KB)"
    }

    PickedAttachment(name = name, mimeType = mimeType, sizeBytes = size, previewPayload = preview)
}
