// Monaco, bundled with the app so it works offline. No suggestions on purpose: this is a test.

import { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor/editor.js";
import "monaco-editor/languages/definitions/python/register.js";
import "monaco-editor/features/comment/register.js";
import "monaco-editor/features/linesOperations/register.js";
import "monaco-editor/features/wordOperations/register.js";
import "monaco-editor/features/multicursor/register.js";
import "monaco-editor/features/find/register.js";
import EditorWorker from "monaco-editor/editor/editor.worker.js?worker";

self.MonacoEnvironment = { getWorker: () => new EditorWorker() };
loader.config({ monaco });

// Same backgrounds as --background in index.css.
monaco.editor.defineTheme("quicktest-light", { base: "vs", inherit: true, rules: [], colors: { "editor.background": "#ffffff" } });
monaco.editor.defineTheme("quicktest-dark", { base: "vs-dark", inherit: true, rules: [], colors: { "editor.background": "#0a0a0a" } });
