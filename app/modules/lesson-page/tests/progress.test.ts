import { describe, it, expect, vi, beforeEach } from "vitest";
import { LessonProgressStatus } from "~/db/schema";
import { freshLessonFixture, watchedTo } from "./fixtures";
import {
  calculateWatchProgress,
  getLastWatchPosition,
  getLessonProgress,
  getLessonProgressForCourse,
  markLessonComplete,
  markLessonInProgress,
} from "../progress.server";

vi.mock("~/db", async () => (await import("./fixtures")).dbMock());

let fx: ReturnType<typeof freshLessonFixture>;
beforeEach(() => {
  fx = freshLessonFixture();
});

describe("lesson progress", () => {
  it("has no progress on an untouched lesson", () => {
    expect(getLessonProgress(fx.user.id, fx.first.id)).toBeUndefined();
    expect(getLessonProgressForCourse(fx.user.id, fx.course.id)).toEqual([]);
  });

  it("starts a lesson, then completes it", () => {
    markLessonInProgress(fx.user.id, fx.first.id);
    expect(getLessonProgress(fx.user.id, fx.first.id)?.status).toBe(
      LessonProgressStatus.InProgress
    );

    const done = markLessonComplete(fx.user.id, fx.first.id);
    expect(done.status).toBe(LessonProgressStatus.Completed);
    expect(done.completedAt).not.toBeNull();
  });

  it("does not move a completed lesson back to in progress", () => {
    markLessonComplete(fx.user.id, fx.first.id);
    const again = markLessonInProgress(fx.user.id, fx.first.id);
    expect(again.status).toBe(LessonProgressStatus.Completed);
  });

  it("completes a lesson that was never started", () => {
    markLessonComplete(fx.user.id, fx.second.id);
    expect(getLessonProgress(fx.user.id, fx.second.id)?.status).toBe(
      LessonProgressStatus.Completed
    );
  });

  it("lists only this student's progress in the course", () => {
    markLessonInProgress(fx.user.id, fx.first.id);
    markLessonComplete(fx.user.id, fx.second.id);
    markLessonComplete(fx.instructor.id, fx.first.id);

    const rows = getLessonProgressForCourse(fx.user.id, fx.course.id);
    expect(rows.map((row) => [row.lessonId, row.status]).sort()).toEqual(
      [
        [fx.first.id, LessonProgressStatus.InProgress],
        [fx.second.id, LessonProgressStatus.Completed],
      ].sort()
    );
  });
});

describe("watch position", () => {
  const ids = () => ({ userId: fx.user.id, lessonId: fx.first.id });

  it("starts at zero with no watch events", () => {
    expect(getLastWatchPosition(fx.user.id, fx.first.id)).toBe(0);
    expect(calculateWatchProgress(fx.user.id, fx.first.id, 100)).toBe(0);
  });

  it("resumes from the latest event, not the furthest", () => {
    watchedTo(fx.db, ids(), [
      { seconds: 80, at: "2026-01-01T10:00:00.000Z" },
      { seconds: 30, at: "2026-01-01T11:00:00.000Z" },
    ]);
    expect(getLastWatchPosition(fx.user.id, fx.first.id)).toBe(30);
  });

  it("measures progress by the furthest point reached, capped at 100", () => {
    watchedTo(fx.db, ids(), [
      { seconds: 80, at: "2026-01-01T10:00:00.000Z" },
      { seconds: 30, at: "2026-01-01T11:00:00.000Z" },
    ]);
    expect(calculateWatchProgress(fx.user.id, fx.first.id, 200)).toBe(40);
    expect(calculateWatchProgress(fx.user.id, fx.first.id, 50)).toBe(100);
  });

  it("reports zero for a video with no duration", () => {
    watchedTo(fx.db, ids(), [{ seconds: 10, at: "2026-01-01T10:00:00.000Z" }]);
    expect(calculateWatchProgress(fx.user.id, fx.first.id, 0)).toBe(0);
  });

  it("ignores another student's watching", () => {
    watchedTo(fx.db, { userId: fx.instructor.id, lessonId: fx.first.id }, [
      { seconds: 90, at: "2026-01-01T10:00:00.000Z" },
    ]);
    expect(getLastWatchPosition(fx.user.id, fx.first.id)).toBe(0);
    expect(calculateWatchProgress(fx.user.id, fx.first.id, 100)).toBe(0);
  });
});
