const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const TEACHER_UID = "teacher_nigar_1";
const STUDENT_UID = "student_aysel_1";
const OTHER_STUDENT_UID = "student_murad_2";
const PARENT_UID = "parent_leyla_1";
const OTHER_PARENT_UID = "parent_other_2";

const [emulatorHost, emulatorPortStr] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"
).split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

function pastDate(msOffset = 2000) {
  return new Date(Date.now() - msOffset);
}

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

test("Unauthenticated users cannot read or write any collection", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauthDb.collection("classrooms").get());
  await assertFails(unauthDb.collection("assignments").get());
  await assertFails(
    unauthDb.collection("users").doc(STUDENT_UID).set({
      userId: STUDENT_UID,
      fullName: "Anon",
      email: "anon@example.com",
      role: "STUDENT",
      notificationsEnabled: true,
      darkModeEnabled: false,
      createdAt: pastDate(),
      updatedAt: pastDate(),
    })
  );
});

test("Role security: teacher registration requires valid teacherCode and role is immutable on update", async () => {
  const teacherDb = testEnv.authenticatedContext(TEACHER_UID).firestore();
  const studentDb = testEnv.authenticatedContext(STUDENT_UID).firestore();
  const now = pastDate(5000);

  await assertFails(
    studentDb.collection("users").doc(STUDENT_UID).set({
      userId: STUDENT_UID,
      fullName: "Fake Teacher",
      email: "fake@edu.az",
      role: "TEACHER",
      teacherCode: "WRONG",
      notificationsEnabled: true,
      darkModeEnabled: false,
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(
    studentDb.collection("users").doc(STUDENT_UID).set({
      userId: STUDENT_UID,
      fullName: "Aysel Məmmədova",
      email: "aysel@edu.az",
      role: "STUDENT",
      gradeLevel: "8A",
      studentLinkCode: "ST8492",
      notificationsEnabled: true,
      darkModeEnabled: false,
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertFails(
    studentDb.collection("users").doc(STUDENT_UID).update({
      role: "TEACHER",
      updatedAt: pastDate(1000),
    })
  );

  await assertSucceeds(
    teacherDb.collection("users").doc(TEACHER_UID).set({
      userId: TEACHER_UID,
      fullName: "Nigar Məmmədova",
      email: "nigar@edu.az",
      role: "TEACHER",
      teacherCode: "EDU-2026",
      subject: "Biologiya",
      notificationsEnabled: true,
      darkModeEnabled: false,
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertFails(studentDb.collection("users").doc(TEACHER_UID).get());
});

test("Classroom lifecycle and strict family isolation", async () => {
  const teacherDb = testEnv.authenticatedContext(TEACHER_UID).firestore();
  const studentDb = testEnv.authenticatedContext(STUDENT_UID).firestore();
  const otherDb = testEnv.authenticatedContext(OTHER_STUDENT_UID).firestore();
  const parentDb = testEnv.authenticatedContext(PARENT_UID).firestore();
  const otherParentDb = testEnv.authenticatedContext(OTHER_PARENT_UID).firestore();
  const now = pastDate(5000);

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection("users").doc(TEACHER_UID).set({
      userId: TEACHER_UID,
      fullName: "Nigar Məmmədova",
      email: "nigar@edu.az",
      role: "TEACHER",
      teacherCode: "EDU-2026",
      subject: "Biologiya",
      notificationsEnabled: true,
      darkModeEnabled: false,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("users").doc(STUDENT_UID).set({
      userId: STUDENT_UID,
      fullName: "Aysel Məmmədova",
      email: "aysel@edu.az",
      role: "STUDENT",
      gradeLevel: "8A",
      studentLinkCode: "ST8492",
      notificationsEnabled: true,
      darkModeEnabled: false,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("student_links").doc("ST8492").set({
      linkCode: "ST8492",
      studentId: STUDENT_UID,
      studentName: "Aysel Məmmədova",
      gradeLevel: "8A",
      parentIds: [PARENT_UID],
      classIds: [],
      submissionIds: [],
      attemptIds: [],
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("users").doc(PARENT_UID).set({
      userId: PARENT_UID,
      fullName: "Kamal Məmmədov",
      email: "kamal@edu.az",
      role: "PARENT",
      linkedStudentId: STUDENT_UID,
      linkedStudentName: "Aysel Məmmədova",
      notificationsEnabled: true,
      darkModeEnabled: false,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("users").doc(OTHER_PARENT_UID).set({
      userId: OTHER_PARENT_UID,
      fullName: "Başqa Valideyn",
      email: "otherp@edu.az",
      role: "PARENT",
      linkedStudentId: OTHER_STUDENT_UID,
      linkedStudentName: "Murad Əliyev",
      notificationsEnabled: true,
      darkModeEnabled: false,
      createdAt: now,
      updatedAt: now,
    });
  });

  // Student cannot create classroom
  await assertFails(
    studentDb.collection("classrooms").doc("class_8a").set({
      name: "8A",
      gradeLevel: "8",
      subject: "Biologiya",
      joinCode: "BIO8A1",
      teacherId: STUDENT_UID,
      teacherName: "Aysel Məmmədova",
      lessonCount: 0,
      studentIds: [],
      parentIds: [],
      memberUids: [STUDENT_UID],
      studentNames: {},
      assignmentIds: [],
      quizIds: [],
      lessonIds: [],
      createdAt: now,
      updatedAt: now,
    })
  );

  // Teacher creates classroom & invite
  await assertSucceeds(
    teacherDb.collection("classrooms").doc("class_8a").set({
      name: "8A",
      gradeLevel: "8",
      subject: "Biologiya",
      joinCode: "BIO8A1",
      teacherId: TEACHER_UID,
      teacherName: "Nigar Məmmədova",
      lessonCount: 0,
      studentIds: [],
      parentIds: [],
      memberUids: [TEACHER_UID],
      studentNames: {},
      assignmentIds: [],
      quizIds: [],
      lessonIds: [],
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(
    teacherDb.collection("class_invites").doc("BIO8A1").set({
      joinCode: "BIO8A1",
      classId: "class_8a",
      className: "8A",
      subject: "Biologiya",
      gradeLevel: "8",
      teacherId: TEACHER_UID,
      teacherName: "Nigar Məmmədova",
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(studentDb.collection("class_invites").doc("BIO8A1").get());
  await assertFails(studentDb.collection("class_invites").get());

  // Student joins classroom (adding self + verified parent)
  await assertSucceeds(
    studentDb.collection("classrooms").doc("class_8a").update({
      studentIds: [STUDENT_UID],
      parentIds: [PARENT_UID],
      memberUids: [TEACHER_UID, STUDENT_UID, PARENT_UID],
      studentNames: { [STUDENT_UID]: "Aysel Məmmədova" },
      updatedAt: pastDate(1000),
    })
  );

  // Student CANNOT add unrelated parent to classroom
  await assertFails(
    studentDb.collection("classrooms").doc("class_8a").update({
      parentIds: [PARENT_UID, OTHER_PARENT_UID],
      memberUids: [TEACHER_UID, STUDENT_UID, PARENT_UID, OTHER_PARENT_UID],
      updatedAt: pastDate(800),
    })
  );

  // Other parent cannot hijack student_links
  await assertFails(
    otherParentDb.collection("student_links").doc("ST8492").update({
      parentIds: [PARENT_UID, OTHER_PARENT_UID],
      updatedAt: pastDate(600),
    })
  );

  await assertSucceeds(
    studentDb.collection("classrooms").where("memberUids", "array-contains", STUDENT_UID).get()
  );
  await assertFails(studentDb.collection("classrooms").get());
  await assertFails(otherDb.collection("classrooms").doc("class_8a").get());
});

test("Assignments, submissions, and quiz answer-key gating enforce strict server-side integrity", async () => {
  const teacherDb = testEnv.authenticatedContext(TEACHER_UID).firestore();
  const studentDb = testEnv.authenticatedContext(STUDENT_UID).firestore();
  const otherDb = testEnv.authenticatedContext(OTHER_STUDENT_UID).firestore();
  const parentDb = testEnv.authenticatedContext(PARENT_UID).firestore();
  const otherParentDb = testEnv.authenticatedContext(OTHER_PARENT_UID).firestore();
  const now = pastDate(10000);

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection("users").doc(TEACHER_UID).set({
      userId: TEACHER_UID,
      fullName: "Nigar Məmmədova",
      email: "nigar@edu.az",
      role: "TEACHER",
      teacherCode: "EDU-2026",
      subject: "Biologiya",
      notificationsEnabled: true,
      darkModeEnabled: false,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("users").doc(STUDENT_UID).set({
      userId: STUDENT_UID,
      fullName: "Aysel Məmmədova",
      email: "aysel@edu.az",
      role: "STUDENT",
      gradeLevel: "8A",
      studentLinkCode: "ST8492",
      notificationsEnabled: true,
      darkModeEnabled: false,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("student_links").doc("ST8492").set({
      linkCode: "ST8492",
      studentId: STUDENT_UID,
      studentName: "Aysel Məmmədova",
      gradeLevel: "8A",
      parentIds: [PARENT_UID],
      classIds: ["class_8a"],
      submissionIds: [],
      attemptIds: [],
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("users").doc(PARENT_UID).set({
      userId: PARENT_UID,
      fullName: "Kamal Məmmədov",
      email: "kamal@edu.az",
      role: "PARENT",
      linkedStudentId: STUDENT_UID,
      linkedStudentName: "Aysel Məmmədova",
      notificationsEnabled: true,
      darkModeEnabled: false,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("classrooms").doc("class_8a").set({
      name: "8A",
      gradeLevel: "8",
      subject: "Biologiya",
      joinCode: "BIO8A1",
      teacherId: TEACHER_UID,
      teacherName: "Nigar Məmmədova",
      lessonCount: 5,
      studentIds: [STUDENT_UID],
      parentIds: [PARENT_UID],
      memberUids: [TEACHER_UID, STUDENT_UID, PARENT_UID],
      studentNames: { [STUDENT_UID]: "Aysel Məmmədova" },
      assignmentIds: [],
      quizIds: [],
      lessonIds: [],
      createdAt: now,
      updatedAt: now,
    });
  });

  // Teacher creates assignment
  await assertSucceeds(
    teacherDb.collection("assignments").doc("asgn_1").set({
      title: "Qanın tərkibi və funksiyaları",
      subject: "Biologiya",
      classId: "class_8a",
      className: "8A",
      topic: "Qan dövranı",
      description: "Qanın formalı elementlərini izah edin.",
      assignmentType: "WRITTEN",
      dueAtMillis: Date.now() + 86400000,
      maxScore: 10,
      rubric: "Tam və dəqiq izah - 10 bal",
      allowLateSubmission: true,
      teacherId: TEACHER_UID,
      teacherName: "Nigar Məmmədova",
      memberUids: [TEACHER_UID, STUDENT_UID, PARENT_UID],
      createdAt: now,
      updatedAt: now,
    })
  );

  // Student CANNOT spoof score/GRADED status on create
  await assertFails(
    studentDb.collection("submissions").doc("asgn_1_" + STUDENT_UID).set({
      assignmentId: "asgn_1",
      assignmentTitle: "Qanın tərkibi və funksiyaları",
      subject: "Biologiya",
      classId: "class_8a",
      className: "8A",
      teacherId: TEACHER_UID,
      studentId: STUDENT_UID,
      studentName: "Aysel Məmmədova",
      parentIds: [PARENT_UID],
      textAnswer: "Eritrositlər oksigen daşıyır.",
      status: "GRADED",
      score: 10,
      late: false,
      maxScore: 10,
      revisionHistory: ["Təqdim edildi"],
      submittedAtMillis: Date.now(),
      createdAt: now,
      updatedAt: now,
    })
  );

  // Valid submission succeeds
  await assertSucceeds(
    studentDb.collection("submissions").doc("asgn_1_" + STUDENT_UID).set({
      assignmentId: "asgn_1",
      assignmentTitle: "Qanın tərkibi və funksiyaları",
      subject: "Biologiya",
      classId: "class_8a",
      className: "8A",
      teacherId: TEACHER_UID,
      studentId: STUDENT_UID,
      studentName: "Aysel Məmmədova",
      parentIds: [PARENT_UID],
      textAnswer: "Eritrositlər oksigen daşıyır.",
      status: "SUBMITTED",
      late: false,
      maxScore: 10,
      revisionHistory: ["Təqdim edildi"],
      submittedAtMillis: Date.now(),
      createdAt: now,
      updatedAt: now,
    })
  );

  // Teacher grades submission
  await assertSucceeds(
    teacherDb.collection("submissions").doc("asgn_1_" + STUDENT_UID).update({
      score: 9,
      feedback: "Əla işdir!",
      status: "GRADED",
      revisionHistory: ["Təqdim edildi", "Qiymət: 9/10"],
      gradedAtMillis: Date.now(),
      updatedAt: pastDate(500),
    })
  );

  // Parent reads own child's submission; other parent and other student fail
  await assertSucceeds(
    parentDb.collection("submissions").where("parentIds", "array-contains", PARENT_UID).get()
  );
  await assertFails(otherParentDb.collection("submissions").doc("asgn_1_" + STUDENT_UID).get());
  await assertFails(otherDb.collection("submissions").doc("asgn_1_" + STUDENT_UID).get());

  // Teacher creates AFTER_CLOSE quiz + quiz_key
  await assertSucceeds(
    teacherDb.collection("quizzes").doc("quiz_after").set({
      title: "Qan dövranı sistemi (gizli açar)",
      subject: "Biologiya",
      classId: "class_8a",
      className: "8A",
      teacherId: TEACHER_UID,
      teacherName: "Nigar Məmmədova",
      lessonRange: "1-5",
      timeLimitMinutes: 15,
      maxScore: 10,
      startAtMillis: Date.now() - 1000,
      endAtMillis: Date.now() + 86400000,
      showResultsMode: "AFTER_CLOSE",
      published: true,
      questions: [
        {
          id: "q1",
          text: "Oksigeni hansı hüceyrələr daşıyır?",
          type: "SINGLE_CHOICE",
          options: ["Eritrositlər", "Leykositlər", "Trombositlər"],
          topic: "Qan dövranı",
          points: 10,
        },
      ],
      memberUids: [TEACHER_UID, STUDENT_UID, PARENT_UID],
      allowedRetryStudentIds: [],
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(
    teacherDb.collection("quiz_keys").doc("quiz_after").set({
      quizId: "quiz_after",
      teacherId: TEACHER_UID,
      answers: [{ questionId: "q1", correctIndices: [0], correctText: "Eritrositlər" }],
      createdAt: now,
      updatedAt: now,
    })
  );

  // BEFORE attempt, student CANNOT read quiz_keys
  await assertFails(studentDb.collection("quiz_keys").doc("quiz_after").get());

  // Student submits attempt (autoScore must start at 0, status SUBMITTED)
  await assertSucceeds(
    studentDb.collection("quiz_attempts").doc("quiz_after_" + STUDENT_UID).set({
      quizId: "quiz_after",
      quizTitle: "Qan dövranı sistemi (gizli açar)",
      subject: "Biologiya",
      classId: "class_8a",
      className: "8A",
      teacherId: TEACHER_UID,
      studentId: STUDENT_UID,
      studentName: "Aysel Məmmədova",
      parentIds: [PARENT_UID],
      answers: [{ questionId: "q1", selectedIndices: [0], textAnswer: "" }],
      topicScores: {},
      autoScore: 0,
      openScore: 0,
      totalScore: 0,
      maxScore: 10,
      percentage: 0,
      status: "SUBMITTED",
      attemptNumber: 1,
      startedAtMillis: Date.now() - 30000,
      submittedAtMillis: Date.now(),
      createdAt: now,
      updatedAt: now,
    })
  );

  // During SUBMITTED status, student reads key to auto-grade and commits AUTO_GRADED
  await assertSucceeds(studentDb.collection("quiz_keys").doc("quiz_after").get());
  await assertSucceeds(
    studentDb.collection("quiz_attempts").doc("quiz_after_" + STUDENT_UID).update({
      answers: [{ questionId: "q1", selectedIndices: [0], textAnswer: "", earnedPoints: 10, maxPoints: 10, correct: true }],
      topicScores: { "Qan dövranı": 100 },
      autoScore: 10,
      totalScore: 10,
      percentage: 100,
      status: "AUTO_GRADED",
      updatedAt: pastDate(200),
    })
  );

  // AFTER grading an AFTER_CLOSE quiz while still open, student CANNOT re-read quiz_keys!
  await assertFails(studentDb.collection("quiz_keys").doc("quiz_after").get());

  // Other student still cannot read quiz_keys
  await assertFails(otherDb.collection("quiz_keys").doc("quiz_after").get());
});
