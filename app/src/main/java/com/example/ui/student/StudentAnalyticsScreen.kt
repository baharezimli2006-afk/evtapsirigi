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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.TrendingUp
import androidx.compose.material.icons.rounded.AssignmentTurnedIn
import androidx.compose.material.icons.rounded.Quiz
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.model.StudentAnalyticsSummary
import com.example.ui.components.ActivityBarChart
import com.example.ui.components.BadgeTone
import com.example.ui.components.EduCard
import com.example.ui.components.ScoreLineChart
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatMetricCard
import com.example.ui.components.StatusBadge
import com.example.ui.components.TopicMasteryList
import com.example.ui.theme.EduSuccess
import com.example.ui.theme.EduWarning

@Composable
fun StudentAnalyticsScreen(
    studentName: String,
    analytics: StudentAnalyticsSummary,
    onBack: (() -> Unit)? = null
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            @OptIn(ExperimentalLayoutApi::class)
            FlowRow(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .weight(1f, fill = false)
                        .align(Alignment.CenterVertically)
                ) {
                    if (onBack != null) {
                        IconButton(onClick = onBack) {
                            Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Geri")
                        }
                    }
                    Column {
                        Text(
                            text = "Fərdi inkişaf və analitika",
                            style = MaterialTheme.typography.headlineMedium,
                            color = MaterialTheme.colorScheme.onBackground
                        )
                        Text(
                            text = "$studentName • Real qiymətləndirmələr əsasında",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
                if (analytics.progressDeltaPercent != 0) {
                    val sign = if (analytics.progressDeltaPercent > 0) "+" else ""
                    StatusBadge(
                        text = "$sign${analytics.progressDeltaPercent}% son nəticəyə görə",
                        tone = if (analytics.progressDeltaPercent > 0) BadgeTone.SUCCESS else BadgeTone.ERROR
                    )
                }
            }
        }

        // Section 9.1 Overall Indicators
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StatMetricCard(
                        title = "Tapşırıq icra faizi",
                        value = "${analytics.completionRatePercent}%",
                        icon = Icons.Rounded.AssignmentTurnedIn,
                        tint = MaterialTheme.colorScheme.primary,
                        containerColor = MaterialTheme.colorScheme.primaryContainer,
                        modifier = Modifier.weight(1f)
                    )
                    StatMetricCard(
                        title = "Vaxtında təqdimat",
                        value = "${analytics.onTimeRatePercent}%",
                        icon = Icons.Rounded.Schedule,
                        tint = EduSuccess,
                        containerColor = EduSuccess.copy(alpha = 0.14f),
                        modifier = Modifier.weight(1f)
                    )
                }
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StatMetricCard(
                        title = "Test orta nəticəsi",
                        value = "${analytics.averageQuizPercent}%",
                        icon = Icons.Rounded.Quiz,
                        tint = MaterialTheme.colorScheme.secondary,
                        containerColor = MaterialTheme.colorScheme.secondaryContainer,
                        modifier = Modifier.weight(1f)
                    )
                    StatMetricCard(
                        title = "Tapşırıq orta balı",
                        value = "${analytics.averageAssignmentPercent}%",
                        icon = Icons.AutoMirrored.Rounded.TrendingUp,
                        tint = EduWarning,
                        containerColor = EduWarning.copy(alpha = 0.14f),
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }

        // Score Timeline Chart
        item {
            EduCard {
                SectionHeader(
                    title = "Nəticələrin zaman üzrə dinamikası",
                    subtitle = "Qiymətləndirilmiş tapşırıqlar və testlər"
                )
                Spacer(Modifier.height(10.dp))
                ScoreLineChart(points = analytics.scoreTimeline)
            }
        }

        // Subject / Activity Bar Chart
        item {
            EduCard {
                SectionHeader(
                    title = "Fənlər üzrə tapşırıq icrası",
                    subtitle = "Tamamlanma faizi"
                )
                Spacer(Modifier.height(10.dp))
                ActivityBarChart(bars = analytics.assignmentActivityTimeline)
            }
        }

        // Section 9.3 Topic Mastery Breakdown
        item {
            EduCard {
                SectionHeader(
                    title = "Mövzular üzrə bilik təhlili",
                    subtitle = "Test suallarına əsasən mövzu performansı"
                )
                Spacer(Modifier.height(12.dp))
                TopicMasteryList(topics = analytics.topicBreakdown)

                if (analytics.topicsToReview.isNotEmpty()) {
                    Spacer(Modifier.height(14.dp))
                    Text(
                        text = "Təkrar edilməli mövzular:",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.error
                    )
                    Spacer(Modifier.height(4.dp))
                    analytics.topicsToReview.forEach { t ->
                        Text(
                            text = "• ${t.topic} (${t.percentage}%) — əlavə məşğələ tövsiyə olunur",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    }
}
