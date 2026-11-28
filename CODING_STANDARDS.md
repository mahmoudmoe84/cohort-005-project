# Coding standards

Judgement calls for review. Formatting and mechanical rules belong to the
checks in `npm run check`, not here.

## Loaders and actions

### Fail with a thrown response, not a return value

A loader or an action that cannot continue throws. It does not return an
error shape for the component to unpack.

```ts
if (!course) throw data("Course not found", { status: 404 });
```

The route then has one success path. A returned error shape gives every
component a second path to forget about.

### Validate at the edge, trust inside

Form data, search parameters and request bodies get a zod schema at the
boundary, before the values reach any query. After that the value has a type
and you do not check it again. Watch numbers especially: `Number("")` is `0`,
and `0` is a valid id in most schemas. An empty `lessonId` once opened lesson
0 for every learner.

### Check permission in the action, not only the loader

A loader guard does not protect an action. They are separate requests. For a
week anybody who was signed in could approve a refund by posting to
`/admin/refunds`.

### A route does not query data a module owns

Once a module owns a feature's data, the route asks the module for it and
does not import `~/db` or `drizzle-orm` itself. The instructor analytics
route gets everything from `instructorAnalytics`. A query in the loader
splits the feature's rules across two files, and the module's tests stop
covering what the page shows. Module boundaries:
[app/modules/README.md](./app/modules/README.md).

### Never put a secret in the client bundle

Anything the browser can read is public. Secrets stay in `.server` files.

## Data

### Wrap related writes in a transaction

Two writes that must both land, or neither, go in a transaction. If the second
one fails and the first stayed, you have invented a state nothing knows how to
read. (The refund bug: the refund was approved, the enrollment was never
ended, and the learner kept the course.)

### Query once, not once per row

A query inside a loop is N+1 queries. Use a join, or one query with an `IN`.
The notes loader ran one query per lesson, forty lessons per course.

### Paginate anything that can grow

A query with no limit is fine on a seeded database and fatal on a real one.
If the row count is a function of how long the product has been alive, add a
limit. The instructor's students page timed out on the first big course.

### Select the columns you need

Selecting everything reads data you do not want and ties the caller to the
shape of the table. Name the columns.

### Soft-delete anything a person can point at

If another row references it, or a person has a link to it, do not delete it.
Mark it deleted and filter it out on read. Deleting a lesson used to take the
learners' notes and bookmarks with it.

### Enumerations live in the schema file

A status string that the code compares against is an enum in
`app/db/schema.ts`, not a literal repeated in six places. Refund status was
`"pending"` in four files and `"Pending"` in one.

### Derive, do not store

If a value can be worked out from another value you already hold, work it out.
Storing it gives you two things that must agree, and one day they will not.

```ts
// Bad
const [items, setItems] = useState(rows);
const [count, setCount] = useState(rows.length);

// Good
const [items, setItems] = useState(rows);
const count = items.length;
```

## Design

### Let the code explain itself

Name and extract until a comment is unnecessary. A comment earns its place
only for a _why_ the code cannot express: a constraint, a decision, a link to
the ADR behind it. A comment that restates _what_ the code does goes stale the
first time the code changes.

### Prefer composition to configuration

A function that takes a `mode` flag and branches on it is two functions that
have not been separated yet. The same goes for a component with a `variant`
prop that changes what it renders rather than how it looks.

### Split a component when it grows a second reason to change

A component that both fetches and lays out is two components. Pull the layout
out and pass it what it needs.

### Do not put a side effect in the render path

Rendering is for working out what the output is, not for doing something.
Anything that touches the outside world belongs in an effect or an action.

### Prefer a pure function, and inject the clock

If it can be written without reading the clock, the database or the network,
write it that way. When it must know the time, take the time as an argument.
The refund window tests failed every night at midnight until we did this.

### Never mutate a value you were handed

Take a copy, change the copy, hand the copy back. A caller that passed you
something does not expect to find it different afterwards.

### Do not use a default parameter to hide a required one

If the caller must always pass it, make them.

### Name a function for what it returns, not how it works

`getPendingRefunds`, not `queryRefundsTableFilteredByStatus`.

### Catch the narrowest thing you can

A `catch` that swallows everything hides the bug you are about to spend a day
on. Catch what you can handle, and log the error itself, stack included.

### Keep the focus ring

Restyle it if you must, but leave something visible.

## Tests

### Arrange tests through the module under test

Test setup calls the module's own functions. When the function you need does
not exist, add it to the module rather than inserting rows directly, so a
change to how the module stores its data leaves its tests alone.

### Name a test for the behaviour, not the function

`"refuses a refund after the window closes"`, not `"refund test 3"`. One
assertion per test where you can manage it, so a failure says what broke
without being read.

### Keep the fixture close to the test

A shared fixture that every test bends is worse than a little duplication.

### Do not test the framework

Test what this code decides, not what React Router or drizzle already
guarantee.
