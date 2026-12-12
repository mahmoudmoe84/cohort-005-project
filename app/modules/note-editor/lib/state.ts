export type NoteEditorState = {
  /** Characters that will be saved: the draft without surrounding space. */
  length: number;
  tooLong: boolean;
  /** The draft differs from what is saved. */
  unsaved: boolean;
  canSave: boolean;
};

export function noteEditorState({
  draft,
  savedBody,
  maxLength,
  saving,
}: {
  draft: string;
  /** As the server stored it: already trimmed. */
  savedBody: string | null;
  maxLength: number;
  saving: boolean;
}): NoteEditorState {
  const trimmed = draft.trim();
  const length = trimmed.length;
  const tooLong = length > maxLength;
  const unsaved = trimmed !== (savedBody ?? "");
  return {
    length,
    tooLong,
    unsaved,
    canSave: unsaved && length > 0 && !tooLong && !saving,
  };
}
