/**
 * Vivix — JavaScript Visualizer
 *
 * @author     Henry Onilude
 * @copyright  2026 Henry Onilude
 * @license    MIT
 * @link       https://github.com/HenryOnilude/vivix
 */

// Acorn parsing, friendly errors, unsupported-syntax check.

import * as acorn from 'acorn'

// ── Parse code into AST, returning { ast, error } ──
export function parseCode(code) {
  try {
    const ast = acorn.parse(code, {
      ecmaVersion: 2020,
      sourceType: 'script',
      locations: true,
    })
    return { ast, error: null }
  } catch (e) {
    const fe = friendlyError(e.message)
    return { ast: null, error: `Syntax error: ${e.message}`, friendly: fe }
  }
}

// ── Beginner-friendly error messages ──────────────────────────────────────────
/**
 * Wraps a raw error message with a beginner-friendly explanation.
 * Returns { friendly: string, hint: string, raw: string }.
 *
 * @param {string} raw       — the original error message
 * @param {number|string} line — line number where the error occurred (1-indexed or '?')
 */
export function friendlyError(raw, line = '?') {
  const msg = raw || ''

  // ── Syntax errors ───────────────────────────────────────────────────────
  if (/Unexpected token/i.test(msg)) {
    return {
      friendly: "There's a character or symbol JavaScript wasn't expecting here.",
      hint: 'Common causes:\n• A missing closing bracket ), ], or }\n• A typo in a keyword (e.g. "fucntion" instead of "function")\n• A missing operator between two values\n\nTry reading the line carefully and matching every opening bracket with a closing one.',
      raw,
    }
  }

  if (/Unexpected end of input/i.test(msg) || /Unterminated/i.test(msg)) {
    return {
      friendly: 'Your code ends before JavaScript expected it to.',
      hint: 'This usually means:\n• A missing closing } for an if, for, or function block\n• A string that was opened with " or \' but never closed\n• A missing ) at the end of a function call\n\nCount your opening and closing brackets — they should match!',
      raw,
    }
  }

  // ── async / await (detected by checkSupported after parse) ──────────────
  // Acorn parses async functions fine in script mode, but the interpreter
  // can't step through them. Give a specific, actionable message rather
  // than the generic "Unsupported feature" fallback.
  if (/async functions|async\/await/i.test(msg)) {
    return {
      friendly: "This visualizer doesn't support async functions yet.",
      hint: "Async/await code can't be stepped through here yet. Try the Async/Await module for promise visualisations, or rewrite this code with synchronous logic.",
      raw,
    }
  }

  // ── import / export (parse fails before the checkSupported guard) ───────
  // Acorn parses with sourceType: 'script', so top-level module syntax throws
  // here rather than reaching checkSupported. Map it to the same helpful
  // guidance instead of falling through to the generic bracket-matching hint.
  // Also catches the checkSupported messages for ImportDeclaration / Export*.
  if (
    /sourceType: module/i.test(msg) ||
    /['"]import['"] and ['"]export['"] may appear/i.test(msg) ||
    /import statements/i.test(msg) ||
    /export statements/i.test(msg)
  ) {
    return {
      friendly:
        'This visualizer works with plain scripts — remove import/export statements to run this.',
      hint: 'Vivix runs a single self-contained script — it doesn\'t support ES modules (import/export).\n\nTo visualize your code:\n• Remove the import and export lines\n• Paste just the function or logic you want to see, written in one block\n\nFor example, instead of:\n  import { useState } from "react";\n  export function Counter() { ... }\n\nPaste the plain logic:\n  let count = 0;\n  count++;',
      raw,
    }
  }

  if (/Missing initializer in const/i.test(msg)) {
    return {
      friendly: "A `const` variable must be given a value when it's declared.",
      hint: "Unlike `let`, `const` requires an initial value because it can't be changed later.\n\nChange:\n  const x;\nTo:\n  const x = 0;",
      raw,
    }
  }

  // ── Reference errors (undefined variables) ──────────────────────────────
  if (/is not defined/i.test(msg)) {
    const match = msg.match(/(\w+)\s+is not defined/i)
    const varName = match ? match[1] : 'the variable'
    return {
      friendly: `You tried to use "${varName}" but it hasn't been declared yet.`,
      hint: `Before using a variable, you need to create it with let, const, or var.\n\nTry adding this before line ${line}:\n  let ${varName} = /* some value */;\n\nOther possibilities:\n• "${varName}" might be misspelled — check the name carefully\n• It might be declared inside a different scope (like inside an if or for block)`,
      raw,
    }
  }

  // ── Type errors ─────────────────────────────────────────────────────────
  if (/is not a function/i.test(msg)) {
    const match = msg.match(/(\S+)\s+is not a function/i)
    const name = match ? match[1] : 'this value'
    return {
      friendly: `You tried to call "${name}" as a function, but it isn't one.`,
      hint: `This means "${name}" is a value (like a number, string, or object) rather than a function.\n\nCommon causes:\n• Misspelled function name\n• Forgot to define the function before calling it\n• Overwriting a function with a non-function value\n\nCheck that "${name}" is declared with: function ${name}(...) { ... }`,
      raw,
    }
  }

  if (/Cannot read propert/i.test(msg) || /Cannot access/i.test(msg)) {
    const propMatch = msg.match(/propert(?:y|ies)\s+['"]?(\w+)['"]?/i)
    const prop = propMatch ? propMatch[1] : 'a property'
    return {
      friendly: `You tried to access ".${prop}" on something that is undefined or null.`,
      hint: `This happens when you try to read a property of a value that doesn't exist yet.\n\nFor example:\n  let user;         // user is undefined\n  user.name;        // Error! Can't read "name" of undefined\n\nFix: Make sure the variable holds an object before accessing its properties:\n  let user = { name: "Alice" };\n  user.name;        // "Alice"`,
      raw,
    }
  }

  if (/Assignment to constant/i.test(msg) || /Assignment to const/i.test(msg)) {
    return {
      friendly: "You tried to change a `const` variable, which isn't allowed.",
      hint: '`const` means "constant" — once set, it can\'t be changed.\n\nTwo options:\n1. Use `let` instead of `const` if you need to change it later\n2. Keep `const` and don\'t reassign it\n\nconst is great for values that should never change, like:\n  const PI = 3.14159;\n  const APP_NAME = "Vivix";',
      raw,
    }
  }

  // ── Range / overflow errors ─────────────────────────────────────────────
  if (/Maximum call stack/i.test(msg) || /too much recursion/i.test(msg)) {
    return {
      friendly: 'Your code called itself too many times (infinite recursion).',
      hint: 'A function that calls itself needs a "base case" — a condition that stops the recursion.\n\nFor example:\n  function countdown(n) {\n    if (n <= 0) return;  // base case — stops here!\n    countdown(n - 1);   // recursive call\n  }\n\nWithout the base case, the function calls itself forever until the computer runs out of memory.',
      raw,
    }
  }

  if (/Invalid array length/i.test(msg)) {
    return {
      friendly: 'You tried to create an array with an invalid size.',
      hint: 'Array lengths must be non-negative whole numbers.\n\nFor example:\n  new Array(-1)    // Error!\n  new Array(3.5)   // Error!\n  new Array(3)     // OK — creates an array with 3 empty slots',
      raw,
    }
  }

  // ── Loop guard (our interpreter-specific) ───────────────────────────────
  if (/loop guard|infinite loop|10000/i.test(msg)) {
    return {
      friendly: 'Your loop ran over 10,000 times — it looks like an infinite loop.',
      hint: "An infinite loop happens when the loop's exit condition is never met.\n\nCheck:\n• Is the loop variable being updated? (e.g. i++ in a for loop)\n• Will the condition ever become false?\n• Did you accidentally use = (assignment) instead of === (comparison)?\n\nExample of a bug:\n  for (let i = 0; i < 10; i--)  // i-- goes the wrong way!",
      raw,
    }
  }

  // ── Interpreter-specific: unsupported syntax ────────────────────────────
  if (/Unsupported feature/i.test(msg)) {
    return {
      friendly: "Your code uses a feature this visualizer doesn't support yet.",
      hint: "The visualizer supports most common JavaScript, but some advanced features aren't available yet:\n• async/await — try using the Async module instead\n• import/export — write all code in one block\n• generators (yield) — not yet supported\n• optional chaining (?.) — use regular property access\n\nTry rewriting your code with simpler syntax.",
      raw,
    }
  }

  // ── Fallback ────────────────────────────────────────────────────────────
  return {
    friendly: 'Something went wrong while running your code.',
    hint: `The error message was: "${raw}"\n\nSome things to try:\n• Check for typos in variable and function names\n• Make sure every { has a matching }\n• Make sure every ( has a matching )\n• Check that variables are declared before they're used`,
    raw,
  }
}

// 只检查语法节点。内置名称需结合实际作用域判断。
const unsupportedSyntax = {
  AwaitExpression: 'async/await',
  YieldExpression: '生成器 yield',
  ImportExpression: '动态导入 import()',
  TaggedTemplateExpression: '标签模板',
  ChainExpression: '可选链 ?.',
}

export function checkSupported(ast) {
  function visit(node) {
    if (!node || typeof node.type !== 'string') return
    const feature = node.async
      ? '异步函数 async'
      : node.generator
        ? '生成器 function*'
        : unsupportedSyntax[node.type]
    if (feature)
      return {
        ok: false,
        feature,
        message: 'Unsupported feature: ' + feature,
        line: node.loc.start.line,
        column: node.loc.start.column + 1,
      }
    for (const child of Object.values(node)) {
      if (!child || typeof child !== 'object') continue
      for (const value of Array.isArray(child) ? child : [child]) {
        const issue = visit(value)
        if (issue) return issue
      }
    }
  }
  return visit(ast) ?? { ok: true }
}
