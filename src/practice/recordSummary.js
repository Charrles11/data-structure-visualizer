const textFields = ['id', 'algoKey', 'algoName', 'categoryName', 'values', 'date', 'time']

/** Validate the fields shared by older demonstration records and quiz attempts. */
export function isStoredRecord(record) {
  return Boolean(
    record &&
    record.id &&
    textFields.every((field) => typeof record[field] === 'string') &&
    Number.isFinite(record.seconds) &&
    record.seconds >= 0 &&
    typeof record.finished === 'boolean',
  )
}
