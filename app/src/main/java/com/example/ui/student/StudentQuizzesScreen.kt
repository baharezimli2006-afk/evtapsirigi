package com.example.ui.student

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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Quiz
import androidx.compose.material.icons.rounded.Timer
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.model.QuestionType
import com.example.data.model.Quiz
import com.example.data.model.QuizAttempt
import com.example.data.model.QuizKey
import com.example.data.model.ShowResultsMode
import com.example.data.model.StudentAnswerItem
import com.example.ui.components.BadgeTone
import com.example.ui.components.EduCard
import com.example.ui.components.EmptyStateView
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatusBadge
import com.example.ui.components.formatMillisDateTime
import com.example.ui.theme.EduError
import com.example.ui.theme.EduSuccess
import kotlinx.coroutines.delay

@Composable
fun StudentQuizzesScreen(
    currentUserId: String,
    quizzes: List<Quiz>,
    attempts: List<QuizAttempt>,
    onStartQuiz: (Quiz, QuizAttempt?) -> Unit,
    onViewAttemptResult: (Quiz, QuizAttempt) -> Unit
) {
    val attemptsByQuiz = remember(attempts) { attempts.associateBy { it.quizId } }
    val now = System.currentTimeMillis()

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            SectionHeader(
                title = "Mövzu təkrarı testləri",
                subtitle = "Hər 5 dərsdən bir biliklərin yoxlanılması"
            )
        }

        if (quizzes.isEmpty()) {
            item {
                EmptyStateView(
                    icon = Icons.Rounded.Quiz,
                    title = "Aktiv test yoxdur",
                    subtitle = "Müəlliminiz 5-dərs təkrarı testini aktivləşdirdikdə burada görünəcək."
                )
            }
        } else {
            items(quizzes, key = { it.id }) { qz ->
                val attempt = attemptsByQuiz[qz.id]
                val retryAllowed = currentUserId in qz.allowedRetryStudentIds
                val isOpen = qz.published && now in qz.startAtMillis..qz.endAtMillis

                EduCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(qz.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                            Text("${qz.subject} • ${qz.className} • ${qz.lessonRange}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        if (attempt != null) {
                            StatusBadge(text = "${attempt.totalScore}/${attempt.maxScore} (${attempt.percentage}%)", tone = BadgeTone.SUCCESS)
                        } else if (isOpen) {
                            StatusBadge(text = "Aktiv", tone = BadgeTone.PRIMARY)
                        } else {
                            StatusBadge(text = "Bağlı", tone = BadgeTone.NEUTRAL)
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "${qz.questions.size} sual • Müddət: ${qz.timeLimitMinutes} dəq • Bitmə: ${formatMillisDateTime(qz.endAtMillis)}",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (attempt == null || retryAllowed) {
                            Button(
                                onClick = { onStartQuiz(qz, attempt) },
                                enabled = isOpen,
                                modifier = Modifier
                                    .weight(1f)
                                    .testTag("start_quiz_${qz.id}")
                            ) {
                                Text(if (attempt == null) "Testə başla" else "Yenidən həll et")
                            }
                        }
                        if (attempt != null) {
                            OutlinedButton(
                                onClick = { onViewAttemptResult(qz, attempt) },
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Nəticəyə bax")
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun QuizTakerScreen(
    quiz: Quiz,
    existingAttempt: QuizAttempt?,
    isBusy: Boolean,
    onBack: () -> Unit,
    onSubmitQuiz: (
        draftAnswers: Map<String, StudentAnswerItem>,
        startedAtMillis: Long,
        onResult: (QuizAttempt) -> Unit
    ) -> Unit
) {
    val startedAtMillis = remember(quiz.id) { System.currentTimeMillis() }
    var remainingSeconds by remember(quiz.id) { mutableLongStateOf(quiz.timeLimitMinutes * 60L) }
    val answers = remember(quiz.id) { mutableStateMapOf<String, StudentAnswerItem>() }
    var submittedFlag by remember { mutableStateOf(false) }

    // Countdown timer with automatic submission upon timeout
    LaunchedEffect(quiz.id, submittedFlag) {
        while (!submittedFlag && remainingSeconds > 0L) {
            delay(1000L)
            remainingSeconds--
            if (remainingSeconds <= 0L && !submittedFlag) {
                submittedFlag = true
                onSubmitQuiz(answers.toMap(), startedAtMillis) {}
            }
        }
    }

    val mins = remainingSeconds / 60L
    val secs = remainingSeconds % 60L

    Column(modifier = Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Çıx")
                }
                Column {
                    Text(quiz.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Text("${quiz.questions.size} sual • Cavab açarı test aktiv ikən gizlidir", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            StatusBadge(
                text = String.format("%02d:%02d", mins, secs),
                tone = if (remainingSeconds < 60L) BadgeTone.ERROR else BadgeTone.PRIMARY
            )
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            itemsIndexed(quiz.questions, key = { _, q -> q.id }) { idx, q ->
                val current = answers[q.id] ?: StudentAnswerItem(questionId = q.id, maxPoints = q.points)
                EduCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("Sual ${idx + 1} • ${q.topic}", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                        Text("${q.points} bal", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(q.text, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.height(10.dp))

                    when (q.typeEnum()) {
                        QuestionType.SINGLE_CHOICE, QuestionType.TRUE_FALSE -> {
                            q.options.forEachIndexed { oIdx, optText ->
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    RadioButton(
                                        selected = oIdx.toLong() in current.selectedIndices,
                                        onClick = {
                                            answers[q.id] = current.copy(selectedIndices = listOf(oIdx.toLong()))
                                        }
                                    )
                                    Text(optText, style = MaterialTheme.typography.bodyMedium)
                                }
                            }
                        }

                        QuestionType.MULTI_CHOICE -> {
                            q.options.forEachIndexed { oIdx, optText ->
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Checkbox(
                                        checked = oIdx.toLong() in current.selectedIndices,
                                        onCheckedChange = { checked ->
                                            val updated = if (checked) {
                                                (current.selectedIndices + oIdx.toLong()).distinct()
                                            } else {
                                                current.selectedIndices - oIdx.toLong()
                                            }
                                            answers[q.id] = current.copy(selectedIndices = updated)
                                        }
                                    )
                                    Text(optText, style = MaterialTheme.typography.bodyMedium)
                                }
                            }
                        }

                        QuestionType.FILL_BLANK, QuestionType.OPEN_ENDED -> {
                            OutlinedTextField(
                                value = current.textAnswer,
                                onValueChange = { answers[q.id] = current.copy(textAnswer = it) },
                                label = { Text(if (q.typeEnum() == QuestionType.FILL_BLANK) "Boşluğu doldurun" else "Ətraflı cavabınız") },
                                maxLines = if (q.typeEnum() == QuestionType.OPEN_ENDED) 4 else 1,
                                modifier = Modifier.fillMaxWidth()
                            )
                        }

                        QuestionType.MATCHING -> {
                            q.options.forEach { leftItem ->
                                Text(leftItem, style = MaterialTheme.typography.labelLarge, fontWeight = FontWeight.Bold)
                                @OptIn(ExperimentalLayoutApi::class)
                                FlowRow(
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    q.matchRightOptions.forEach { rightItem ->
                                        FilterChip(
                                            selected = current.matchingAnswers[leftItem] == rightItem,
                                            onClick = {
                                                val updatedMap = current.matchingAnswers.toMutableMap().apply {
                                                    put(leftItem, rightItem)
                                                }
                                                answers[q.id] = current.copy(matchingAnswers = updatedMap)
                                            },
                                            label = { Text(rightItem) }
                                        )
                                    }
                                }
                                Spacer(Modifier.height(6.dp))
                            }
                        }
                    }
                }
            }

            item {
                Button(
                    onClick = {
                        if (!submittedFlag) {
                            submittedFlag = true
                            onSubmitQuiz(answers.toMap(), startedAtMillis) {}
                        }
                    },
                    enabled = !isBusy && !submittedFlag,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp)
                        .testTag("submit_quiz_btn")
                ) {
                    Icon(Icons.Rounded.Timer, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text("Testi bitir və göndər")
                }
            }
        }
    }
}

@Composable
fun QuizResultDetailScreen(
    quiz: Quiz,
    attempt: QuizAttempt,
    loadQuizKey: suspend (String) -> QuizKey?,
    onBack: () -> Unit
) {
    var quizKey by remember { mutableStateOf<QuizKey?>(null) }
    var isLoadingKey by remember { mutableStateOf(false) }
    val now = System.currentTimeMillis()
    val canShowAnswerKey = quiz.resultsModeEnum() == ShowResultsMode.IMMEDIATE || now > quiz.endAtMillis

    LaunchedEffect(quiz.id, canShowAnswerKey) {
        if (canShowAnswerKey) {
            isLoadingKey = true
            quizKey = loadQuizKey(quiz.id)
            isLoadingKey = false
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
            Text("Test nəticəsi", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                EduCard {
                    Text(quiz.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "Nəticə: ${attempt.totalScore}/${attempt.maxScore} (${attempt.percentage}%)",
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.Bold,
                        color = if (attempt.percentage >= 70) EduSuccess else EduError
                    )
                    Text(
                        text = "Status: ${attempt.statusEnum().labelAz} • Cəhd #${attempt.attemptNumber}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    if (!canShowAnswerKey) {
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "Cavab açarı testin bitmə tarixindən (${formatMillisDateTime(quiz.endAtMillis)}) sonra görünəcək.",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.secondary
                        )
                    }
                }
            }

            if (canShowAnswerKey) {
                if (isLoadingKey) {
                    item {
                        EduCard {
                            Text(
                                text = "Cavab açarı yüklənir...",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
                val answerMap = attempt.answers.associateBy { it.questionId }
                val keyMap = quizKey?.answers?.associateBy { it.questionId } ?: emptyMap()

                itemsIndexed(quiz.questions) { idx, q ->
                    val ans = answerMap[q.id]
                    val key = keyMap[q.id]
                    val isOk = ans?.correct == true
                    val studentAnswerText = when (q.typeEnum()) {
                        QuestionType.SINGLE_CHOICE, QuestionType.MULTI_CHOICE, QuestionType.TRUE_FALSE ->
                            ans?.selectedIndices?.mapNotNull { q.options.getOrNull(it.toInt()) }?.joinToString(", ").orEmpty()
                        QuestionType.FILL_BLANK, QuestionType.OPEN_ENDED -> ans?.textAnswer.orEmpty()
                        QuestionType.MATCHING -> ans?.matchingAnswers?.entries?.joinToString { "${it.key} -> ${it.value}" }.orEmpty()
                    }
                    EduCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("Sual ${idx + 1} (${q.topic})", style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(1f))
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = if (isOk) Icons.Rounded.CheckCircle else Icons.Rounded.Close,
                                    contentDescription = null,
                                    tint = if (isOk) EduSuccess else EduError
                                )
                                Spacer(Modifier.width(4.dp))
                                Text("${ans?.earnedPoints ?: 0}/${q.points}", fontWeight = FontWeight.Bold)
                            }
                        }
                        Spacer(Modifier.height(4.dp))
                        Text(q.text, style = MaterialTheme.typography.titleSmall)
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "Sizin cavabınız: ${studentAnswerText.ifBlank { "Cavab verilməyib" }}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        if (key != null) {
                            HorizontalDivider(Modifier.padding(vertical = 6.dp))
                            val expectedLabel = when (q.typeEnum()) {
                                QuestionType.SINGLE_CHOICE, QuestionType.MULTI_CHOICE, QuestionType.TRUE_FALSE ->
                                    key.correctIndices.mapNotNull { q.options.getOrNull(it.toInt()) }.joinToString(", ")
                                QuestionType.FILL_BLANK -> key.correctText
                                QuestionType.MATCHING -> key.matchingPairs.entries.joinToString { "${it.key} -> ${it.value}" }
                                QuestionType.OPEN_ENDED -> "Müəllim tərəfindən yoxlanılır"
                            }
                            Text(
                                text = "Düzgün cavab: $expectedLabel",
                                style = MaterialTheme.typography.bodySmall,
                                color = EduSuccess,
                                fontWeight = FontWeight.Medium
                            )
                        }
                    }
                }
            }
        }
    }
}
