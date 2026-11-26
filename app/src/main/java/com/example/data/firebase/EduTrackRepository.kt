package com.example.data.firebase

import android.content.Context
import com.example.R
import com.example.data.model.Assignment
import com.example.data.model.AssignmentType
import com.example.data.model.AttemptStatus
import com.example.data.model.ClassInvite
import com.example.data.model.Classroom
import com.example.data.model.Lesson
import com.example.data.model.NotificationItem
import com.example.data.model.NotificationType
import com.example.data.model.QuestionType
import com.example.data.model.Quiz
import com.example.data.model.QuizAnswerKeyItem
import com.example.data.model.QuizAttempt
import com.example.data.model.QuizKey
import com.example.data.model.QuizQuestion
import com.example.data.model.ShowResultsMode
import com.example.data.model.StudentAnswerItem
import com.example.data.model.StudentLink
import com.example.data.model.Submission
import com.example.data.model.SubmissionStatus
import com.example.data.model.UserProfile
import com.example.data.model.UserRole
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import java.util.UUID

class EduTrackRepository(
    private val db: FirebaseFirestore,
    private val auth: FirebaseAuth = Firebase.auth
) {
    constructor(context: Context) : this(
        FirebaseFirestore.getInstance(
            context.applicationContext.getString(R.string.firestore_database_id)
        )
    )

    private fun requireUserId(): String =
        auth.currentUser?.uid
            ?: throw IllegalStateException("Davam etmək üçün Google hesabı ilə daxil olun.")

    private fun <T> Flow<T>.handleStreamErrors(uid: String, operationType: OperationType, path: String): Flow<T> =
        this.catch { error ->
            val firestoreError = generateSequence(error) { it.cause }
                .filterIsInstance<FirebaseFirestoreException>()
                .firstOrNull()
            if (firestoreError == null && error is CancellationException) throw error
            val exceptionToLog = firestoreError ?: (error as? Exception)
            if (exceptionToLog != null && auth.currentUser?.uid == uid) {
                handleFirestoreError(exceptionToLog, operationType, path)
            }
            throw error
        }

    private fun safeId(prefix: String): String =
        "${prefix}_${UUID.randomUUID().toString().replace("-", "").take(14)}"

    private fun randomCode(prefix: String): String {
        val chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
        val suffix = (1..4).map { chars.random() }.joinToString("")
        return "$prefix$suffix"
    }

    // --- USER PROFILE & LINKING ---

    fun observeUserProfile(userId: String): Flow<UserProfile?> = flow {
        require(userId.isNotBlank()) { "User ID boş ola bilməz" }
        val path = "users/$userId"
        emitAll(
            db.collection("users").document(userId)
                .snapshots()
                .map { snap ->
                    if (snap.exists()) {
                        snap.toObject(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                    } else null
                }
                .handleStreamErrors(userId, OperationType.GET, path)
        )
    }

    suspend fun registerUserProfile(
        fullName: String,
        role: UserRole,
        teacherCode: String?,
        subject: String?,
        gradeLevel: String?,
        parentChildLinkCode: String?
    ): Result<UserProfile> {
        val uid = auth.currentUser?.uid
        val path = "users/${uid ?: "unauthenticated"}"
        return try {
            val currentUid = requireUserId()
            val cleanName = fullName.trim().take(80)
            require(cleanName.length >= 2) { "Ad və soyad ən azı 2 simvol olmalıdır." }
            val email = auth.currentUser?.email?.takeIf { it.isNotBlank() } ?: "$currentUid@edutrack.az"

            if (role == UserRole.TEACHER) {
                require(teacherCode?.trim() == "EDU-2026") {
                    "Müəllim qeydiyyatı üçün etibarlı məktəb təsdiq kodu (EDU-2026) tələb olunur."
                }
            }

            var linkedStudentId: String? = null
            var linkedStudentName: String? = null
            var linkToUpdate: StudentLink? = null

            if (role == UserRole.PARENT && !parentChildLinkCode.isNullOrBlank()) {
                val normalized = parentChildLinkCode.trim().uppercase()
                val linkSnap = db.collection("student_links").document(normalized).get().await()
                require(linkSnap.exists()) { "Daxil edilən şagird əlaqə kodu ($normalized) tapılmadı." }
                val linkObj = linkSnap.toObject(StudentLink::class.java)
                    ?: throw IllegalStateException("Şagird əlaqə məlumatı oxunmadı.")
                linkedStudentId = linkObj.studentId
                linkedStudentName = linkObj.studentName
                linkToUpdate = linkObj
            }

            val studentLinkCode = if (role == UserRole.STUDENT) randomCode("ST") else null

            val payload = mapOf(
                "userId" to currentUid,
                "fullName" to cleanName,
                "email" to email,
                "role" to role.name,
                "teacherCode" to if (role == UserRole.TEACHER) "EDU-2026" else null,
                "subject" to subject?.trim()?.takeIf { it.isNotEmpty() }?.take(60),
                "gradeLevel" to gradeLevel?.trim()?.takeIf { it.isNotEmpty() }?.take(20),
                "studentLinkCode" to studentLinkCode,
                "linkedStudentId" to linkedStudentId,
                "linkedStudentName" to linkedStudentName,
                "notificationsEnabled" to true,
                "darkModeEnabled" to false,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            ).filterValues { it != null } as Map<String, Any>

            db.collection("users").document(currentUid).set(payload).await()

            if (role == UserRole.STUDENT && studentLinkCode != null) {
                val linkPayload = mapOf(
                    "linkCode" to studentLinkCode,
                    "studentId" to currentUid,
                    "studentName" to cleanName,
                    "gradeLevel" to (gradeLevel?.trim()?.take(20) ?: ""),
                    "parentIds" to emptyList<String>(),
                    "classIds" to emptyList<String>(),
                    "submissionIds" to emptyList<String>(),
                    "attemptIds" to emptyList<String>(),
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                db.collection("student_links").document(studentLinkCode).set(linkPayload).await()
            }

            if (linkToUpdate != null) {
                attachParentToStudentResources(currentUid, linkToUpdate)
            }

            val created = db.collection("users").document(currentUid).get().await()
                .toObject(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                ?: UserProfile(userId = currentUid, fullName = cleanName, email = email, role = role.name)

            Result.success(created)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun linkParentToStudent(linkCodeInput: String): Result<String> {
        var path = "student_links/$linkCodeInput"
        return try {
            val uid = requireUserId()
            val code = linkCodeInput.trim().uppercase()
            require(code.matches(Regex("^[A-Z0-9_-]{4,16}$"))) { "Əlaqə kodu formatı yanlışdır." }
            path = "student_links/$code"

            val snap = db.collection("student_links").document(code).get().await()
            require(snap.exists()) { "Bu kodla ($code) şagird tapılmadı." }
            val link = snap.toObject(StudentLink::class.java)
                ?: throw IllegalStateException("Şagird məlumatı tapılmadı.")

            // Update user profile first so rules can verify linkedStudentId
            db.collection("users").document(uid).update(
                mapOf(
                    "linkedStudentId" to link.studentId,
                    "linkedStudentName" to link.studentName,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()

            attachParentToStudentResources(uid, link)
            Result.success(link.studentName)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    private suspend fun attachParentToStudentResources(parentUid: String, link: StudentLink) {
        db.collection("student_links").document(link.linkCode).update(
            mapOf(
                "parentIds" to FieldValue.arrayUnion(parentUid),
                "updatedAt" to FieldValue.serverTimestamp()
            )
        ).await()

        link.classIds.forEach { classId ->
            try {
                db.collection("classrooms").document(classId).update(
                    mapOf(
                        "parentIds" to FieldValue.arrayUnion(parentUid),
                        "memberUids" to FieldValue.arrayUnion(parentUid),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
                val clsSnap = db.collection("classrooms").document(classId).get().await()
                val cls = clsSnap.toObject(Classroom::class.java)
                cls?.assignmentIds?.forEach { aid ->
                    runCatching {
                        db.collection("assignments").document(aid).update(
                            mapOf("memberUids" to FieldValue.arrayUnion(parentUid), "updatedAt" to FieldValue.serverTimestamp())
                        ).await()
                    }
                }
                cls?.quizIds?.forEach { qid ->
                    runCatching {
                        db.collection("quizzes").document(qid).update(
                            mapOf("memberUids" to FieldValue.arrayUnion(parentUid), "updatedAt" to FieldValue.serverTimestamp())
                        ).await()
                    }
                }
                cls?.lessonIds?.forEach { lid ->
                    runCatching {
                        db.collection("lessons").document(lid).update(
                            mapOf("memberUids" to FieldValue.arrayUnion(parentUid), "updatedAt" to FieldValue.serverTimestamp())
                        ).await()
                    }
                }
            } catch (e: Exception) {
                if (e is CancellationException) throw e
            }
        }

        link.submissionIds.forEach { sid ->
            runCatching {
                db.collection("submissions").document(sid).update(
                    mapOf("parentIds" to FieldValue.arrayUnion(parentUid), "updatedAt" to FieldValue.serverTimestamp())
                ).await()
            }
        }

        link.attemptIds.forEach { attId ->
            runCatching {
                db.collection("quiz_attempts").document(attId).update(
                    mapOf("parentIds" to FieldValue.arrayUnion(parentUid), "updatedAt" to FieldValue.serverTimestamp())
                ).await()
            }
        }
    }

    suspend fun updateUserProfile(
        fullName: String,
        subject: String?,
        gradeLevel: String?,
        notificationsEnabled: Boolean,
        darkModeEnabled: Boolean
    ): Result<Unit> {
        val uid = auth.currentUser?.uid ?: "unauthenticated"
        val path = "users/$uid"
        return try {
            val currentUid = requireUserId()
            val cleanName = fullName.trim().take(80)
            require(cleanName.length >= 2) { "Ad ən azı 2 simvol olmalıdır." }
            val updateMap = mutableMapOf<String, Any>(
                "fullName" to cleanName,
                "notificationsEnabled" to notificationsEnabled,
                "darkModeEnabled" to darkModeEnabled,
                "updatedAt" to FieldValue.serverTimestamp()
            )
            subject?.trim()?.takeIf { it.isNotEmpty() }?.let { updateMap["subject"] = it.take(60) }
            gradeLevel?.trim()?.takeIf { it.isNotEmpty() }?.let { updateMap["gradeLevel"] = it.take(20) }
            db.collection("users").document(currentUid).update(updateMap).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    // --- CLASSROOMS & LESSONS ---

    fun observeClassrooms(userId: String): Flow<List<Classroom>> = flow {
        require(userId.isNotBlank()) { "User ID boş ola bilməz" }
        val path = "classrooms"
        emitAll(
            db.collection(path)
                .whereArrayContains("memberUids", userId)
                .snapshots()
                .map { snap ->
                    snap.toObjects(Classroom::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.createdAt?.seconds ?: 0L }
                }
                .handleStreamErrors(userId, OperationType.LIST, path)
        )
    }

    suspend fun createClassroom(
        name: String,
        gradeLevel: String,
        subject: String,
        teacherName: String
    ): Result<Classroom> {
        val classId = safeId("cls")
        val path = "classrooms/$classId"
        return try {
            val uid = requireUserId()
            val cleanName = name.trim().take(40)
            val cleanGrade = gradeLevel.trim().take(20)
            val cleanSubject = subject.trim().take(60)
            require(cleanName.isNotEmpty() && cleanGrade.isNotEmpty() && cleanSubject.isNotEmpty()) {
                "Sinif adı, səviyyə və fənn daxil edilməlidir."
            }
            val joinCode = randomCode("ET")
            val payload = mapOf(
                "name" to cleanName,
                "gradeLevel" to cleanGrade,
                "subject" to cleanSubject,
                "joinCode" to joinCode,
                "teacherId" to uid,
                "teacherName" to teacherName.trim().take(80),
                "lessonCount" to 0L,
                "studentIds" to emptyList<String>(),
                "parentIds" to emptyList<String>(),
                "memberUids" to listOf(uid),
                "studentNames" to emptyMap<String, String>(),
                "assignmentIds" to emptyList<String>(),
                "quizIds" to emptyList<String>(),
                "lessonIds" to emptyList<String>(),
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            db.collection("classrooms").document(classId).set(payload).await()

            val invitePayload = mapOf(
                "joinCode" to joinCode,
                "classId" to classId,
                "className" to cleanName,
                "subject" to cleanSubject,
                "gradeLevel" to cleanGrade,
                "teacherId" to uid,
                "teacherName" to teacherName.trim().take(80),
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            db.collection("class_invites").document(joinCode).set(invitePayload).await()

            Result.success(
                Classroom(
                    id = classId,
                    name = cleanName,
                    gradeLevel = cleanGrade,
                    subject = cleanSubject,
                    joinCode = joinCode,
                    teacherId = uid,
                    teacherName = teacherName,
                    memberUids = listOf(uid)
                )
            )
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    private suspend fun fetchStudentOwnParentIds(studentLinkCode: String?): List<String> {
        if (studentLinkCode.isNullOrBlank()) return emptyList()
        return runCatching {
            val snap = db.collection("student_links").document(studentLinkCode.trim().uppercase()).get().await()
            snap.toObject(StudentLink::class.java)?.parentIds?.take(5) ?: emptyList()
        }.getOrDefault(emptyList())
    }

    suspend fun joinClassroomByCode(
        joinCodeInput: String,
        studentName: String,
        studentLinkCode: String?
    ): Result<String> {
        val code = joinCodeInput.trim().uppercase()
        var path = "class_invites/$code"
        return try {
            val uid = requireUserId()
            require(code.matches(Regex("^[A-Z0-9_-]{4,16}$"))) { "Sinif qoşulma kodu düzgün deyil." }
            val inviteSnap = db.collection("class_invites").document(code).get().await()
            require(inviteSnap.exists()) { "Bu qoşulma kodu ($code) ilə sinif tapılmadı." }
            val invite = inviteSnap.toObject(ClassInvite::class.java)
                ?: throw IllegalStateException("Sinif dəvəti oxunmadı.")

            val ownParents = fetchStudentOwnParentIds(studentLinkCode)
            val newMembers = (listOf(uid) + ownParents).distinct()

            path = "classrooms/${invite.classId}"
            val classUpdate = mutableMapOf<String, Any>(
                "studentIds" to FieldValue.arrayUnion(uid),
                "memberUids" to FieldValue.arrayUnion(*newMembers.toTypedArray()),
                "studentNames.$uid" to studentName.trim().take(80),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            if (ownParents.isNotEmpty()) {
                classUpdate["parentIds"] = FieldValue.arrayUnion(*ownParents.toTypedArray())
            }
            db.collection("classrooms").document(invite.classId).update(classUpdate).await()

            // Backfill memberUids on existing assignments, quizzes, lessons so snapshot listeners immediately stream them
            val cls = db.collection("classrooms").document(invite.classId).get().await()
                .toObject(Classroom::class.java)
            cls?.assignmentIds?.forEach { aid ->
                runCatching {
                    db.collection("assignments").document(aid).update(
                        mapOf(
                            "memberUids" to FieldValue.arrayUnion(*newMembers.toTypedArray()),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
            }
            cls?.quizIds?.forEach { qid ->
                runCatching {
                    db.collection("quizzes").document(qid).update(
                        mapOf(
                            "memberUids" to FieldValue.arrayUnion(*newMembers.toTypedArray()),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
            }
            cls?.lessonIds?.forEach { lid ->
                runCatching {
                    db.collection("lessons").document(lid).update(
                        mapOf(
                            "memberUids" to FieldValue.arrayUnion(*newMembers.toTypedArray()),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
            }

            if (!studentLinkCode.isNullOrBlank()) {
                runCatching {
                    db.collection("student_links").document(studentLinkCode).update(
                        mapOf(
                            "classIds" to FieldValue.arrayUnion(invite.classId),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
            }

            Result.success("${invite.className} (${invite.subject})")
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun addStudentToClassroomByLinkCode(classroom: Classroom, studentLinkCodeInput: String): Result<String> {
        val code = studentLinkCodeInput.trim().uppercase()
        var path = "student_links/$code"
        return try {
            val uid = requireUserId()
            require(classroom.teacherId == uid) { "Yalnız sinfin müəllimi şagird əlavə edə bilər." }
            require(code.matches(Regex("^[A-Z0-9_-]{4,16}$"))) { "Şagird kodu formatı yanlışdır." }

            val linkSnap = db.collection("student_links").document(code).get().await()
            require(linkSnap.exists()) { "Bu şagird kodu ($code) tapılmadı." }
            val link = linkSnap.toObject(StudentLink::class.java)
                ?: throw IllegalStateException("Şagird məlumatı oxunmadı.")

            path = "classrooms/${classroom.id}"
            val newMembers = (listOf(link.studentId) + link.parentIds).distinct()
            val updatedStudentIds = (classroom.studentIds + link.studentId).distinct()
            val updatedParentIds = (classroom.parentIds + link.parentIds).distinct()
            val updatedMemberUids = (classroom.memberUids + newMembers).distinct()
            val updatedNames = classroom.studentNames.toMutableMap().apply {
                put(link.studentId, link.studentName)
            }

            db.collection("classrooms").document(classroom.id).update(
                mapOf(
                    "studentIds" to updatedStudentIds,
                    "parentIds" to updatedParentIds,
                    "memberUids" to updatedMemberUids,
                    "studentNames" to updatedNames,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()

            classroom.assignmentIds.forEach { aid ->
                runCatching {
                    db.collection("assignments").document(aid).update(
                        mapOf(
                            "memberUids" to FieldValue.arrayUnion(*newMembers.toTypedArray()),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
            }
            classroom.quizIds.forEach { qid ->
                runCatching {
                    db.collection("quizzes").document(qid).update(
                        mapOf(
                            "memberUids" to FieldValue.arrayUnion(*newMembers.toTypedArray()),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
            }
            classroom.lessonIds.forEach { lid ->
                runCatching {
                    db.collection("lessons").document(lid).update(
                        mapOf(
                            "memberUids" to FieldValue.arrayUnion(*newMembers.toTypedArray()),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
            }

            sendNotification(
                recipientId = link.studentId,
                senderId = uid,
                title = "Yeni sinfə əlavə olundunuz",
                message = "${classroom.teacherName} sizi ${classroom.name} (${classroom.subject}) sinfinə əlavə etdi.",
                type = NotificationType.CLASSROOM,
                relatedId = classroom.id
            )
            Result.success(link.studentName)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    fun observeLessons(userId: String): Flow<List<Lesson>> = flow {
        require(userId.isNotBlank())
        val path = "lessons"
        emitAll(
            db.collection(path)
                .whereArrayContains("memberUids", userId)
                .snapshots()
                .map { snap ->
                    snap.toObjects(Lesson::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.lessonNumber }
                }
                .handleStreamErrors(userId, OperationType.LIST, path)
        )
    }

    suspend fun logLesson(
        classroom: Classroom,
        title: String,
        topic: String,
        notes: String
    ): Result<Lesson> {
        val lessonId = safeId("lsn")
        val path = "lessons/$lessonId"
        return try {
            val uid = requireUserId()
            val cleanTitle = title.trim().take(120)
            val cleanTopic = topic.trim().take(80)
            require(cleanTitle.length >= 2 && cleanTopic.length >= 2) {
                "Dərs başlığı və mövzu ən azı 2 simvol olmalıdır."
            }
            val nextNumber = classroom.lessonCount + 1L
            val payload = mapOf(
                "classId" to classroom.id,
                "className" to classroom.name,
                "subject" to classroom.subject,
                "teacherId" to uid,
                "lessonNumber" to nextNumber,
                "title" to cleanTitle,
                "topic" to cleanTopic,
                "notes" to notes.trim().take(2000),
                "memberUids" to classroom.memberUids,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            db.collection("lessons").document(lessonId).set(payload).await()
            db.collection("classrooms").document(classroom.id).update(
                mapOf(
                    "lessonCount" to nextNumber,
                    "lessonIds" to FieldValue.arrayUnion(lessonId),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(
                Lesson(
                    id = lessonId,
                    classId = classroom.id,
                    className = classroom.name,
                    subject = classroom.subject,
                    teacherId = uid,
                    lessonNumber = nextNumber,
                    title = cleanTitle,
                    topic = cleanTopic,
                    notes = notes.trim()
                )
            )
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    // --- ASSIGNMENTS & SUBMISSIONS ---

    fun observeAssignments(userId: String): Flow<List<Assignment>> = flow {
        require(userId.isNotBlank())
        val path = "assignments"
        emitAll(
            db.collection(path)
                .whereArrayContains("memberUids", userId)
                .snapshots()
                .map { snap ->
                    snap.toObjects(Assignment::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedBy { it.dueAtMillis }
                }
                .handleStreamErrors(userId, OperationType.LIST, path)
        )
    }

    suspend fun createAssignmentForClassrooms(
        classrooms: List<Classroom>,
        title: String,
        subject: String,
        topic: String,
        description: String,
        assignmentType: AssignmentType,
        dueAtMillis: Long,
        maxScore: Long,
        rubric: String,
        allowLateSubmission: Boolean,
        attachmentName: String?,
        attachmentSummary: String?,
        teacherName: String
    ): Result<Int> {
        var path = "assignments"
        return try {
            val uid = requireUserId()
            require(classrooms.isNotEmpty()) { "Ən azı bir sinif seçilməlidir." }
            val cleanTitle = title.trim().take(120)
            val cleanDesc = description.trim().take(4000)
            require(cleanTitle.length >= 2 && cleanDesc.length >= 2) {
                "Tapşırıq adı və izahı doldurulmalıdır."
            }
            require(maxScore in 1L..1000L) { "Maksimum bal 1 ilə 1000 arasında olmalıdır." }

            classrooms.forEach { cls ->
                val assignmentId = safeId("asg")
                path = "assignments/$assignmentId"
                val payload = mapOf(
                    "title" to cleanTitle,
                    "subject" to subject.trim().ifEmpty { cls.subject }.take(60),
                    "classId" to cls.id,
                    "className" to cls.name,
                    "topic" to topic.trim().ifEmpty { "Ümumi mövzu" }.take(80),
                    "description" to cleanDesc,
                    "assignmentType" to assignmentType.name,
                    "dueAtMillis" to dueAtMillis,
                    "maxScore" to maxScore,
                    "rubric" to rubric.trim().take(2000),
                    "allowLateSubmission" to allowLateSubmission,
                    "attachmentName" to attachmentName?.trim()?.takeIf { it.isNotEmpty() }?.take(150),
                    "attachmentSummary" to attachmentSummary?.trim()?.takeIf { it.isNotEmpty() }?.take(2000),
                    "teacherId" to uid,
                    "teacherName" to teacherName.trim().take(80),
                    "memberUids" to cls.memberUids,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                ).filterValues { it != null } as Map<String, Any>

                db.collection("assignments").document(assignmentId).set(payload).await()
                db.collection("classrooms").document(cls.id).update(
                    mapOf(
                        "assignmentIds" to FieldValue.arrayUnion(assignmentId),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()

                val recipients = (cls.studentIds + cls.parentIds).distinct()
                recipients.forEach { recipient ->
                    sendNotification(
                        recipientId = recipient,
                        senderId = uid,
                        title = "Yeni tapşırıq: $cleanTitle",
                        message = "${cls.name} (${cls.subject}) sinfi üçün yeni tapşırıq əlavə edildi.",
                        type = NotificationType.ASSIGNMENT,
                        relatedId = assignmentId
                    )
                }
            }
            Result.success(classrooms.size)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    fun observeSubmissionsForTeacher(teacherId: String): Flow<List<Submission>> = flow {
        require(teacherId.isNotBlank())
        val path = "submissions"
        emitAll(
            db.collection(path)
                .whereEqualTo("teacherId", teacherId)
                .snapshots()
                .map { snap ->
                    snap.toObjects(Submission::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.submittedAtMillis }
                }
                .handleStreamErrors(teacherId, OperationType.LIST, path)
        )
    }

    fun observeSubmissionsForStudent(studentId: String): Flow<List<Submission>> = flow {
        require(studentId.isNotBlank())
        val path = "submissions"
        emitAll(
            db.collection(path)
                .whereEqualTo("studentId", studentId)
                .snapshots()
                .map { snap ->
                    snap.toObjects(Submission::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.submittedAtMillis }
                }
                .handleStreamErrors(studentId, OperationType.LIST, path)
        )
    }

    fun observeSubmissionsForParent(parentId: String): Flow<List<Submission>> = flow {
        require(parentId.isNotBlank())
        val path = "submissions"
        emitAll(
            db.collection(path)
                .whereArrayContains("parentIds", parentId)
                .snapshots()
                .map { snap ->
                    snap.toObjects(Submission::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.submittedAtMillis }
                }
                .handleStreamErrors(parentId, OperationType.LIST, path)
        )
    }

    suspend fun submitAssignment(
        assignment: Assignment,
        studentName: String,
        studentLinkCode: String?,
        parentIds: List<String>,
        textAnswer: String,
        attachmentName: String?,
        attachmentMimeType: String?,
        attachmentSizeBytes: Long?,
        attachmentPreview: String?,
        existingSubmission: Submission?
    ): Result<Unit> {
        val uid = auth.currentUser?.uid ?: "unauthenticated"
        val subId = "${assignment.id}_$uid"
        val path = "submissions/$subId"
        return try {
            val currentUid = requireUserId()
            val finalSubId = "${assignment.id}_$currentUid"
            val nowMillis = System.currentTimeMillis()
            val isLate = nowMillis > assignment.dueAtMillis
            if (isLate && !assignment.allowLateSubmission) {
                throw IllegalStateException("Bu tapşırığın təhvil müddəti bitib və gecikmiş təqdimata icazə verilmir.")
            }
            require(textAnswer.isNotBlank() || !attachmentName.isNullOrBlank()) {
                "Cavab mətni yazın və ya fayl əlavə edin."
            }

            val ownParents = if (!studentLinkCode.isNullOrBlank()) {
                fetchStudentOwnParentIds(studentLinkCode)
            } else {
                emptyList()
            }

            if (existingSubmission == null) {
                val payload = mapOf(
                    "assignmentId" to assignment.id,
                    "assignmentTitle" to assignment.title,
                    "subject" to assignment.subject,
                    "classId" to assignment.classId,
                    "className" to assignment.className,
                    "teacherId" to assignment.teacherId,
                    "studentId" to currentUid,
                    "studentName" to studentName.trim().take(80),
                    "parentIds" to ownParents,
                    "textAnswer" to textAnswer.trim().take(5000),
                    "attachmentName" to attachmentName?.take(150),
                    "attachmentMimeType" to attachmentMimeType?.take(100),
                    "attachmentSizeBytes" to attachmentSizeBytes,
                    "attachmentPreview" to attachmentPreview?.take(440000),
                    "status" to SubmissionStatus.SUBMITTED.name,
                    "late" to isLate,
                    "maxScore" to assignment.maxScore,
                    "revisionHistory" to listOf("Təqdim edildi (${if (isLate) "gecikmiş" else "vaxtında"})"),
                    "submittedAtMillis" to nowMillis,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                ).filterValues { it != null } as Map<String, Any>
                db.collection("submissions").document(finalSubId).set(payload).await()
            } else {
                val mergedParents = (existingSubmission.parentIds + ownParents).distinct().take(5)
                val updatedHistory = (existingSubmission.revisionHistory +
                    "Yenidən təqdim edildi (${if (isLate) "gecikmiş" else "vaxtında"})").takeLast(30)
                val updates = mutableMapOf<String, Any>(
                    "textAnswer" to textAnswer.trim().take(5000),
                    "status" to SubmissionStatus.RESUBMITTED.name,
                    "late" to isLate,
                    "submittedAtMillis" to nowMillis,
                    "parentIds" to mergedParents,
                    "revisionHistory" to updatedHistory,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                attachmentName?.let { updates["attachmentName"] = it.take(150) }
                attachmentMimeType?.let { updates["attachmentMimeType"] = it.take(100) }
                attachmentSizeBytes?.let { updates["attachmentSizeBytes"] = it }
                attachmentPreview?.let { updates["attachmentPreview"] = it.take(440000) }
                db.collection("submissions").document(finalSubId).update(updates).await()
            }

            if (!studentLinkCode.isNullOrBlank()) {
                runCatching {
                    db.collection("student_links").document(studentLinkCode).update(
                        mapOf(
                            "submissionIds" to FieldValue.arrayUnion(finalSubId),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
            }

            sendNotification(
                recipientId = assignment.teacherId,
                senderId = currentUid,
                title = "Tapşırıq təqdim edildi",
                message = "$studentName '${assignment.title}' tapşırığını təqdim etdi.",
                type = NotificationType.SUBMISSION,
                relatedId = finalSubId
            )
            ownParents.forEach { pId ->
                sendNotification(
                    recipientId = pId,
                    senderId = currentUid,
                    title = "Övladınız tapşırığı təqdim etdi",
                    message = "$studentName '${assignment.title}' tapşırığını sistemə yüklədi.",
                    type = NotificationType.SUBMISSION,
                    relatedId = finalSubId
                )
            }

            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun gradeSubmission(
        submission: Submission,
        score: Long?,
        feedback: String,
        returnForRevision: Boolean
    ): Result<Unit> {
        val path = "submissions/${submission.id}"
        return try {
            val uid = requireUserId()
            val newStatus = if (returnForRevision) SubmissionStatus.RETURNED else SubmissionStatus.GRADED
            if (!returnForRevision) {
                require(score != null && score in 0L..submission.maxScore) {
                    "Bal 0 ilə ${submission.maxScore} arasında olmalıdır."
                }
            }
            val historyEntry = if (returnForRevision) {
                "Yenidən işlənməyə qaytarıldı: ${feedback.trim().take(100)}"
            } else {
                "Qiymət: $score/${submission.maxScore} | Rəy: ${feedback.trim().take(80)}"
            }
            val newHistory = (submission.revisionHistory + historyEntry).takeLast(30)
            val updates = mutableMapOf<String, Any>(
                "status" to newStatus.name,
                "feedback" to feedback.trim().take(2000),
                "revisionHistory" to newHistory,
                "gradedAtMillis" to System.currentTimeMillis(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            if (score != null) {
                updates["score"] = score
            }
            db.collection("submissions").document(submission.id).update(updates).await()

            val notifTitle = if (returnForRevision) "Tapşırıq qaytarıldı" else "Tapşırıq qiymətləndirildi"
            val notifBody = if (returnForRevision) {
                "'${submission.assignmentTitle}' tapşırığı düzəliş üçün qaytarıldı."
            } else {
                "'${submission.assignmentTitle}' üzrə qiymət: $score/${submission.maxScore}"
            }
            sendNotification(
                recipientId = submission.studentId,
                senderId = uid,
                title = notifTitle,
                message = notifBody,
                type = NotificationType.GRADE,
                relatedId = submission.id
            )
            submission.parentIds.forEach { pId ->
                sendNotification(
                    recipientId = pId,
                    senderId = uid,
                    title = notifTitle,
                    message = "${submission.studentName}: $notifBody",
                    type = NotificationType.GRADE,
                    relatedId = submission.id
                )
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    // --- 5-LESSON QUIZZES & AUTO-GRADING ---

    fun observeQuizzes(userId: String): Flow<List<Quiz>> = flow {
        require(userId.isNotBlank())
        val path = "quizzes"
        emitAll(
            db.collection(path)
                .whereArrayContains("memberUids", userId)
                .snapshots()
                .map { snap ->
                    snap.toObjects(Quiz::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.startAtMillis }
                }
                .handleStreamErrors(userId, OperationType.LIST, path)
        )
    }

    fun observeQuizAttemptsForTeacher(teacherId: String): Flow<List<QuizAttempt>> = flow {
        require(teacherId.isNotBlank())
        val path = "quiz_attempts"
        emitAll(
            db.collection(path)
                .whereEqualTo("teacherId", teacherId)
                .snapshots()
                .map { snap ->
                    snap.toObjects(QuizAttempt::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.submittedAtMillis }
                }
                .handleStreamErrors(teacherId, OperationType.LIST, path)
        )
    }

    fun observeQuizAttemptsForStudent(studentId: String): Flow<List<QuizAttempt>> = flow {
        require(studentId.isNotBlank())
        val path = "quiz_attempts"
        emitAll(
            db.collection(path)
                .whereEqualTo("studentId", studentId)
                .snapshots()
                .map { snap ->
                    snap.toObjects(QuizAttempt::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.submittedAtMillis }
                }
                .handleStreamErrors(studentId, OperationType.LIST, path)
        )
    }

    fun observeQuizAttemptsForParent(parentId: String): Flow<List<QuizAttempt>> = flow {
        require(parentId.isNotBlank())
        val path = "quiz_attempts"
        emitAll(
            db.collection(path)
                .whereArrayContains("parentIds", parentId)
                .snapshots()
                .map { snap ->
                    snap.toObjects(QuizAttempt::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.submittedAtMillis }
                }
                .handleStreamErrors(parentId, OperationType.LIST, path)
        )
    }

    suspend fun createQuizWithKeys(
        classroom: Classroom,
        title: String,
        lessonRange: String,
        timeLimitMinutes: Long,
        startAtMillis: Long,
        endAtMillis: Long,
        showResultsMode: ShowResultsMode,
        questionsWithKeys: List<Pair<QuizQuestion, QuizAnswerKeyItem>>,
        teacherName: String
    ): Result<Quiz> {
        val quizId = safeId("qz")
        val path = "quizzes/$quizId"
        return try {
            val uid = requireUserId()
            val cleanTitle = title.trim().take(120)
            require(cleanTitle.length >= 2) { "Testin adı daxil edilməlidir." }
            require(questionsWithKeys.isNotEmpty()) { "Ən azı 1 sual əlavə edilməlidir." }

            val questionsList = questionsWithKeys.map { (q, _) ->
                mapOf(
                    "id" to q.id,
                    "text" to q.text.trim(),
                    "type" to q.type,
                    "options" to q.options,
                    "matchRightOptions" to q.matchRightOptions,
                    "topic" to q.topic.trim().ifEmpty { classroom.subject },
                    "points" to q.points
                )
            }
            val totalMaxScore = questionsWithKeys.sumOf { it.first.points }.coerceAtLeast(1L)

            val quizPayload = mapOf(
                "title" to cleanTitle,
                "subject" to classroom.subject,
                "classId" to classroom.id,
                "className" to classroom.name,
                "teacherId" to uid,
                "teacherName" to teacherName.trim().take(80),
                "lessonRange" to lessonRange.trim().ifEmpty { "1-5" }.take(40),
                "timeLimitMinutes" to timeLimitMinutes.coerceIn(1L, 180L),
                "maxScore" to totalMaxScore,
                "startAtMillis" to startAtMillis,
                "endAtMillis" to endAtMillis.coerceAtLeast(startAtMillis),
                "showResultsMode" to showResultsMode.name,
                "published" to true,
                "questions" to questionsList,
                "memberUids" to classroom.memberUids,
                "allowedRetryStudentIds" to emptyList<String>(),
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            db.collection("quizzes").document(quizId).set(quizPayload).await()

            val answerKeysList = questionsWithKeys.map { (_, k) ->
                mapOf(
                    "questionId" to k.questionId,
                    "correctIndices" to k.correctIndices,
                    "correctText" to k.correctText.trim(),
                    "matchingPairs" to k.matchingPairs
                )
            }
            val keyPayload = mapOf(
                "quizId" to quizId,
                "teacherId" to uid,
                "answers" to answerKeysList,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            db.collection("quiz_keys").document(quizId).set(keyPayload).await()

            db.collection("classrooms").document(classroom.id).update(
                mapOf(
                    "quizIds" to FieldValue.arrayUnion(quizId),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()

            val recipients = (classroom.studentIds + classroom.parentIds).distinct()
            recipients.forEach { recipient ->
                sendNotification(
                    recipientId = recipient,
                    senderId = uid,
                    title = "Yeni təkrar testi: $cleanTitle",
                    message = "${classroom.name} (${classroom.subject}) sinfi üçün ${lessonRange} dərsləri üzrə test aktivləşdirildi.",
                    type = NotificationType.QUIZ,
                    relatedId = quizId
                )
            }

            Result.success(
                Quiz(
                    id = quizId,
                    title = cleanTitle,
                    subject = classroom.subject,
                    classId = classroom.id,
                    className = classroom.name,
                    teacherId = uid,
                    teacherName = teacherName,
                    lessonRange = lessonRange,
                    timeLimitMinutes = timeLimitMinutes,
                    maxScore = totalMaxScore,
                    startAtMillis = startAtMillis,
                    endAtMillis = endAtMillis,
                    showResultsMode = showResultsMode.name,
                    published = true,
                    questions = questionsWithKeys.map { it.first },
                    memberUids = classroom.memberUids
                )
            )
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun submitAndAutoGradeQuiz(
        quiz: Quiz,
        studentName: String,
        studentLinkCode: String?,
        parentIds: List<String>,
        draftAnswers: Map<String, StudentAnswerItem>,
        startedAtMillis: Long,
        existingAttempt: QuizAttempt?
    ): Result<QuizAttempt> {
        val uid = auth.currentUser?.uid ?: "unauthenticated"
        val attemptId = "${quiz.id}_$uid"
        val path = "quiz_attempts/$attemptId"
        return try {
            val currentUid = requireUserId()
            val finalAttemptId = "${quiz.id}_$currentUid"
            val nowMillis = System.currentTimeMillis()

            val rawAnswerMaps = quiz.questions.map { q ->
                val ans = draftAnswers[q.id] ?: StudentAnswerItem(questionId = q.id, maxPoints = q.points)
                mapOf(
                    "questionId" to q.id,
                    "selectedIndices" to ans.selectedIndices,
                    "textAnswer" to ans.textAnswer.trim(),
                    "matchingAnswers" to ans.matchingAnswers,
                    "earnedPoints" to 0L,
                    "maxPoints" to q.points,
                    "correct" to false
                )
            }

            val ownParents = if (!studentLinkCode.isNullOrBlank()) {
                fetchStudentOwnParentIds(studentLinkCode)
            } else {
                emptyList()
            }

            if (existingAttempt == null) {
                val createPayload = mapOf(
                    "quizId" to quiz.id,
                    "quizTitle" to quiz.title,
                    "subject" to quiz.subject,
                    "classId" to quiz.classId,
                    "className" to quiz.className,
                    "teacherId" to quiz.teacherId,
                    "studentId" to currentUid,
                    "studentName" to studentName.trim().take(80),
                    "parentIds" to ownParents,
                    "answers" to rawAnswerMaps,
                    "topicScores" to emptyMap<String, Long>(),
                    "autoScore" to 0L,
                    "openScore" to 0L,
                    "totalScore" to 0L,
                    "maxScore" to quiz.maxScore,
                    "percentage" to 0L,
                    "status" to AttemptStatus.SUBMITTED.name,
                    "attemptNumber" to 1L,
                    "startedAtMillis" to startedAtMillis,
                    "submittedAtMillis" to nowMillis.coerceAtLeast(startedAtMillis),
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                db.collection("quiz_attempts").document(finalAttemptId).set(createPayload).await()
            } else {
                require(currentUid in quiz.allowedRetryStudentIds) {
                    "Bu testə ikinci dəfə daxil olmaq üçün müəllimin icazəsi tələb olunur."
                }
                val mergedParents = (existingAttempt.parentIds + ownParents).distinct().take(5)
                db.collection("quiz_attempts").document(finalAttemptId).update(
                    mapOf(
                        "answers" to rawAnswerMaps,
                        "topicScores" to emptyMap<String, Long>(),
                        "autoScore" to 0L,
                        "openScore" to 0L,
                        "totalScore" to 0L,
                        "percentage" to 0L,
                        "status" to AttemptStatus.SUBMITTED.name,
                        "attemptNumber" to existingAttempt.attemptNumber + 1L,
                        "startedAtMillis" to startedAtMillis,
                        "submittedAtMillis" to nowMillis.coerceAtLeast(startedAtMillis),
                        "parentIds" to mergedParents,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            }

            // Now that attempt exists, Firestore rules allow reading the answer key
            val keySnap = db.collection("quiz_keys").document(quiz.id).get().await()
            val quizKey = keySnap.toObject(QuizKey::class.java)
                ?: throw IllegalStateException("Cavab açarı tapılmadı.")
            val keyMap = quizKey.answers.associateBy { it.questionId }

            var autoScore = 0L
            var hasOpenEnded = false
            val topicEarned = mutableMapOf<String, Long>()
            val topicPossible = mutableMapOf<String, Long>()

            val gradedAnswers = quiz.questions.map { q ->
                val ans = draftAnswers[q.id] ?: StudentAnswerItem(questionId = q.id, maxPoints = q.points)
                val key = keyMap[q.id]
                val topicName = q.topic.ifEmpty { quiz.subject }
                topicPossible[topicName] = (topicPossible[topicName] ?: 0L) + q.points

                val isCorrect: Boolean
                val earned: Long
                when (q.typeEnum()) {
                    QuestionType.SINGLE_CHOICE, QuestionType.TRUE_FALSE -> {
                        val expected = key?.correctIndices?.firstOrNull()
                        isCorrect = expected != null && ans.selectedIndices.firstOrNull() == expected
                        earned = if (isCorrect) q.points else 0L
                    }
                    QuestionType.MULTI_CHOICE -> {
                        val expectedSet = key?.correctIndices?.toSet() ?: emptySet()
                        val actualSet = ans.selectedIndices.toSet()
                        isCorrect = expectedSet.isNotEmpty() && expectedSet == actualSet
                        earned = if (isCorrect) q.points else 0L
                    }
                    QuestionType.FILL_BLANK -> {
                        val expectedText = key?.correctText?.trim()?.lowercase() ?: ""
                        val actualText = ans.textAnswer.trim().lowercase()
                        isCorrect = expectedText.isNotEmpty() && actualText == expectedText
                        earned = if (isCorrect) q.points else 0L
                    }
                    QuestionType.MATCHING -> {
                        val expectedPairs = key?.matchingPairs ?: emptyMap()
                        isCorrect = expectedPairs.isNotEmpty() && expectedPairs.all { (left, right) ->
                            ans.matchingAnswers[left]?.trim() == right.trim()
                        }
                        earned = if (isCorrect) q.points else 0L
                    }
                    QuestionType.OPEN_ENDED -> {
                        hasOpenEnded = true
                        isCorrect = false
                        earned = 0L
                    }
                }
                autoScore += earned
                topicEarned[topicName] = (topicEarned[topicName] ?: 0L) + earned

                StudentAnswerItem(
                    questionId = q.id,
                    selectedIndices = ans.selectedIndices,
                    textAnswer = ans.textAnswer.trim(),
                    matchingAnswers = ans.matchingAnswers,
                    earnedPoints = earned,
                    maxPoints = q.points,
                    correct = isCorrect
                )
            }

            val topicPercentages = topicPossible.mapValues { (topic, maxP) ->
                if (maxP <= 0L) 0L else ((topicEarned[topic] ?: 0L) * 100L) / maxP
            }
            val pct = if (quiz.maxScore <= 0L) 0L else (autoScore * 100L) / quiz.maxScore
            val finalStatus = if (hasOpenEnded) AttemptStatus.PENDING_OPEN_GRADE else AttemptStatus.AUTO_GRADED

            val gradedAnswerMaps = gradedAnswers.map { a ->
                mapOf(
                    "questionId" to a.questionId,
                    "selectedIndices" to a.selectedIndices,
                    "textAnswer" to a.textAnswer,
                    "matchingAnswers" to a.matchingAnswers,
                    "earnedPoints" to a.earnedPoints,
                    "maxPoints" to a.maxPoints,
                    "correct" to a.correct
                )
            }

            db.collection("quiz_attempts").document(finalAttemptId).update(
                mapOf(
                    "answers" to gradedAnswerMaps,
                    "topicScores" to topicPercentages,
                    "autoScore" to autoScore,
                    "totalScore" to autoScore,
                    "percentage" to pct,
                    "status" to finalStatus.name,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()

            if (existingAttempt != null) {
                runCatching {
                    db.collection("quizzes").document(quiz.id).update(
                        mapOf(
                            "allowedRetryStudentIds" to FieldValue.arrayRemove(currentUid),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
            }

            if (!studentLinkCode.isNullOrBlank()) {
                runCatching {
                    db.collection("student_links").document(studentLinkCode).update(
                        mapOf(
                            "attemptIds" to FieldValue.arrayUnion(finalAttemptId),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
            }

            ownParents.forEach { pId ->
                sendNotification(
                    recipientId = pId,
                    senderId = currentUid,
                    title = "Test nəticəsi açıqlandı",
                    message = "$studentName '${quiz.title}' testindən $autoScore/${quiz.maxScore} ($pct%) topladı.",
                    type = NotificationType.QUIZ_RESULT,
                    relatedId = finalAttemptId
                )
            }

            val resultAttempt = QuizAttempt(
                id = finalAttemptId,
                quizId = quiz.id,
                quizTitle = quiz.title,
                subject = quiz.subject,
                classId = quiz.classId,
                className = quiz.className,
                teacherId = quiz.teacherId,
                studentId = currentUid,
                studentName = studentName,
                parentIds = ownParents,
                answers = gradedAnswers,
                topicScores = topicPercentages,
                autoScore = autoScore,
                openScore = 0L,
                totalScore = autoScore,
                maxScore = quiz.maxScore,
                percentage = pct,
                status = finalStatus.name,
                attemptNumber = (existingAttempt?.attemptNumber ?: 0L) + 1L,
                startedAtMillis = startedAtMillis,
                submittedAtMillis = nowMillis
            )
            Result.success(resultAttempt)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun getQuizKeyForDisplay(quizId: String): Result<QuizKey> {
        val path = "quiz_keys/$quizId"
        return try {
            requireUserId()
            val snap = db.collection("quiz_keys").document(quizId).get().await()
            val key = snap.toObject(QuizKey::class.java)
                ?: throw IllegalStateException("Cavab açarı əlçatan deyil.")
            Result.success(key)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.GET, path)
            Result.failure(e)
        }
    }

    suspend fun grantQuizRetry(quizId: String, studentId: String): Result<Unit> {
        val path = "quizzes/$quizId"
        return try {
            requireUserId()
            db.collection("quizzes").document(quizId).update(
                mapOf(
                    "allowedRetryStudentIds" to FieldValue.arrayUnion(studentId),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun gradeOpenQuizAttempt(attempt: QuizAttempt, openScore: Long): Result<Unit> {
        val path = "quiz_attempts/${attempt.id}"
        return try {
            val uid = requireUserId()
            val maxOpen = (attempt.maxScore - attempt.autoScore).coerceAtLeast(0L)
            require(openScore in 0L..maxOpen) { "Açıq sual balı 0 ilə $maxOpen arasında olmalıdır." }
            val total = (attempt.autoScore + openScore).coerceAtMost(attempt.maxScore)
            val pct = if (attempt.maxScore <= 0L) 0L else (total * 100L) / attempt.maxScore
            db.collection("quiz_attempts").document(attempt.id).update(
                mapOf(
                    "openScore" to openScore,
                    "totalScore" to total,
                    "percentage" to pct,
                    "status" to AttemptStatus.FULLY_GRADED.name,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()

            sendNotification(
                recipientId = attempt.studentId,
                senderId = uid,
                title = "Test tam qiymətləndirildi",
                message = "'${attempt.quizTitle}' üzrə yekun balınız: $total/${attempt.maxScore} ($pct%).",
                type = NotificationType.QUIZ_RESULT,
                relatedId = attempt.id
            )
            attempt.parentIds.forEach { pId ->
                sendNotification(
                    recipientId = pId,
                    senderId = uid,
                    title = "Test tam qiymətləndirildi",
                    message = "${attempt.studentName}: '${attempt.quizTitle}' üzrə yekun bal $total/${attempt.maxScore} ($pct%).",
                    type = NotificationType.QUIZ_RESULT,
                    relatedId = attempt.id
                )
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    // --- NOTIFICATIONS ---

    fun observeNotifications(userId: String): Flow<List<NotificationItem>> = flow {
        require(userId.isNotBlank())
        val path = "notifications"
        emitAll(
            db.collection(path)
                .whereEqualTo("recipientId", userId)
                .snapshots()
                .map { snap ->
                    snap.toObjects(NotificationItem::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.createdAt?.seconds ?: 0L }
                }
                .handleStreamErrors(userId, OperationType.LIST, path)
        )
    }

    suspend fun markNotificationRead(notificationId: String): Result<Unit> {
        val path = "notifications/$notificationId"
        return try {
            requireUserId()
            db.collection("notifications").document(notificationId).update(
                mapOf("read" to true, "updatedAt" to FieldValue.serverTimestamp())
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    private suspend fun sendNotification(
        recipientId: String,
        senderId: String,
        title: String,
        message: String,
        type: NotificationType,
        relatedId: String
    ) {
        if (recipientId.isBlank()) return
        val notifId = safeId("ntf")
        val payload = mapOf(
            "recipientId" to recipientId,
            "senderId" to senderId,
            "title" to title.take(120),
            "message" to message.take(500),
            "type" to type.name,
            "relatedId" to relatedId.take(128),
            "read" to false,
            "createdAt" to FieldValue.serverTimestamp(),
            "updatedAt" to FieldValue.serverTimestamp()
        )
        runCatching {
            db.collection("notifications").document(notifId).set(payload).await()
        }
    }
}
