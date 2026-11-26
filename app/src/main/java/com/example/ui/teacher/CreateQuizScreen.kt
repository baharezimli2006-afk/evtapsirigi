package com.example.ui.teacher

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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.model.Classroom
import com.example.data.model.QuestionType
import com.example.data.model.QuizAnswerKeyItem
import com.example.data.model.QuizQuestion
import com.example.data.model.ShowResultsMode
import com.example.ui.components.EduCard

private data class DraftQuestionState(
    val id: String,
    var text: String = "",
    var type: QuestionType = QuestionType.SINGLE_CHOICE,
    var topic: String = "",
    var points: String = "5",
    var opt1: String = "",
    var opt2: String = "",
    var opt3: String = "",
    var opt4: String = "",
    var correctIndices: Set<Int> = setOf(0),
    var correctFillText: String = "",
    var matchLeft1: String = "",
    var matchRight1: String = "",
    var matchLeft2: String = "",
    var matchRight2: String = ""
)

@Composable
fun CreateQuizScreen(
    classrooms: List<Classroom>,
    initialClassroom: Classroom?,
    isBusy: Boolean,
    onBack: () -> Unit,
    onSaveQuiz: (
        classroom: Classroom,
        title: String,
        lessonRange: String,
        timeLimitMinutes: Long,
        startAtMillis: Long,
        endAtMillis: Long,
        showResultsMode: ShowResultsMode,
        questionsWithKeys: List<Pair<QuizQuestion, QuizAnswerKeyItem>>
    ) -> Unit
) {
    var selectedClassroom by remember { mutableStateOf(initialClassroom ?: classrooms.firstOrNull()) }
    var title by remember { mutableStateOf("") }
    var lessonRange by remember {
        val count = (initialClassroom ?: classrooms.firstOrNull())?.lessonCount ?: 5L
        val start = ((count - 1).coerceAtLeast(0L) / 5L) * 5L + 1L
        mutableStateOf("Dərs $start–${start + 4}")
    }
    var timeLimitText by remember { mutableStateOf("15") }
    var durationDaysText by remember { mutableStateOf("7") }
    var showResultsMode by remember { mutableStateOf(ShowResultsMode.IMMEDIATE) }

    val draftQuestions = remember {
        mutableStateListOf(
            DraftQuestionState(
                id = "q_1",
                topic = initialClassroom?.subject ?: "Ümumi mövzu"
            )
        )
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
            Text(
                text = "5-Dərslik Mövzu Təkrarı Testi",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold
            )
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                EduCard {
                    Text("Test parametrləri", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(8.dp))
                    Text("Sinif:", style = MaterialTheme.typography.labelMedium)
                    @OptIn(ExperimentalLayoutApi::class)
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        classrooms.forEach { cls ->
                            FilterChip(
                                selected = selectedClassroom?.id == cls.id,
                                onClick = { selectedClassroom = cls },
                                label = { Text("${cls.name} (${cls.subject})") }
                            )
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = title,
                        onValueChange = { title = it },
                        label = { Text("Testin adı (məs: Qan dövranı sistemi)") },
                        singleLine = true,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("quiz_title_input")
                    )
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = lessonRange,
                        onValueChange = { lessonRange = it },
                        label = { Text("Əhatə etdiyi dərslər") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = timeLimitText,
                            onValueChange = { timeLimitText = it.filter { c -> c.isDigit() } },
                            label = { Text("Vaxt (dəq)") },
                            singleLine = true,
                            modifier = Modifier.weight(1f)
                        )
                        OutlinedTextField(
                            value = durationDaysText,
                            onValueChange = { durationDaysText = it.filter { c -> c.isDigit() } },
                            label = { Text("Aktiv (gün)") },
                            singleLine = true,
                            modifier = Modifier.weight(1f)
                        )
                    }
                    Spacer(Modifier.height(8.dp))
                    Text("Nəticələrin göstərilmə qaydası:", style = MaterialTheme.typography.labelMedium)
                    @OptIn(ExperimentalLayoutApi::class)
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        ShowResultsMode.entries.forEach { mode ->
                            FilterChip(
                                selected = showResultsMode == mode,
                                onClick = { showResultsMode = mode },
                                label = { Text(mode.labelAz) }
                            )
                        }
                    }
                }
            }

            itemsIndexed(draftQuestions, key = { _, item -> item.id }) { index, q ->
                var refreshKey by remember { mutableStateOf(0) }
                // Force recomposition on state mutation via refreshKey read
                val unused = refreshKey
                EduCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Sual ${index + 1}", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        if (draftQuestions.size > 1) {
                            IconButton(onClick = { draftQuestions.removeAt(index) }) {
                                Icon(Icons.Rounded.Delete, contentDescription = "Sualı sil")
                            }
                        }
                    }

                    @OptIn(ExperimentalLayoutApi::class)
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        QuestionType.entries.forEach { qt ->
                            FilterChip(
                                selected = q.type == qt,
                                onClick = {
                                    q.type = qt
                                    if (qt == QuestionType.TRUE_FALSE) {
                                        q.opt1 = "Doğru"
                                        q.opt2 = "Yanlış"
                                        q.correctIndices = setOf(0)
                                    }
                                    refreshKey++
                                },
                                label = { Text(qt.labelAz) }
                            )
                        }
                    }

                    Spacer(Modifier.height(6.dp))
                    OutlinedTextField(
                        value = q.text,
                        onValueChange = { q.text = it; refreshKey++ },
                        label = { Text("Sualın mətni") },
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(6.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = q.topic,
                            onValueChange = { q.topic = it; refreshKey++ },
                            label = { Text("Mövzu") },
                            singleLine = true,
                            modifier = Modifier.weight(1.4f)
                        )
                        OutlinedTextField(
                            value = q.points,
                            onValueChange = { q.points = it.filter { c -> c.isDigit() }; refreshKey++ },
                            label = { Text("Bal") },
                            singleLine = true,
                            modifier = Modifier.weight(0.6f)
                        )
                    }

                    Spacer(Modifier.height(8.dp))
                    when (q.type) {
                        QuestionType.SINGLE_CHOICE, QuestionType.MULTI_CHOICE, QuestionType.TRUE_FALSE -> {
                            val optionFields = if (q.type == QuestionType.TRUE_FALSE) {
                                listOf("Doğru" to 0, "Yanlış" to 1)
                            } else {
                                listOf(q.opt1 to 0, q.opt2 to 1, q.opt3 to 2, q.opt4 to 3)
                            }
                            optionFields.forEach { (optVal, optIdx) ->
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    if (q.type == QuestionType.MULTI_CHOICE) {
                                        Checkbox(
                                            checked = optIdx in q.correctIndices,
                                            onCheckedChange = { checked ->
                                                q.correctIndices = if (checked) q.correctIndices + optIdx else q.correctIndices - optIdx
                                                refreshKey++
                                            }
                                        )
                                    } else {
                                        RadioButton(
                                            selected = optIdx in q.correctIndices,
                                            onClick = { q.correctIndices = setOf(optIdx); refreshKey++ }
                                        )
                                    }
                                    if (q.type == QuestionType.TRUE_FALSE) {
                                        Text(optVal)
                                    } else {
                                        OutlinedTextField(
                                            value = optVal,
                                            onValueChange = { newText ->
                                                when (optIdx) {
                                                    0 -> q.opt1 = newText
                                                    1 -> q.opt2 = newText
                                                    2 -> q.opt3 = newText
                                                    3 -> q.opt4 = newText
                                                }
                                                refreshKey++
                                            },
                                            label = { Text("Variant ${optIdx + 1}") },
                                            singleLine = true,
                                            modifier = Modifier.fillMaxWidth()
                                        )
                                    }
                                }
                            }
                        }

                        QuestionType.FILL_BLANK -> {
                            OutlinedTextField(
                                value = q.correctFillText,
                                onValueChange = { q.correctFillText = it; refreshKey++ },
                                label = { Text("Düzgün söz / ifadə") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                        }

                        QuestionType.MATCHING -> {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedTextField(
                                    value = q.matchLeft1,
                                    onValueChange = { q.matchLeft1 = it; refreshKey++ },
                                    label = { Text("1-ci sol") },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f)
                                )
                                OutlinedTextField(
                                    value = q.matchRight1,
                                    onValueChange = { q.matchRight1 = it; refreshKey++ },
                                    label = { Text("1-ci uyğun") },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                            Spacer(Modifier.height(6.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedTextField(
                                    value = q.matchLeft2,
                                    onValueChange = { q.matchLeft2 = it; refreshKey++ },
                                    label = { Text("2-ci sol") },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f)
                                )
                                OutlinedTextField(
                                    value = q.matchRight2,
                                    onValueChange = { q.matchRight2 = it; refreshKey++ },
                                    label = { Text("2-ci uyğun") },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }

                        QuestionType.OPEN_ENDED -> {
                            Text(
                                text = "Açıq tipli suallar müəllim tərəfindən qiymətləndiriləcək.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }

            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedButton(
                        onClick = {
                            draftQuestions.add(
                                DraftQuestionState(
                                    id = "q_${draftQuestions.size + 1}_${System.currentTimeMillis() % 1000}",
                                    topic = selectedClassroom?.subject ?: "Mövzu"
                                )
                            )
                        },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Rounded.Add, contentDescription = null)
                        Spacer(Modifier.width(4.dp))
                        Text("Sual əlavə et")
                    }

                    Button(
                        onClick = {
                            val cls = selectedClassroom ?: return@Button
                            val now = System.currentTimeMillis()
                            val days = durationDaysText.toLongOrNull()?.coerceIn(1L, 60L) ?: 7L
                            val timeLimit = timeLimitText.toLongOrNull()?.coerceIn(1L, 180L) ?: 15L
                            val built = draftQuestions.mapNotNull { dq ->
                                if (dq.text.isBlank()) return@mapNotNull null
                                val pts = dq.points.toLongOrNull()?.coerceIn(1L, 100L) ?: 5L
                                when (dq.type) {
                                    QuestionType.TRUE_FALSE -> {
                                        val opts = listOf("Doğru", "Yanlış")
                                        QuizQuestion(dq.id, dq.text, dq.type.name, opts, emptyList(), dq.topic, pts) to
                                            QuizAnswerKeyItem(dq.id, correctIndices = dq.correctIndices.map { it.toLong() })
                                    }
                                    QuestionType.SINGLE_CHOICE, QuestionType.MULTI_CHOICE -> {
                                        val opts = listOf(dq.opt1, dq.opt2, dq.opt3, dq.opt4).filter { it.isNotBlank() }
                                        QuizQuestion(dq.id, dq.text, dq.type.name, opts, emptyList(), dq.topic, pts) to
                                            QuizAnswerKeyItem(dq.id, correctIndices = dq.correctIndices.filter { it < opts.size }.map { it.toLong() })
                                    }
                                    QuestionType.FILL_BLANK -> {
                                        QuizQuestion(dq.id, dq.text, dq.type.name, emptyList(), emptyList(), dq.topic, pts) to
                                            QuizAnswerKeyItem(dq.id, correctText = dq.correctFillText)
                                    }
                                    QuestionType.MATCHING -> {
                                        val lefts = listOf(dq.matchLeft1, dq.matchLeft2).filter { it.isNotBlank() }
                                        val rights = listOf(dq.matchRight1, dq.matchRight2).filter { it.isNotBlank() }.shuffled()
                                        val pairs = buildMap {
                                            if (dq.matchLeft1.isNotBlank() && dq.matchRight1.isNotBlank()) put(dq.matchLeft1, dq.matchRight1)
                                            if (dq.matchLeft2.isNotBlank() && dq.matchRight2.isNotBlank()) put(dq.matchLeft2, dq.matchRight2)
                                        }
                                        QuizQuestion(dq.id, dq.text, dq.type.name, lefts, rights, dq.topic, pts) to
                                            QuizAnswerKeyItem(dq.id, matchingPairs = pairs)
                                    }
                                    QuestionType.OPEN_ENDED -> {
                                        QuizQuestion(dq.id, dq.text, dq.type.name, emptyList(), emptyList(), dq.topic, pts) to
                                            QuizAnswerKeyItem(dq.id)
                                    }
                                }
                            }
                            if (built.isNotEmpty()) {
                                onSaveQuiz(
                                    cls, title, lessonRange, timeLimit,
                                    now, now + days * 86_400_000L, showResultsMode, built
                                )
                                onBack()
                            }
                        },
                        enabled = !isBusy && selectedClassroom != null && title.trim().length >= 2 && draftQuestions.any { it.text.isNotBlank() },
                        modifier = Modifier
                            .weight(1f)
                            .testTag("publish_quiz_btn")
                    ) {
                        Text("Testi aktivləşdir")
                    }
                }
            }
        }
    }
}
