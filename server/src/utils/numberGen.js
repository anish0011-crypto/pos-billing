export function formatDateStamp(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export async function generateSequentialNumber(Model, fieldName, prefix) {
  const stamp = formatDateStamp();
  const basePrefix = `${prefix}-${stamp}-`;
  const lastDoc = await Model.findOne({ [fieldName]: new RegExp(`^${basePrefix}`) })
    .sort({ [fieldName]: -1 })
    .select(fieldName)
    .lean();

  let nextSeq = 1;
  if (lastDoc && lastDoc[fieldName]) {
    const parts = lastDoc[fieldName].split('-');
    const lastSeq = parseInt(parts[parts.length - 1], 10);
    if (!Number.isNaN(lastSeq)) {
      nextSeq = lastSeq + 1;
    }
  }
  return `${basePrefix}${String(nextSeq).padStart(4, '0')}`;
}
