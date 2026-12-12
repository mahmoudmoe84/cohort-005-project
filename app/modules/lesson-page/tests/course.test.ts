import { describe, it, expect, vi, beforeEach } from "vitest";
import * as schema from "~/db/schema";
import { freshLessonFixture } from "./fixtures";
import {
  flattenCourseLessons,
  getCourseWithDetails,
  getLessonById,
  getModuleById,
  getUserById,
} from "../course.server";

vi.mock("~/db", async () => (await import("./fixtures")).dbMock());

let fx: ReturnType<typeof freshLessonFixture>;
beforeEach(() => {
  fx = freshLessonFixture();
});

describe("getCourseWithDetails", () => {
  it("returns the course with its instructor, category, and lessons in order", () => {
    const later = fx.db
      .insert(schema.modules)
      .values({ courseId: fx.course.id, title: "Later", position: 2 })
      .returning()
      .get();
    fx.db
      .insert(schema.lessons)
      .values({ moduleId: later.id, title: "Three", position: 1 })
      .run();

    const course = getCourseWithDetails(fx.course.id);
    expect(course).toMatchObject({
      title: "Test Course",
      instructorName: "Test Instructor",
      categoryName: "Programming",
    });
    expect(
      course?.modules.map((mod) => [
        mod.title,
        mod.lessons.map((lesson) => lesson.title),
      ])
    ).toEqual([
      ["Basics", ["One", "Two"]],
      ["Later", ["Three"]],
    ]);
  });

  it("returns a course with no modules", () => {
    fx.db.delete(schema.lessons).run();
    fx.db.delete(schema.modules).run();
    expect(getCourseWithDetails(fx.course.id)?.modules).toEqual([]);
  });

  it("returns null for an unknown course", () => {
    expect(getCourseWithDetails(9999)).toBeNull();
  });
});

describe("lookups", () => {
  it("finds a lesson, a module and a user by id", () => {
    expect(getLessonById(fx.second.id)?.title).toBe("Two");
    expect(getModuleById(fx.mod.id)?.title).toBe("Basics");
    expect(getUserById(fx.user.id)?.name).toBe("Test User");
  });
});

describe("flattenCourseLessons", () => {
  it("lists every lesson in course order with its module", () => {
    const course = getCourseWithDetails(fx.course.id);
    if (!course) throw new Error("course missing");
    expect(flattenCourseLessons(course)).toEqual([
      {
        id: fx.first.id,
        title: "One",
        moduleId: fx.mod.id,
        moduleTitle: "Basics",
      },
      {
        id: fx.second.id,
        title: "Two",
        moduleId: fx.mod.id,
        moduleTitle: "Basics",
      },
    ]);
  });
});
