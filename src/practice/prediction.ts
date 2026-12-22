export function predictQueue(queue: readonly string[], selected: string) {
  return '[' + queue.filter((node) => node !== selected).join(', ') + ']'
}

export function predictPlacement(array: readonly number[], high: number, target: number) {
  const after = [...array]
  ;[after[high], after[target]] = [after[target], after[high]]
  return '[' + after.join(', ') + ']'
}

export function nextTarget(choice: string, source: number) {
  if (choice === 'NULL') return source + ' → NULL（链在这里结束）'
  if (choice.includes('自身')) return source + ' → ' + source + '（自环）'
  return source + ' → ' + choice.replace('节点 ', '')
}
