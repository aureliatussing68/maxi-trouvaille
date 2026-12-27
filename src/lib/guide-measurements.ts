export type Measure = { label: string; unit: string; initial: string; zeroAllowed?: boolean };

export function parseMeasure(raw: string, field: Measure) {
  const value = raw.trim().replace(",", ".");
  if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(value)) return null;
  const n = Number(value);
  return Number.isFinite(n) && (n > 0 || field.zeroAllowed) ? n : null;
}

const numberFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

// Seules les saisies visibles différentes des exemples peuvent être proposées.
// Le résultat calculé pourrait encore dépendre d'un exemple. Il reste sur la page.
export function measurementsForMessage(fields: Measure[], values: (number | null)[]) {
  if (fields.length !== values.length || values.includes(null)) return "";
  return fields.flatMap((field, i) => {
    const n = values[i];
    if (n === null || n === Number(field.initial)) return [];
    return [`${field.label} — ${numberFormat.format(n)} ${field.unit}`];
  }).join("\n");
}
