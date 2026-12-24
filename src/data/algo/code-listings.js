// These existing lesson snippets use C++ references or standard-library functions.
const cppOnly = new Set([
  'array',
  'link-static',
  'linked-list-insert',
  'stack-array',
  'stack-link-head',
  'stack-link-no-head',
  'queue-array',
  'queue-link-head',
  'queue-link-no-head',
  'queue-circular',
  'queue-deque',
  'matrix-sparse',
  'tree-bst',
  'tree-huffman',
  'tree-threaded',
  'graph-matrix',
  'graph-link',
  'critical-path',
  'red-black-tree',
  'b-tree',
  'bubble-sort',
  'select-sort',
  'heap-sort',
])

const cppHeaders = [
  ['vector', /\bvector</u],
  ['string', /\bstring>/u],
  ['algorithm', /\b(?:min|max|stable_sort|sort|swap)\s*\(/u],
  ['cstdio', /\b(?:printf|scanf|getchar|putchar|puts)\s*\(/u],
  ['cstdlib', /\b(?:malloc|calloc|realloc|free|exit|abs)\s*\(/u],
  ['cstring', /\b(?:memcpy|memset|strcmp|strcpy|strlen)\s*\(/u],
]

export function makeCodeListings(lesson, lines) {
  // BFS 由独立面板呈现伪代码和带 main 的 C++17 示例。
  if (lesson === 'bfs' || !lines.length) return {}

  const source = lines.join('\n')
  const headers = cppHeaders.filter(([, used]) => used.test(source)).map(([header]) => header)
  if (!headers.length) headers.push('cstddef')
  const preamble = [
    ...headers.map((header) => '#include <' + header + '>'),
    '',
    'using namespace std;',
    '',
  ]
  const cppLines = lines.map((line) =>
    line.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\bNULL\b/gu, (token) =>
      token === 'NULL' ? 'nullptr' : token,
    ),
  )

  return {
    ...(cppOnly.has(lesson)
      ? {}
      : {
          c:
            lesson === 'hash-chain'
              ? { lines: ['#include <stdlib.h>', ...lines], lineOffset: 1 }
              : { lines, lineOffset: 0 },
        }),
    cpp: { lines: [...preamble, ...cppLines], lineOffset: preamble.length },
  }
}
