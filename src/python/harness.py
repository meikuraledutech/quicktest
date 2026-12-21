"""Runs one test case against the student's Solution class.

The expected answer never comes here: the app compares the result itself, so
student code has no way to look it up.
"""

import contextlib
import io
import json
import traceback

FILE = "main.py"
MAX_OUTPUT = 20_000


class _Output(io.TextIOBase):
    """Collects print() output, up to a limit, so a runaway loop can't fill memory."""

    def __init__(self):
        self.parts, self.size, self.cut = [], 0, False

    def writable(self):
        return True

    def write(self, text):
        room = MAX_OUTPUT - self.size
        if len(text) > room:
            self.cut = True
        if room > 0:
            self.parts.append(text[:room])
            self.size += min(len(text), room)
        return len(text)

    def text(self):
        return "".join(self.parts) + ("\n… output cut here" if self.cut else "")


def _no_input(prompt=""):
    raise RuntimeError("input() isn't available here. Use the method's arguments.")


def _describe(error):
    line = None
    if isinstance(error, SyntaxError) and error.filename == FILE:
        line = error.lineno
    else:
        for frame in traceback.extract_tb(error.__traceback__):
            if frame.filename == FILE:
                line = frame.lineno
    name, message = type(error).__name__, getattr(error, "msg", None) or str(error)
    text = f"{name}: {message}" if message else name
    return f"{text} (line {line})" if line else text


def run_case(code, method, args_json):
    out = _Output()
    result = {}
    loaded = False
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
        try:
            # A fresh namespace per case. Imported modules do carry over, until runner.ts replaces Python.
            space = {"__name__": "__main__", "input": _no_input}
            exec(compile(code, FILE, "exec"), space)
            if not isinstance(space.get("Solution"), type):
                raise NameError("Keep the class named Solution")
            solution = space["Solution"]()
            if not callable(getattr(solution, method, None)):
                raise AttributeError(f"Solution needs a method named {method}")
            loaded = True
            value = getattr(solution, method)(*json.loads(args_json))
            try:
                result["value"] = json.dumps(value, allow_nan=False)
            except (TypeError, ValueError):
                result["error"] = f"Can't check a returned {type(value).__name__}: {repr(value)[:200]}"
        except BaseException as error:  # SystemExit from exit() included
            result["error"] = _describe(error)
            if not loaded:
                result["codeError"] = True  # a syntax error, say: no test could run
    result["stdout"] = out.text()
    return json.dumps(result)
