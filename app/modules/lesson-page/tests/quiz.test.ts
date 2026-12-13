import { describe, it, expect, vi, beforeEach } from "vitest";
import { freshLessonFixture, twoQuestionQuiz } from "./fixtures";
import {
  computeResult,
  getBestAttempt,
  getLessonQuiz,
  getQuizByLessonId,
  getQuizWithQuestions,
} from "../quiz.server";

vi.mock("~/db", async () => (await import("./fixtures")).dbMock());

let fx: ReturnType<typeof freshLessonFixture>;
let q: ReturnType<typeof twoQuestionQuiz>;
beforeEach(() => {
  fx = freshLessonFixture();
  q = twoQuestionQuiz(fx.db, fx.first.id);
});

describe("quiz lookup", () => {
  it("finds the lesson's quiz, with questions in order and their options", () => {
    expect(getQuizByLessonId(fx.first.id)?.id).toBe(q.quiz.id);
    expect(getQuizByLessonId(fx.second.id)).toBeUndefined();

    const quiz = getQuizWithQuestions(q.quiz.id);
    expect(quiz?.questions.map((question) => question.id)).toEqual([
      q.trueFalse.id,
      q.choice.id,
    ]);
    expect(quiz?.questions[0].options).toHaveLength(2);
  });

  it("finds a quiz by id only on its own lesson", () => {
    expect(getLessonQuiz(fx.first.id, q.quiz.id)?.id).toBe(q.quiz.id);
    expect(getLessonQuiz(fx.second.id, q.quiz.id)).toBeUndefined();
    expect(getLessonQuiz(fx.first.id, 9999)).toBeUndefined();
  });

  it("has no quiz for an unknown id", () => {
    expect(getQuizWithQuestions(9999)).toBeNull();
  });
});

describe("computeResult", () => {
  it("grades every answer right as a pass with an A", () => {
    const result = computeResult(fx.user.id, q.quiz.id, {
      [q.choice.id]: q.choice.right,
      [q.trueFalse.id]: q.trueFalse.right,
    });
    expect(result).toMatchObject({
      score: 1,
      passed: true,
      grade: "A",
      totalCorrect: 2,
      totalQuestions: 2,
    });
  });

  it("marks a wrong and an unanswered question, and fails", () => {
    const result = computeResult(fx.user.id, q.quiz.id, {
      [q.choice.id]: q.choice.wrong,
    });
    expect(result).toMatchObject({ score: 0, passed: false, grade: "F" });
    expect(result?.questionResults).toEqual([
      {
        questionId: q.trueFalse.id,
        correct: false,
        selectedOptionId: null,
        correctOptionId: null,
      },
      {
        questionId: q.choice.id,
        correct: false,
        selectedOptionId: q.choice.wrong,
        correctOptionId: q.choice.right,
      },
    ]);
  });

  it("records the attempt so the best one can be shown", () => {
    computeResult(fx.user.id, q.quiz.id, { [q.choice.id]: q.choice.right });
    computeResult(fx.user.id, q.quiz.id, {
      [q.choice.id]: q.choice.right,
      [q.trueFalse.id]: q.trueFalse.right,
    });
    expect(getBestAttempt(fx.user.id, q.quiz.id)).toMatchObject({
      score: 1,
      passed: true,
    });
    expect(getBestAttempt(fx.instructor.id, q.quiz.id)).toBeUndefined();
  });

  it("returns null for an unknown quiz", () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(computeResult(fx.user.id, 9999, {})).toBeNull();
    quiet.mockRestore();
  });
});
