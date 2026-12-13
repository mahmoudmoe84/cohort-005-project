import { createTestDb, seedBaseData, type TestDb } from "~/test/setup";
import * as schema from "~/db/schema";

// The module reads the app's `~/db`; each test swaps in a fresh in-memory one.
export const current: { db?: TestDb } = {};

export function freshLessonFixture() {
  const db = createTestDb();
  current.db = db;
  const base = seedBaseData(db);
  const mod = db
    .insert(schema.modules)
    .values({ courseId: base.course.id, title: "Basics", position: 1 })
    .returning()
    .get();
  const [first, second] = ["One", "Two"].map((title, index) =>
    db
      .insert(schema.lessons)
      .values({ moduleId: mod.id, title, position: index + 1 })
      .returning()
      .get()
  );
  return { db, ...base, mod, first, second };
}

export function watchedTo(
  db: TestDb,
  ids: { userId: number; lessonId: number },
  positions: Array<{ seconds: number; at: string }>
) {
  for (const { seconds, at } of positions) {
    db.insert(schema.videoWatchEvents)
      .values({
        ...ids,
        eventType: "progress",
        positionSeconds: seconds,
        createdAt: at,
      })
      .run();
  }
}

/** For `vi.mock("~/db", dbMock)`: forwards to whichever database the test made. */
export function dbMock() {
  return {
    db: new Proxy(
      {},
      { get: (_target, prop) => Reflect.get(current.db as object, prop) }
    ),
  };
}

/** A quiz with one multiple-choice and one true/false question. */
export function twoQuestionQuiz(db: TestDb, lessonId: number) {
  const quiz = db
    .insert(schema.quizzes)
    .values({ lessonId, title: "Check", passingScore: 0.7 })
    .returning()
    .get();
  const question = (
    questionType: schema.QuestionType,
    position: number,
    options: Array<[string, boolean]>
  ) => {
    const row = db
      .insert(schema.quizQuestions)
      .values({ quizId: quiz.id, questionText: "?", questionType, position })
      .returning()
      .get();
    const [right, wrong] = options
      .map(([optionText, isCorrect]) =>
        db
          .insert(schema.quizOptions)
          .values({ questionId: row.id, optionText, isCorrect })
          .returning()
          .get()
      )
      .sort((a, b) => Number(b.isCorrect) - Number(a.isCorrect));
    return { id: row.id, right: right.id, wrong: wrong.id };
  };
  const choice = question(schema.QuestionType.MultipleChoice, 2, [
    ["wrong", false],
    ["right", true],
  ]);
  const trueFalse = question(schema.QuestionType.TrueFalse, 1, [
    ["True", true],
    ["False", false],
  ]);
  return { quiz, choice, trueFalse };
}
