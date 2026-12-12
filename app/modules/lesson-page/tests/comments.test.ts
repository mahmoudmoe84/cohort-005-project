import { describe, it, expect, vi, beforeEach } from "vitest";
import { createComment, deleteComment } from "~/lib/comments.server";
import { fakeNotifications } from "~/lib/notifications.fake.server";
import { freshLessonFixture } from "./fixtures";
import { getLessonThread, renderThread } from "../comments.server";
import { getCommentById } from "../course.server";

vi.mock("~/db", async () => (await import("./fixtures")).dbMock());

const NOW = new Date(2026, 9, 6, 12, 0, 0);

let fx: ReturnType<typeof freshLessonFixture>;
beforeEach(() => {
  fx = freshLessonFixture();
});

async function post(
  authorId: number,
  body: string,
  parentId: number | null = null
) {
  const result = await createComment(
    fx.db,
    authorId,
    fx.first.id,
    parentId,
    body,
    NOW,
    fakeNotifications()
  );
  if (!result.ok) throw new Error(result.error);
  return result.comment.id;
}

async function remove(commentId: number, userId: number) {
  await deleteComment(
    fx.db,
    commentId,
    userId,
    false,
    NOW,
    fakeNotifications()
  );
}

describe("getLessonThread", () => {
  it("is empty for a lesson with no comments, or no lesson", () => {
    expect(getLessonThread(fx.first.id)).toEqual([]);
    expect(getLessonThread(9999)).toEqual([]);
  });

  it("nests replies under their question and marks the instructor", async () => {
    const question = await post(fx.user.id, "How do generics work?");
    await post(
      fx.instructor.id,
      "Like function parameters, for types.",
      question
    );

    const [thread] = getLessonThread(fx.first.id);
    expect(thread).toMatchObject({
      id: question,
      deleted: false,
      author: { id: fx.user.id, isInstructor: false, isPlatformAdmin: false },
    });
    expect(thread.replies).toHaveLength(1);
    expect(thread.replies[0].author).toMatchObject({
      id: fx.instructor.id,
      isInstructor: true,
    });
    expect(getCommentById(question)?.body).toBe("How do generics work?");
  });

  it("blanks a deleted question that still has replies", async () => {
    const question = await post(fx.user.id, "A question to delete");
    await post(fx.instructor.id, "An answer that stays.", question);
    await remove(question, fx.user.id);

    const [thread] = getLessonThread(fx.first.id);
    expect(thread).toMatchObject({ deleted: true, body: "", editedAt: null });
    expect(thread.replies).toHaveLength(1);
  });

  it("drops a deleted question with no replies, and deleted replies", async () => {
    await remove(await post(fx.user.id, "Never mind, solved it"), fx.user.id);
    const kept = await post(fx.user.id, "Another question");
    await remove(await post(fx.user.id, "A reply to remove", kept), fx.user.id);

    const thread = getLessonThread(fx.first.id);
    expect(thread.map((comment) => comment.id)).toEqual([kept]);
    expect(thread[0].replies).toEqual([]);
  });
});

describe("renderThread", () => {
  it("renders bodies to HTML, and nothing for a deleted comment", async () => {
    const question = await post(fx.user.id, "Is **this** bold?");
    await post(fx.instructor.id, "Yes it is.", question);
    const doomed = await post(fx.user.id, "Delete me please");
    await post(fx.instructor.id, "Keeps the question visible.", doomed);
    await remove(doomed, fx.user.id);

    const [first, second] = await renderThread(getLessonThread(fx.first.id));
    expect(first.bodyHtml).toContain("<strong>this</strong>");
    expect(first.replies[0].bodyHtml).toContain("Yes it is.");
    expect(second.bodyHtml).toBe("");
  });
});
