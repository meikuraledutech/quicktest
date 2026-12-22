# Quick Test

A desktop app for running timed Python coding tests. Students solve problems in a built-in editor, their code runs on their own computer, and the screen stays locked until they submit or time runs out.

Built with [Tauri](https://tauri.app/), React and TypeScript. Python runs inside the app through [Pyodide](https://pyodide.org/), so students need neither Python nor an internet connection.

## What it does

- **Write and test code.** Run tries the visible test cases. Check also tries the hidden ones, and shows only how many passed.
- **Open book.** Searchable Python notes sit beside the editor. They load from [Appwrite](https://appwrite.io/), with a copy on the computer for when there is no internet.
- **Timed.** The timer keeps going if the app is closed, and the test is submitted at zero.
- **Saves as you type.** Reopening the app on the same computer brings the attempt back.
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
- **Only the notes come from a server.** Attempts and results stay on the student's computer and aren't sent anywhere.
- **Hidden tests ship with the app.** They are in this repository and in every build, so a determined student can find them.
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
| `pnpm dev` | Runs only the page, in a browser at `localhost:1420`, with no screen lock |
| `pnpm tauri build` | Builds the installers |
| `pnpm test` | Runs the frontend tests |
| `cargo test` (in `src-tauri`) | Runs the Rust tests |

## Shortcuts

Use <kbd>⌘</kbd> on macOS and <kbd>Ctrl</kbd> on Windows.

| Keys | Action |
| --- | --- |
| <kbd>⌘/Ctrl</kbd> + <kbd>Enter</kbd> | Run |
| <kbd>⌘/Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Enter</kbd> | Check |
| <kbd>⌘/Ctrl</kbd> + <kbd>J</kbd> | Show or hide the notes |

## Making your own test

Edit `src/content/test.ts`. `TEST` holds the title, the time limit and how long counts as idle. `QUESTIONS` holds the questions:

```ts
{
  id: "add-two", // saved code is stored under this, so don't change it once in use
  title: "Add Two Numbers",
  difficulty: "Easy", // or "Medium", "Hard"
  description: "Return the sum of `a` and `b`.", // Markdown
  starter: `class Solution:
    def add(self, a: int, b: int) -> int:
        pass
`,
  method: "add",
  params: ["a", "b"],
  tests: [{ args: [1, 2], expected: 3 }],
  hiddenTests: [{ args: [-1, 1], expected: 0 }],
}
```

Arguments and answers must be JSON values. Add `anyOrder: true` to accept a returned list in any order. Each test case can run for up to 5 seconds.

### Notes

The app reads its notes from the `notes` table of the `quicktest` database in Appwrite, so changing them needs no new build. Each row is one note:

| Column | Contents |
| --- | --- |
| `title` | The note's title |
| `body` | Markdown, without the title. Split it with `## ` headings, which search uses to find sections. Links show as plain text |
| `position` | Its place in the list, smallest first |

A note is public only while its row has the **Read** permission for **Any**. Without it, the note is a draft.

The app gets the latest notes when it opens, when a student signs in and after a test. They never change during a test. Without internet it uses the last notes it loaded, or the ones in `src/content/notes/` if it never loaded any. Those files start with a `# Title`, and a new build is needed to change them.

To use your own Appwrite project, change the address and project ID in `src/content/notes.ts` and the address in `connect-src` in `src-tauri/tauri.conf.json`. Then add `tauri.localhost` as a Web platform in Appwrite, or the Windows app is refused.

## Where things are

| Path | Contents |
| --- | --- |
| `src/content` | Questions, and loading the notes |
| `src/test` | Test state, marking and history |
| `src/python` | The Python worker and the script that runs student code |
| `src/guard` | Exam mode, warnings and activity tracking |
| `src/workspace`, `src/screens` | The interface |
| `src-tauri/src/lockdown` | Screen lock for each platform |
| `src-tauri/src/exam_desktop` | The separate Windows desktop |

## License

[MIT](LICENSE)
