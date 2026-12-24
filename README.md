# Quick Test

A desktop app for running timed Python coding tests. Students solve problems in a built-in editor, their code runs on their own computer, and the screen stays locked until they submit or time runs out.

Built with [Tauri](https://tauri.app/), React and TypeScript. Python runs inside the app through [Pyodide](https://pyodide.org/), so students don't need Python. They need internet to get the test before it starts. They can keep working without it during the test, but staff then can't follow them.

## What it does

- **Write and test code.** Run tries the visible test cases. Check also tries the hidden ones, and shows each one with its input, expected answer and result.
- **Solved questions lock.** Once Check passes every test, the app moves to the next unsolved question, and the solved one can't be opened again. This makes it harder to show others the answer.
- **Open book.** Searchable Python notes sit beside the editor. They load from [Appwrite](https://appwrite.io/), with a copy on the computer for when there is no internet.
- **Timed.** The timer keeps going if the app is closed, and the test is submitted at zero.
- **Saves as you type.** Reopening the app on the same computer brings the attempt back.
- **Live progress for staff.** A private web page shows what each student is doing, with their solved questions, idle time, warnings, code and result.
- **Marks at the end.** The result screen shows the tests passed for each question, a time report and any warnings.

### Exam mode

During a test, exam mode locks the screen, turns off copy and paste, and records each time the student leaves the window. It is always on in built apps.

| Platform | Screen lock |
| --- | --- |
| macOS | Full screen above every app and desktop, with app switching, quitting and Force Quit turned off |
| Windows | A separate desktop with no taskbar or other apps, with system shortcuts such as Alt+Tab blocked. If that desktop fails, the app locks the usual one instead |
| Linux | Not supported. The app shows a message that the screen isn't locked |

## Limits to know about

- **Sign-in is a placeholder.** The password is the roll number, and it is checked only inside the app.
- **Live progress is not proof.** Each student's computer reports its own numbers, and because sign-in is a placeholder, someone could report under another roll number.
- **A result needs internet to reach staff.** If the student is offline at the end, it is sent once the app is open and online again, as long as nobody else has signed in on that computer.
- **Test cases are not secret.** Check shows students the hidden ones, with their answers, so code can be written to fit just those cases. Anyone who knows the address can also read them before the test.
- **The lock is not absolute.** On Windows, for example, no app can block Ctrl+Alt+Del.

Use supervision for any test that matters.

## Getting started

You need:

- Node.js 24, or 22.12 or later in the 22 series, and [pnpm](https://pnpm.io/)
- Rust 1.88 or later
- The [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your system

```sh
git clone https://github.com/meikuraledutech/quicktest.git
cd quicktest
pnpm install
pnpm tauri dev
```

Any roll number of 3 to 20 letters and digits works, such as `22CS045`. Enter it again as the password.

In development, exam mode is off at first, with a switch at the top right. If you get stuck on a locked screen, press <kbd>⌘⌥⇧U</kbd> on macOS or <kbd>Ctrl+Alt+Shift+U</kbd> on Windows. These keys don't work in release builds.

| Command | What it does |
| --- | --- |
| `pnpm tauri dev` | Runs the desktop app in development |
| `pnpm dev` | Runs only the page, in a browser at `localhost:1440`, with no screen lock |
| `pnpm staff` | Runs the staff page, in a browser at `localhost:1430` |
| `pnpm staff:build` | Builds the staff page into `dist-staff` |
| `pnpm tauri build` | Builds the installers |
| `pnpm test` | Runs the frontend tests |
| `cargo test` (in `src-tauri`) | Runs the Rust tests |

### Windows installer

GitHub builds it after each push to `main` or `reset-code`. Open the newest **Windows installer** run under **Actions**, and download `quick-test-windows` under **Artifacts**. You need to be signed in to GitHub. The installer isn't signed, so Windows may warn about it.

## Shortcuts

Use <kbd>⌘</kbd> on macOS and <kbd>Ctrl</kbd> on Windows.

| Keys | Action |
| --- | --- |
| <kbd>⌘/Ctrl</kbd> + <kbd>Enter</kbd> | Run |
| <kbd>⌘/Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Enter</kbd> | Check |
| <kbd>⌘/Ctrl</kbd> + <kbd>J</kbd> | Show or hide the notes |

## Making your own test

Tests, questions and notes are in the `quicktest` database in Appwrite, so changing them needs no new build.

### Tests

Each row of the `tests` table is one test. Its row ID is what questions use to say which test they belong to.

| Column | Contents |
| --- | --- |
| `title` | The test's title |
| `minutes` | The time limit, such as `180` for 3 hours |
| `idleAfterMinutes` | How long without a key, click, scroll or mouse movement counts as idle |
| `position` | Which test comes first, smallest first |
| `minVersion` | The oldest app that may take it, such as `0.2.0`. The app skips tests without one |

The app gives the first test whose row has the **Read** permission for **Any**. Each student has one attempt on a computer, so someone who finished a test there can't start the next one under the same roll number. To give everyone a fresh attempt, change the number in `SAVES` in `src/student/student.ts`, make a new build and block the older ones.

### Blocking old versions

Change `version` in `package.json` for each new build. To block older apps, install the new build everywhere, then set the test's `minVersion`. An older app then says that it must be updated, and can't start the test. Someone who has already started can finish.

`MIN_VERSION` in `appwrite/track/main.js` makes the function refuse reports from older apps, so staff don't see them. Change it only when nobody is taking a test on an older app, then deploy the function.

Apps before 0.2.0 don't check their version and take the first public test. The `old-version` test is for them: it comes first and only says to update. Without internet they can still start a test they loaded before, but the function refuses their reports.

### Questions

Each row of the `questions` table is one question. Its row ID is the question's id: saved code is stored under it, so don't change it once in use.

| Column | Contents |
| --- | --- |
| `testId` | The row ID of its test, such as `python-test-1` |
| `title` | The question's title |
| `difficulty` | `Easy`, `Medium` or `Hard` |
| `description` | Markdown |
| `starter` | The code the student starts with. It must define `class Solution` with the method |
| `method` | The method's name, such as `add` |
| `params` | The method's parameters after `self`, such as `a` and `b` |
| `tests` | The test cases students see from the start, as JSON: `[{"args": [1, 2], "expected": 3}]` |
| `hiddenTests` | The hidden ones, in the same form. Students see them after pressing Check |
| `printed` | Turn on to check what the method prints instead of what it returns. Each `expected` is then the printed text |
| `anyOrder` | Turn on to accept a returned list in any order |
| `position` | Its place in the table, smallest first. Each student gets the questions in a random order |

Arguments and answers must be JSON values. Each test case can run for up to 5 seconds. A question is in its test only while its row has the **Read** permission for **Any**. If a public question has a mistake in its test cases, the app names it, and doesn't load the new questions.

Model solutions are in the `solutions` table, under the same row IDs. The app doesn't use them. Never give that table any permissions, or students can read it.

The app gets the latest test and its questions each time the start screen opens. It needs internet for this, and can't start a test without it. Once a student starts, the test keeps its own copy, so later changes don't affect it, including to the time limit.

`src/content/sampleQuestions.ts` is only for the automated tests.

### Notes

Each row of the `notes` table is one note:

| Column | Contents |
| --- | --- |
| `title` | The note's title |
| `body` | Markdown, without the title. Split it with `## ` headings, which search uses to find sections. Links show as plain text |
| `position` | Its place in the list, smallest first |

A note is public only while its row has the **Read** permission for **Any**. Without it, the note is a draft.

The app gets the latest notes when it opens, when a student signs in and after a test. They never change during a test. Without internet it uses the last notes it loaded, or the ones in `src/content/notes/` if it never loaded any. Those files start with a `# Title`, and a new build is needed to change them.

To use your own Appwrite project, change the address and project ID in `src/content/appwrite.ts` and the address in `connect-src` in `src-tauri/tauri.conf.json`. Then add `tauri.localhost` as a Web platform in Appwrite, or the Windows app is refused.

## Live progress

During a test the app sends the student's progress and code to an Appwrite Function called `track`. During the test it reports every 30 seconds, with the code and the activity log at most every 2 minutes. When the test ends, everything goes out within seconds. Each report is one database write, plus one each for the code and the log, and Appwrite's plans limit writes per month. A student who hasn't been heard from for about a minute and a half shows as **No signal**. The start screen tells students about this.

The function checks each report and saves it in the `progress`, `progressCode` and `progressLog` tables, which only members of the **Staff** team can read. Its code is in `appwrite/track`. Changes there must be deployed to Appwrite separately.

To let someone in:

1. In the Appwrite console, create a user with an email and password under **Auth**.
2. Add that user to the **Staff** team.

An `@meikuraledutech.in` email can be shortened when signing in: `staff` means `staff@meikuraledutech.in`.

**View report** shows findings, charts and a ranked list of students for one test, to present or save as a PDF. It covers finished tests unless you choose otherwise, and the student list can be hidden before showing it to others.

**Download CSV** saves the students in the list as a file that opens in Excel or Google Sheets. It has their times, warnings and the result of each question. Search first to get only some of them.

Nothing deletes old progress. Remove rows from all three tables when you no longer need them.

To use your own Appwrite project, also change the address in `src/test/report.ts` and in `connect-src`, and the project in `staff/src/backend.ts`.

## Where things are

| Path | Contents |
| --- | --- |
| `src/content` | Loading the test, its questions and the notes |
| `src/test` | Test state, marking, history and progress reports |
| `src/python` | The Python worker and the script that runs student code |
| `src/guard` | Exam mode, warnings and activity tracking |
| `src/workspace`, `src/screens` | The interface |
| `staff` | The staff page, which is not part of the app |
| `appwrite/track` | The function that saves progress |
| `src-tauri/src/lockdown` | Screen lock for each platform |
| `src-tauri/src/exam_desktop` | The separate Windows desktop |

## License

[MIT](LICENSE)
