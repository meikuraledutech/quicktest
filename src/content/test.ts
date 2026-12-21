import type { Question } from "./types";

export const TEST = {
  title: "Python Test 1",
  minutes: 45,
  /** No key, click, scroll or mouse movement for this long counts as idle. */
  idleAfterMinutes: 2,
};

export const QUESTIONS: Question[] = [
  {
    id: "contains-duplicate",
    title: "Contains Duplicate",
    difficulty: "Easy",
    description: `Given a list of numbers \`nums\`, return \`True\` if any number appears more than once. Return \`False\` if every number is different.`,
    starter: `class Solution:
    def contains_duplicate(self, nums: list[int]) -> bool:
        pass
`,
    method: "contains_duplicate",
    params: ["nums"],
    tests: [
      { args: [[1, 2, 3, 1]], expected: true },
      { args: [[1, 2, 3, 4]], expected: false },
    ],
    hiddenTests: [
      { args: [[]], expected: false },
      { args: [[7]], expected: false },
      { args: [[-1, 0, -1]], expected: true },
      { args: [[0, 0]], expected: true },
    ],
  },
  {
    id: "valid-palindrome",
    title: "Valid Palindrome",
    difficulty: "Easy",
    description: `Return \`True\` if the text \`s\` reads the same forwards and backwards.

Ignore upper and lower case, and ignore everything that isn't a letter or a digit. Text with no letters or digits counts as a palindrome.`,
    starter: `class Solution:
    def is_palindrome(self, s: str) -> bool:
        pass
`,
    method: "is_palindrome",
    params: ["s"],
    tests: [
      { args: ["Never odd or even!"], expected: true },
      { args: ["race a car"], expected: false },
    ],
    hiddenTests: [
      { args: [""], expected: true },
      { args: [" ,. "], expected: true },
      { args: ["0P"], expected: false },
      { args: ["1a2A1"], expected: true },
    ],
  },
  {
    id: "two-sum",
    title: "Two Sum",
    difficulty: "Easy",
    description: `Given a list of numbers \`nums\` and a number \`target\`, return the **indexes** of the two numbers that add up to \`target\`.

There is always exactly one answer, and you can't use the same index twice. Return the two indexes in any order.`,
    starter: `class Solution:
    def two_sum(self, nums: list[int], target: int) -> list[int]:
        pass
`,
    method: "two_sum",
    params: ["nums", "target"],
    anyOrder: true,
    tests: [
      { args: [[2, 7, 11, 15], 9], expected: [0, 1] },
      { args: [[3, 2, 4], 6], expected: [1, 2] },
    ],
    hiddenTests: [
      { args: [[3, 3], 6], expected: [0, 1] },
      { args: [[-3, 4, 3, 90], 0], expected: [0, 2] },
      { args: [[0, 4, 3, 0], 0], expected: [0, 3] },
      { args: [[1, 5, 8, 20], 28], expected: [2, 3] },
    ],
  },
  {
    id: "valid-parentheses",
    title: "Valid Parentheses",
    difficulty: "Medium",
    description: `The text \`s\` contains only the brackets \`( ) [ ] { }\`. Return \`True\` if the brackets are balanced:

- every opening bracket is closed by the same type of bracket
- brackets close in the right order`,
    starter: `class Solution:
    def is_valid(self, s: str) -> bool:
        pass
`,
    method: "is_valid",
    params: ["s"],
    tests: [
      { args: ["()[]{}"], expected: true },
      { args: ["(]"], expected: false },
    ],
    hiddenTests: [
      { args: [""], expected: true },
      { args: ["("], expected: false },
      { args: [")("], expected: false },
      { args: ["([)]"], expected: false },
      { args: ["{[()()]}"], expected: true },
    ],
  },
  {
    id: "merge-intervals",
    title: "Merge Intervals",
    difficulty: "Medium",
    description: `Each item in \`intervals\` is a pair \`[start, end]\`. Merge all pairs that overlap, and return the result sorted by start.

Pairs that only touch, such as \`[1, 4]\` and \`[4, 5]\`, also count as overlapping.`,
    starter: `class Solution:
    def merge(self, intervals: list[list[int]]) -> list[list[int]]:
        pass
`,
    method: "merge",
    params: ["intervals"],
    tests: [
      { args: [[[1, 3], [2, 6], [8, 10]]], expected: [[1, 6], [8, 10]] },
      { args: [[[1, 4], [4, 5]]], expected: [[1, 5]] },
    ],
    hiddenTests: [
      { args: [[[5, 6]]], expected: [[5, 6]] },
      { args: [[[1, 10], [2, 3]]], expected: [[1, 10]] },
      { args: [[[8, 9], [1, 2], [2, 4]]], expected: [[1, 4], [8, 9]] },
      { args: [[[1, 4], [0, 0]]], expected: [[0, 0], [1, 4]] },
    ],
  },
];
