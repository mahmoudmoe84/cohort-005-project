import { describe, it, expect } from "vitest";
import { noteEditorState } from "../index";

const base = { savedBody: null, maxLength: 10, saving: false };

describe("noteEditorState", () => {
  it("cannot save an empty note", () => {
    expect(noteEditorState({ ...base, draft: "   " })).toEqual({
      length: 0,
      tooLong: false,
      unsaved: false,
      canSave: false,
    });
  });

  it("can save a new note and counts it without surrounding space", () => {
    expect(noteEditorState({ ...base, draft: "  hello  " })).toEqual({
      length: 5,
      tooLong: false,
      unsaved: true,
      canSave: true,
    });
  });

  it("allows a note of exactly the maximum length", () => {
    const state = noteEditorState({ ...base, draft: "a".repeat(10) });
    expect(state.tooLong).toBe(false);
    expect(state.canSave).toBe(true);
  });

  it("refuses a note over the maximum length", () => {
    const state = noteEditorState({ ...base, draft: "a".repeat(11) });
    expect(state.tooLong).toBe(true);
    expect(state.canSave).toBe(false);
  });

  it("has nothing to save when the draft matches the saved note", () => {
    const state = noteEditorState({
      ...base,
      savedBody: "hello",
      draft: "hello ",
    });
    expect(state.unsaved).toBe(false);
    expect(state.canSave).toBe(false);
  });

  it("can save an edit to the saved note", () => {
    const state = noteEditorState({
      ...base,
      savedBody: "hello",
      draft: "hello you",
    });
    expect(state.unsaved).toBe(true);
    expect(state.canSave).toBe(true);
  });

  it("cannot save again while a save is in flight", () => {
    const state = noteEditorState({ ...base, draft: "hello", saving: true });
    expect(state.canSave).toBe(false);
  });

  it("cannot save a saved note cleared to nothing", () => {
    const state = noteEditorState({ ...base, savedBody: "hello", draft: " " });
    expect(state.unsaved).toBe(true);
    expect(state.canSave).toBe(false);
  });
});
