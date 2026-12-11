/** Whitespace can separate values or surround punctuation, but a blank field is invalid. */
export function splitIntegerInput(text: string): string[] | null {
  const source = text.trim()
  if (!source) return []
  const groups = source.split(/[,，、;；]/u).map((part) => part.trim())
  if (groups.includes('')) return null
  return groups.flatMap((part) => part.split(/\s+/u))
}
