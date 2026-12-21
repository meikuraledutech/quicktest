// Student code can reach JavaScript through Python's `js` module. Once Python has loaded, this takes
// away everything it could use to get online, read the app's own files or store things. The page's
// security policy doesn't cover this: Tauri sends it with the page, not with the worker.

/** What stays: the language itself, and what Python needs to run. Anything else goes, so a browser
 *  feature added later is off too. */
const KEEP = new Set([
  "Object", "Function", "Array", "String", "Boolean", "Number", "BigInt", "Symbol", "Math", "JSON", "Date", "RegExp",
  "Promise", "Proxy", "Reflect", "Map", "Set", "WeakMap", "WeakSet", "WeakRef", "FinalizationRegistry", "Iterator", "Intl",
  "Error", "AggregateError", "EvalError", "RangeError", "ReferenceError", "SyntaxError", "TypeError", "URIError",
  "SuppressedError", "ArrayBuffer", "SharedArrayBuffer", "DataView", "Atomics",
  "Int8Array", "Uint8Array", "Uint8ClampedArray", "Int16Array", "Uint16Array", "Int32Array", "Uint32Array",
  "Float16Array", "Float32Array", "Float64Array", "BigInt64Array", "BigUint64Array",
  "globalThis", "self", "undefined", "NaN", "Infinity", "isNaN", "isFinite", "parseInt", "parseFloat",
  "encodeURIComponent", "decodeURIComponent", "encodeURI", "decodeURI", "constructor",
  "WebAssembly", "TextEncoder", "TextDecoder", "crypto", "performance", "console",
  "DOMException", "Event", "EventTarget", "MessageEvent", "ErrorEvent", "AbortController", "AbortSignal",
  "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask",
  // How the worker itself gets its next case.
  "onmessage", "addEventListener", "removeEventListener", "dispatchEvent",
]);

function replace(target: object, name: PropertyKey, value: unknown) {
  // False for the few names a browser won't let go of, such as `location`. They can't load anything here.
  Reflect.defineProperty(target, name, { value, writable: false, configurable: false });
}

/** Removes every global that isn't in KEEP, wherever on the prototype chain it lives. */
export function removeGlobals(scope: object) {
  const names = new Set<string>();
  for (let at: object | null = scope; at && at !== Object.prototype; at = Reflect.getPrototypeOf(at)) {
    for (const name of Object.getOwnPropertyNames(at)) {
      if (KEEP.has(name)) continue;
      names.add(name);
      replace(at, name, undefined);
    }
  }
  names.forEach((name) => replace(scope, name, undefined));
}

/** Text can't become code: a string of code could use import(), which can't be removed. */
function removeEval(scope: typeof globalThis) {
  function refuse(): never {
    throw new Error("Not available during the test");
  }
  refuse.prototype = Function.prototype; // Pyodide still asks whether things are `instanceof Function`
  const kinds = [function () {}, async function () {}, function* () {}, async function* () {}];
  for (const kind of kinds) replace(Reflect.getPrototypeOf(kind)!, "constructor", refuse);
  replace(scope, "Function", refuse);
  for (const name of ["setTimeout", "setInterval"] as const) {
    const original = scope[name] as (...args: unknown[]) => unknown;
    const onlyFunctions = (run: unknown, ...rest: unknown[]) => (typeof run === "function" ? original.call(scope, run, ...rest) : refuse());
    for (let at: object | null = scope; at; at = Reflect.getPrototypeOf(at)) {
      if (Object.prototype.hasOwnProperty.call(at, name)) replace(at, name, onlyFunctions);
    }
  }
}

/** Call once Python has loaded: it needs both while loading. */
export function closeOff(scope: typeof globalThis) {
  removeEval(scope);
  removeGlobals(scope);
}
