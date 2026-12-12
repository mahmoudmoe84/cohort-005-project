import { useState } from "react";
import { useFetcher } from "react-router";
import { Lock, NotebookPen } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { Textarea } from "~/components/ui/textarea";
import { MAX_NOTE_LENGTH } from "~/lib/notes";
import { cn, formatRelativeTime } from "~/lib/utils";
import { noteEditorState, type NoteEditorState } from "~/modules/note-editor";

export type SavedNote = { body: string; updatedAt: string } | null;

/** Render with `key={lessonId}` so the draft starts over on each Lesson. */
export function LessonNote({ note }: { note: SavedNote }) {
  const fetcher = useFetcher<{ ok: boolean; error?: string }>();
  const [draft, setDraft] = useState(note?.body ?? "");
  const saving = fetcher.state !== "idle";
  const error = fetcher.data?.error;
  const state = noteEditorState({
    draft,
    savedBody: note?.body ?? null,
    maxLength: MAX_NOTE_LENGTH,
    saving,
  });

  return (
    <Card className="mb-8">
      <CardContent className="space-y-4 px-6">
        <NoteHeader />

        <fetcher.Form method="post" className="space-y-2">
          <input type="hidden" name="intent" value="save-note" />
          <Textarea
            name="body"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Jot down what you want to remember from this lesson."
            aria-label="Your notes"
            className="min-h-28"
          />
          <div className="flex items-center gap-3">
            <Button type="submit" size="sm" disabled={!state.canSave}>
              {saving ? "Saving..." : "Save note"}
            </Button>
            <NoteStatus error={error} state={state} note={note} />
            <span
              className={cn(
                "ml-auto text-xs",
                state.tooLong ? "text-destructive" : "text-muted-foreground"
              )}
            >
              {state.length} / {MAX_NOTE_LENGTH}
            </span>
          </div>
        </fetcher.Form>
      </CardContent>
    </Card>
  );
}

function NoteStatus({
  error,
  state,
  note,
}: {
  error: string | undefined;
  state: NoteEditorState;
  note: SavedNote;
}) {
  if (error) return <span className="text-sm text-destructive">{error}</span>;
  // Save is disabled in these two cases; say why instead of leaving it greyed.
  if (state.tooLong) {
    return (
      <span className="text-xs text-destructive">
        Shorten your note to {MAX_NOTE_LENGTH.toLocaleString()} characters to
        save it
      </span>
    );
  }
  if (state.unsaved && state.length === 0) {
    return (
      <span className="text-xs text-muted-foreground">
        A note can&apos;t be empty
      </span>
    );
  }
  if (state.unsaved && note) {
    return (
      <span className="text-xs text-muted-foreground">Unsaved changes</span>
    );
  }
  if (!note) return null;
  return (
    <span suppressHydrationWarning className="text-xs text-muted-foreground">
      Saved · last edited {formatRelativeTime(note.updatedAt)}
    </span>
  );
}

function NoteHeader() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <NotebookPen className="size-5 text-primary" />
        <h2 className="text-xl font-semibold">Your notes</h2>
      </div>
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        <Lock className="size-3" />
        Only you can read these
      </span>
    </div>
  );
}
