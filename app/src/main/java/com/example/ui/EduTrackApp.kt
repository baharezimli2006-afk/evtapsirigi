package com.example.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Assignment
import androidx.compose.material.icons.rounded.AutoGraph
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.Class
import androidx.compose.material.icons.rounded.Dashboard
import androidx.compose.material.icons.rounded.FamilyRestroom
import androidx.compose.material.icons.rounded.Grading
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Quiz
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.credentials.CredentialManager
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.data.demo.DemoDataProvider
import com.example.data.firebase.EduTrackRepository
import com.example.data.firebase.authStateFlow
import com.example.data.firebase.signOut
import com.example.data.model.Assignment
import com.example.data.model.Classroom
import com.example.data.model.Lesson
import com.example.data.model.NotificationItem
import com.example.data.model.Quiz
import com.example.data.model.QuizAttempt
import com.example.data.model.Submission
import com.example.data.model.UiState
import com.example.data.model.UserProfile
import com.example.data.model.UserRole
import com.example.ui.auth.AuthScreen
import com.example.ui.auth.RoleOnboardingScreen
import com.example.ui.components.BadgeTone
import com.example.ui.components.DemoBanner
import com.example.ui.components.ErrorBanner
import com.example.ui.components.LoadingStateView
import com.example.ui.components.StatusBadge
import com.example.ui.parent.ParentDashboardScreen
import com.example.ui.shared.CalendarDeadlinesScreen
import com.example.ui.shared.NotificationsScreen
import com.example.ui.shared.ProfileSettingsScreen
import com.example.ui.student.AssignmentSubmitScreen
import com.example.ui.student.QuizResultDetailScreen
import com.example.ui.student.QuizTakerScreen
import com.example.ui.student.StudentAnalyticsScreen
import com.example.ui.student.StudentAssignmentsScreen
import com.example.ui.student.StudentDashboardScreen
import com.example.ui.student.StudentQuizzesScreen
import com.example.ui.teacher.ClassroomDetailScreen
import com.example.ui.teacher.CreateAssignmentDialog
import com.example.ui.teacher.CreateQuizScreen
import com.example.ui.teacher.TeacherClassesScreen
import com.example.ui.teacher.TeacherDashboardScreen
import com.example.ui.teacher.TeacherGradingScreen
import com.example.ui.theme.EduTrackTheme
import com.google.firebase.Firebase
import com.google.firebase.auth.auth

private data class NavTabItem(
    val id: String,
    val label: String,
    val icon: ImageVector
)

@Composable
fun EduTrackApp() {
    val authUser by remember { Firebase.auth.authStateFlow() }
        .collectAsStateWithLifecycle(initialValue = Firebase.auth.currentUser)
    var isDemoMode by remember { mutableStateOf(false) }

    if (authUser == null && !isDemoMode) {
        EduTrackTheme {
            AuthScreen(
                onAuthSuccess = { },
                onEnterDemoMode = { isDemoMode = true }
            )
        }
        return
    }

    val sessionKey = if (isDemoMode) "demo_session" else "uid_${authUser!!.uid}"
    val context = LocalContext.current

    key(sessionKey) {
        val repository = remember(sessionKey) {
            if (isDemoMode) null else EduTrackRepository(context.applicationContext)
        }
        val uid = if (isDemoMode) DemoDataProvider.DEMO_TEACHER_ID else authUser!!.uid
        val vm: EduTrackViewModel = viewModel(
            key = sessionKey,
            factory = object : ViewModelProvider.Factory {
                @Suppress("UNCHECKED_CAST")
                override fun <T : ViewModel> create(modelClass: Class<T>): T {
                    return EduTrackViewModel(
                        repository = repository,
                        currentUserId = uid,
                        isDemoMode = isDemoMode,
                        initialDemoRole = UserRole.TEACHER
                    ) as T
                }
            }
        )

        val profileState by vm.userProfile.collectAsStateWithLifecycle()
        val darkOverride = (profileState as? UiState.Success)?.data?.darkModeEnabled

        EduTrackTheme(darkTheme = darkOverride ?: isSystemInDarkTheme()) {
            EduTrackSessionHost(
                vm = vm,
                isDemoMode = isDemoMode,
                authDisplayName = authUser?.displayName ?: "",
                authEmail = authUser?.email ?: "",
                onExitSession = { isDemoMode = false }
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun EduTrackSessionHost(
    vm: EduTrackViewModel,
    isDemoMode: Boolean,
    authDisplayName: String,
    authEmail: String,
    onExitSession: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val credentialManager = remember(context) { CredentialManager.create(context) }

    val profileState by vm.userProfile.collectAsStateWithLifecycle()
    val classroomsState by vm.classrooms.collectAsStateWithLifecycle()
    val lessonsState by vm.lessons.collectAsStateWithLifecycle()
    val assignmentsState by vm.assignments.collectAsStateWithLifecycle()
    val submissionsState by vm.submissions.collectAsStateWithLifecycle()
    val quizzesState by vm.quizzes.collectAsStateWithLifecycle()
    val attemptsState by vm.quizAttempts.collectAsStateWithLifecycle()
    val notificationsState by vm.notifications.collectAsStateWithLifecycle()
    val demoRole by vm.demoRole.collectAsStateWithLifecycle()
    val isBusy by vm.isBusy.collectAsStateWithLifecycle()
    val actionMessage by vm.actionMessage.collectAsStateWithLifecycle()
    val errorMessage by vm.errorMessage.collectAsStateWithLifecycle()

    val snackbarHostState = remember { SnackbarHostState() }
    LaunchedEffect(actionMessage) {
        if (!actionMessage.isNullOrBlank()) {
            snackbarHostState.showSnackbar(actionMessage!!)
            vm.clearFeedback()
        }
    }

    val performSignOut: () -> Unit = {
        if (isDemoMode) {
            onExitSession()
        } else {
            signOut(credentialManager, scope) {
                onExitSession()
            }
        }
    }

    when (val pState = profileState) {
        is UiState.Loading -> {
            Scaffold(contentWindowInsets = WindowInsets.safeDrawing) { padding ->
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding),
                    contentAlignment = Alignment.Center
                ) {
                    LoadingStateView("Hesab məlumatları yüklənir...")
                }
            }
        }

        is UiState.Error -> {
            Scaffold(contentWindowInsets = WindowInsets.safeDrawing) { padding ->
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding)
                        .padding(24.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    ErrorBanner(message = pState.message)
                    Spacer(Modifier.padding(8.dp))
                    OutlinedButton(onClick = performSignOut) {
                        Text("Çıxış et")
                    }
                }
            }
        }

        is UiState.Success -> {
            val profile = pState.data
            if (profile == null) {
                RoleOnboardingScreen(
                    defaultName = authDisplayName,
                    email = authEmail,
                    isBusy = isBusy,
                    errorMessage = errorMessage,
                    onRegister = vm::registerProfile,
                    onSignOut = performSignOut
                )
            } else {
                val classrooms = (classroomsState as? UiState.Success)?.data ?: emptyList()
                val lessons = (lessonsState as? UiState.Success)?.data ?: emptyList()
                val assignments = (assignmentsState as? UiState.Success)?.data ?: emptyList()
                val submissions = (submissionsState as? UiState.Success)?.data ?: emptyList()
                val quizzes = (quizzesState as? UiState.Success)?.data ?: emptyList()
                val attempts = (attemptsState as? UiState.Success)?.data ?: emptyList()
                val notifications = (notificationsState as? UiState.Success)?.data ?: emptyList()

                RoleMainWorkspace(
                    vm = vm,
                    profile = profile,
                    isDemoMode = isDemoMode,
                    demoRole = demoRole,
                    classrooms = classrooms,
                    lessons = lessons,
                    assignments = assignments,
                    submissions = submissions,
                    quizzes = quizzes,
                    attempts = attempts,
                    notifications = notifications,
                    isBusy = isBusy,
                    errorMessage = errorMessage,
                    snackbarHostState = snackbarHostState,
                    onSignOut = performSignOut
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun RoleMainWorkspace(
    vm: EduTrackViewModel,
    profile: UserProfile,
    isDemoMode: Boolean,
    demoRole: UserRole,
    classrooms: List<Classroom>,
    lessons: List<Lesson>,
    assignments: List<Assignment>,
    submissions: List<Submission>,
    quizzes: List<Quiz>,
    attempts: List<QuizAttempt>,
    notifications: List<NotificationItem>,
    isBusy: Boolean,
    errorMessage: String?,
    snackbarHostState: SnackbarHostState,
    onSignOut: () -> Unit
) {
    val role = profile.roleEnum()
    val tabs = remember(role) {
        when (role) {
            UserRole.TEACHER -> listOf(
                NavTabItem("dashboard", "Panel", Icons.Rounded.Dashboard),
                NavTabItem("classes", "Siniflər", Icons.Rounded.Class),
                NavTabItem("grading", "Yoxlama", Icons.Rounded.Grading),
                NavTabItem("calendar", "Təqvim", Icons.Rounded.CalendarMonth),
                NavTabItem("profile", "Profil", Icons.Rounded.Person)
            )
            UserRole.STUDENT -> listOf(
                NavTabItem("dashboard", "Panel", Icons.Rounded.Dashboard),
                NavTabItem("assignments", "Tapşırıq", Icons.Rounded.Assignment),
                NavTabItem("quizzes", "Testlər", Icons.Rounded.Quiz),
                NavTabItem("analytics", "İnkişaf", Icons.Rounded.AutoGraph),
                NavTabItem("profile", "Profil", Icons.Rounded.Person)
            )
            UserRole.PARENT -> listOf(
                NavTabItem("dashboard", "Övladım", Icons.Rounded.FamilyRestroom),
                NavTabItem("analytics", "İnkişaf", Icons.Rounded.AutoGraph),
                NavTabItem("calendar", "Təqvim", Icons.Rounded.CalendarMonth),
                NavTabItem("notifications", "Bildiriş", Icons.Rounded.Notifications),
                NavTabItem("profile", "Profil", Icons.Rounded.Person)
            )
        }
    }

    var selectedTabIdx by remember(role) { mutableIntStateOf(0) }
    var showNotificationsOverlay by remember { mutableStateOf(false) }
    var showCalendarOverlay by remember { mutableStateOf(false) }
    var selectedClassroomId by remember { mutableStateOf<String?>(null) }
    var showCreateAssignmentDialog by remember { mutableStateOf(false) }
    var createQuizClassroom by remember { mutableStateOf<Classroom?>(null) }
    var showCreateQuizScreen by remember { mutableStateOf(false) }
    var inspectStudentAnalytics by remember { mutableStateOf<Pair<String, String>?>(null) }
    var selectedAssignmentId by remember { mutableStateOf<String?>(null) }
    var activeQuizTake by remember { mutableStateOf<Pair<Quiz, QuizAttempt?>?>(null) }
    var activeQuizResult by remember { mutableStateOf<Pair<Quiz, QuizAttempt>?>(null) }

    val resetSubScreens: () -> Unit = {
        showNotificationsOverlay = false
        showCalendarOverlay = false
        selectedClassroomId = null
        showCreateQuizScreen = false
        inspectStudentAnalytics = null
        selectedAssignmentId = null
        activeQuizTake = null
        activeQuizResult = null
    }

    val hasSubScreenOpen = showNotificationsOverlay ||
        showCalendarOverlay ||
        selectedClassroomId != null ||
        showCreateQuizScreen ||
        inspectStudentAnalytics != null ||
        selectedAssignmentId != null ||
        activeQuizTake != null ||
        activeQuizResult != null

    BackHandler(enabled = hasSubScreenOpen) {
        when {
            activeQuizResult != null -> activeQuizResult = null
            activeQuizTake != null -> activeQuizTake = null
            selectedAssignmentId != null -> selectedAssignmentId = null
            inspectStudentAnalytics != null -> inspectStudentAnalytics = null
            showCreateQuizScreen -> showCreateQuizScreen = false
            selectedClassroomId != null -> selectedClassroomId = null
            showNotificationsOverlay -> showNotificationsOverlay = false
            showCalendarOverlay -> showCalendarOverlay = false
        }
    }

    val unreadCount = notifications.count { !it.read }
    val safeTabIdx = selectedTabIdx.coerceIn(0, tabs.lastIndex)
    val activeTabId = tabs[safeTabIdx].id

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val isExpandedWidth = maxWidth >= 600.dp

        Scaffold(
            contentWindowInsets = WindowInsets.safeDrawing,
            snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
            topBar = {
                TopAppBar(
                    title = {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                text = "EduTrack",
                                style = MaterialTheme.typography.titleLarge,
                                fontWeight = FontWeight.Bold
                            )
                            StatusBadge(
                                text = role.labelAz,
                                tone = when (role) {
                                    UserRole.TEACHER -> BadgeTone.PRIMARY
                                    UserRole.STUDENT -> BadgeTone.SECONDARY
                                    UserRole.PARENT -> BadgeTone.SUCCESS
                                }
                            )
                        }
                    },
                    navigationIcon = {
                        if (showNotificationsOverlay || showCalendarOverlay) {
                            IconButton(onClick = {
                                showNotificationsOverlay = false
                                showCalendarOverlay = false
                            }) {
                                Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Geri")
                            }
                        }
                    },
                    actions = {
                        if (role == UserRole.STUDENT) {
                            IconButton(
                                onClick = {
                                    showNotificationsOverlay = false
                                    showCalendarOverlay = !showCalendarOverlay
                                },
                                modifier = Modifier.testTag("top_calendar_btn")
                            ) {
                                Icon(Icons.Rounded.CalendarMonth, contentDescription = "Son tarixlər təqvimi")
                            }
                        }
                        if (role != UserRole.PARENT) {
                            IconButton(
                                onClick = {
                                    showCalendarOverlay = false
                                    showNotificationsOverlay = !showNotificationsOverlay
                                },
                                modifier = Modifier.testTag("top_notifications_btn")
                            ) {
                                BadgedBox(
                                    badge = {
                                        if (unreadCount > 0) {
                                            Badge { Text(unreadCount.toString()) }
                                        }
                                    }
                                ) {
                                    Icon(Icons.Rounded.Notifications, contentDescription = "Bildirişlər")
                                }
                            }
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = MaterialTheme.colorScheme.surface
                    )
                )
            },
            bottomBar = {
                if (!isExpandedWidth && !hasSubScreenOpen) {
                    NavigationBar {
                        tabs.forEachIndexed { idx, tab ->
                            NavigationBarItem(
                                selected = safeTabIdx == idx,
                                onClick = {
                                    resetSubScreens()
                                    selectedTabIdx = idx
                                },
                                icon = {
                                    if (tab.id == "notifications" && unreadCount > 0) {
                                        BadgedBox(badge = { Badge { Text(unreadCount.toString()) } }) {
                                            Icon(tab.icon, contentDescription = tab.label)
                                        }
                                    } else {
                                        Icon(tab.icon, contentDescription = tab.label)
                                    }
                                },
                                label = {
                                    Text(
                                        text = tab.label,
                                        maxLines = 1,
                                        softWrap = false,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                },
                                modifier = Modifier.testTag("nav_tab_${tab.id}")
                            )
                        }
                    }
                }
            }
        ) { innerPadding ->
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                if (isExpandedWidth && !hasSubScreenOpen) {
                    NavigationRail(modifier = Modifier.fillMaxHeight()) {
                        tabs.forEachIndexed { idx, tab ->
                            NavigationRailItem(
                                selected = safeTabIdx == idx,
                                onClick = {
                                    resetSubScreens()
                                    selectedTabIdx = idx
                                },
                                icon = { Icon(tab.icon, contentDescription = tab.label) },
                                label = { Text(tab.label) },
                                modifier = Modifier.testTag("rail_tab_${tab.id}")
                            )
                        }
                    }
                }

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight(),
                    contentAlignment = Alignment.TopCenter
                ) {
                    Column(
                        modifier = Modifier
                            .widthIn(max = 960.dp)
                            .fillMaxSize()
                    ) {
                        if (isDemoMode) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 16.dp, vertical = 6.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                DemoBanner()
                                @OptIn(ExperimentalLayoutApi::class)
                                FlowRow(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    UserRole.entries.forEach { r ->
                                        FilterChip(
                                            selected = demoRole == r,
                                            onClick = {
                                                resetSubScreens()
                                                selectedTabIdx = 0
                                                vm.switchDemoRole(r)
                                            },
                                            label = { Text(r.labelAz) },
                                            modifier = Modifier.testTag("demo_role_${r.name.lowercase()}")
                                        )
                                    }
                                }
                            }
                        }

                        if (!errorMessage.isNullOrBlank()) {
                            Box(modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp)) {
                                ErrorBanner(message = errorMessage)
                            }
                        }

                        Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                            when {
                                showNotificationsOverlay -> {
                                    NotificationsScreen(
                                        notifications = notifications,
                                        onMarkRead = vm::markNotificationRead
                                    )
                                }

                                showCalendarOverlay -> {
                                    CalendarDeadlinesScreen(
                                        assignments = assignments,
                                        quizzes = quizzes
                                    )
                                }

                                role == UserRole.TEACHER -> {
                                    val inspectedStudent = inspectStudentAnalytics
                                    val detailClassroom = selectedClassroomId?.let { cid ->
                                        classrooms.firstOrNull { it.id == cid }
                                    }
                                    when {
                                        showCreateQuizScreen -> {
                                            CreateQuizScreen(
                                                classrooms = classrooms,
                                                initialClassroom = createQuizClassroom ?: classrooms.firstOrNull(),
                                                isBusy = isBusy,
                                                onBack = { showCreateQuizScreen = false },
                                                onSaveQuiz = { cls, title, range, timeLimit, start, end, mode, qKeys ->
                                                    vm.createQuiz(cls, title, range, timeLimit, start, end, mode, qKeys)
                                                }
                                            )
                                        }

                                        inspectedStudent != null -> {
                                            val studentStats = remember(inspectedStudent.first, assignments, submissions, attempts) {
                                                vm.computeStudentAnalytics(inspectedStudent.first)
                                            }
                                            StudentAnalyticsScreen(
                                                studentName = inspectedStudent.second,
                                                analytics = studentStats,
                                                onBack = { inspectStudentAnalytics = null }
                                            )
                                        }

                                        detailClassroom != null -> {
                                            ClassroomDetailScreen(
                                                classroom = detailClassroom,
                                                lessons = lessons,
                                                assignments = assignments,
                                                submissions = submissions,
                                                quizzes = quizzes,
                                                attempts = attempts,
                                                isBusy = isBusy,
                                                onBack = { selectedClassroomId = null },
                                                onAddStudentByCode = vm::addStudentToClassroom,
                                                onLogLesson = vm::logLesson,
                                                onOpenCreateAssignment = { showCreateAssignmentDialog = true },
                                                onOpenCreateQuiz = { cls ->
                                                    createQuizClassroom = cls
                                                    showCreateQuizScreen = true
                                                },
                                                onGrantQuizRetry = vm::grantQuizRetry,
                                                onGradeOpenQuiz = vm::gradeOpenQuizAttempt,
                                                onInspectStudentAnalytics = { sid, sName ->
                                                    inspectStudentAnalytics = sid to sName
                                                }
                                            )
                                        }

                                        activeTabId == "dashboard" -> {
                                            TeacherDashboardScreen(
                                                profile = profile,
                                                classrooms = classrooms,
                                                assignments = assignments,
                                                submissions = submissions,
                                                quizzes = quizzes,
                                                onOpenClasses = { selectedTabIdx = 1 },
                                                onOpenCreateAssignment = { showCreateAssignmentDialog = true },
                                                onOpenGrading = { selectedTabIdx = 2 },
                                                onOpenCreateQuiz = { cls ->
                                                    createQuizClassroom = cls
                                                    showCreateQuizScreen = true
                                                },
                                                onOpenClassroomDetail = { cls ->
                                                    selectedClassroomId = cls.id
                                                }
                                            )
                                        }

                                        activeTabId == "classes" -> {
                                            TeacherClassesScreen(
                                                classrooms = classrooms,
                                                defaultSubject = profile.subject ?: "Biologiya",
                                                isBusy = isBusy,
                                                onCreateClassroom = vm::createClassroom,
                                                onSelectClassroom = { cls -> selectedClassroomId = cls.id }
                                            )
                                        }

                                        activeTabId == "grading" -> {
                                            TeacherGradingScreen(
                                                classrooms = classrooms,
                                                assignments = assignments,
                                                submissions = submissions,
                                                isBusy = isBusy,
                                                onOpenCreateAssignment = { showCreateAssignmentDialog = true },
                                                onGradeSubmission = vm::gradeSubmission
                                            )
                                        }

                                        activeTabId == "calendar" -> {
                                            CalendarDeadlinesScreen(
                                                assignments = assignments,
                                                quizzes = quizzes
                                            )
                                        }

                                        activeTabId == "profile" -> {
                                            ProfileSettingsScreen(
                                                profile = profile,
                                                isDemoMode = isDemoMode,
                                                isBusy = isBusy,
                                                onSaveProfile = vm::updateProfile,
                                                onLinkChildByCode = vm::linkParentToStudent,
                                                onSignOut = onSignOut
                                            )
                                        }
                                    }
                                }

                                role == UserRole.STUDENT -> {
                                    val selectedAssignment = selectedAssignmentId?.let { aid ->
                                        assignments.firstOrNull { it.id == aid }
                                    }
                                    val quizResultPair = activeQuizResult
                                    val quizTakePair = activeQuizTake
                                    val studentAnalytics = remember(profile.userId, assignments, submissions, attempts) {
                                        vm.computeStudentAnalytics(profile.userId)
                                    }

                                    when {
                                        quizResultPair != null -> {
                                            QuizResultDetailScreen(
                                                quiz = quizResultPair.first,
                                                attempt = quizResultPair.second,
                                                loadQuizKey = vm::loadQuizKeyIfAvailable,
                                                onBack = { activeQuizResult = null }
                                            )
                                        }

                                        quizTakePair != null -> {
                                            QuizTakerScreen(
                                                quiz = quizTakePair.first,
                                                existingAttempt = quizTakePair.second,
                                                isBusy = isBusy,
                                                onBack = { activeQuizTake = null },
                                                onSubmitQuiz = { draftAnswers, startedAt, onResult ->
                                                    vm.submitQuiz(
                                                        quiz = quizTakePair.first,
                                                        draftAnswers = draftAnswers,
                                                        startedAtMillis = startedAt,
                                                        existingAttempt = quizTakePair.second
                                                    ) { completedAttempt ->
                                                        activeQuizTake = null
                                                        activeQuizResult = quizTakePair.first to completedAttempt
                                                        onResult(completedAttempt)
                                                    }
                                                }
                                            )
                                        }

                                        selectedAssignment != null -> {
                                            val existingSub = submissions.firstOrNull { it.assignmentId == selectedAssignment.id }
                                            AssignmentSubmitScreen(
                                                assignment = selectedAssignment,
                                                existingSubmission = existingSub,
                                                isBusy = isBusy,
                                                onBack = { selectedAssignmentId = null },
                                                onSubmit = { textAns, attName, attMime, attSize, attPreview ->
                                                    vm.submitAssignment(
                                                        assignment = selectedAssignment,
                                                        textAnswer = textAns,
                                                        attachmentName = attName,
                                                        attachmentMimeType = attMime,
                                                        attachmentSizeBytes = attSize,
                                                        attachmentPreview = attPreview,
                                                        existingSubmission = existingSub
                                                    )
                                                    selectedAssignmentId = null
                                                }
                                            )
                                        }

                                        activeTabId == "dashboard" -> {
                                            StudentDashboardScreen(
                                                profile = profile,
                                                classrooms = classrooms,
                                                assignments = assignments,
                                                submissions = submissions,
                                                attempts = attempts,
                                                analytics = studentAnalytics,
                                                isBusy = isBusy,
                                                onJoinClassroom = vm::joinClassroom,
                                                onOpenAssignment = { asg -> selectedAssignmentId = asg.id },
                                                onOpenQuizzes = { selectedTabIdx = 2 },
                                                onOpenAnalytics = { selectedTabIdx = 3 }
                                            )
                                        }

                                        activeTabId == "assignments" -> {
                                            StudentAssignmentsScreen(
                                                assignments = assignments,
                                                submissions = submissions,
                                                onSelectAssignment = { asg -> selectedAssignmentId = asg.id }
                                            )
                                        }

                                        activeTabId == "quizzes" -> {
                                            StudentQuizzesScreen(
                                                currentUserId = profile.userId,
                                                quizzes = quizzes,
                                                attempts = attempts,
                                                onStartQuiz = { qz, att -> activeQuizTake = qz to att },
                                                onViewAttemptResult = { qz, att -> activeQuizResult = qz to att }
                                            )
                                        }

                                        activeTabId == "analytics" -> {
                                            StudentAnalyticsScreen(
                                                studentName = profile.fullName,
                                                analytics = studentAnalytics
                                            )
                                        }

                                        activeTabId == "profile" -> {
                                            ProfileSettingsScreen(
                                                profile = profile,
                                                isDemoMode = isDemoMode,
                                                isBusy = isBusy,
                                                onSaveProfile = vm::updateProfile,
                                                onLinkChildByCode = vm::linkParentToStudent,
                                                onSignOut = onSignOut
                                            )
                                        }
                                    }
                                }

                                role == UserRole.PARENT -> {
                                    val childId = profile.linkedStudentId ?: ""
                                    val childAnalytics = remember(childId, assignments, submissions, attempts) {
                                        vm.computeStudentAnalytics(childId)
                                    }

                                    when (activeTabId) {
                                        "dashboard" -> {
                                            ParentDashboardScreen(
                                                profile = profile,
                                                classrooms = classrooms,
                                                assignments = assignments,
                                                submissions = submissions,
                                                attempts = attempts,
                                                notifications = notifications,
                                                analytics = childAnalytics,
                                                isBusy = isBusy,
                                                onLinkChildByCode = vm::linkParentToStudent,
                                                onOpenChildAnalytics = { selectedTabIdx = 1 },
                                                onOpenNotifications = { selectedTabIdx = 3 }
                                            )
                                        }

                                        "analytics" -> {
                                            StudentAnalyticsScreen(
                                                studentName = profile.linkedStudentName ?: "Övlad",
                                                analytics = childAnalytics
                                            )
                                        }

                                        "calendar" -> {
                                            CalendarDeadlinesScreen(
                                                assignments = assignments,
                                                quizzes = quizzes
                                            )
                                        }

                                        "notifications" -> {
                                            NotificationsScreen(
                                                notifications = notifications,
                                                onMarkRead = vm::markNotificationRead
                                            )
                                        }

                                        "profile" -> {
                                            ProfileSettingsScreen(
                                                profile = profile,
                                                isDemoMode = isDemoMode,
                                                isBusy = isBusy,
                                                onSaveProfile = vm::updateProfile,
                                                onLinkChildByCode = vm::linkParentToStudent,
                                                onSignOut = onSignOut
                                            )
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

    if (showCreateAssignmentDialog && role == UserRole.TEACHER) {
        CreateAssignmentDialog(
            classrooms = classrooms,
            defaultSubject = profile.subject ?: "Biologiya",
            isBusy = isBusy,
            onDismiss = { showCreateAssignmentDialog = false },
            onCreate = { selectedCls, title, subject, topic, desc, type, dueMillis, maxScore, rubric, allowLate, attName, attSummary ->
                vm.createAssignments(
                    selectedClassrooms = selectedCls,
                    title = title,
                    subject = subject,
                    topic = topic,
                    description = desc,
                    assignmentType = type,
                    dueAtMillis = dueMillis,
                    maxScore = maxScore,
                    rubric = rubric,
                    allowLateSubmission = allowLate,
                    attachmentName = attName,
                    attachmentSummary = attSummary
                )
                showCreateAssignmentDialog = false
            }
        )
    }
}
