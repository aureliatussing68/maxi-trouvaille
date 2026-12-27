"use client";

import { useState } from "react";
import { Calculator, RotateCcw } from "lucide-react";

type GuideSlug = "rangement" | "bureau" | "sorties";
type Measure = { label: string; unit: string; initial: string; zeroAllowed?: boolean };

const calculators: Record<GuideSlug, { title: string; fields: Measure[] }> = {
  rangement: {
    title: "Mes boîtes passent-elles ?",
    fields: [
      { label: "Largeur de l’étagère", unit: "cm", initial: "46" },
      { label: "Place prise par la charnière", unit: "cm", initial: "3", zeroAllowed: true },
      { label: "Largeur de chacune des deux premières boîtes", unit: "cm", initial: "15" },
      { label: "Largeur de la troisième boîte", unit: "cm", initial: "10" },
    ],
  },
  bureau: {
    title: "Quelle place reste-t-il ?",
    fields: [
      { label: "Profondeur du bureau", unit: "cm", initial: "50" },
      { label: "Profondeur du support", unit: "cm", initial: "24" },
      { label: "Profondeur du clavier", unit: "cm", initial: "16" },
      { label: "Place pour les câbles", unit: "cm", initial: "6", zeroAllowed: true },
    ],
  },
  sorties: {
    title: "Combien pèsera mon sac ?",
    fields: [
      { label: "Sac et affaires sans la gourde", unit: "kg", initial: "2" },
      { label: "Gourde vide", unit: "g", initial: "250" },
      { label: "Eau à emporter", unit: "ml", initial: "750", zeroAllowed: true },
    ],
  },
};

const numberFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 5 });

function parseMeasure(raw: string, field: Measure) {
  const value = raw.trim().replace(",", ".");
  if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(value)) return null;
  const n = Number(value);
  return Number.isFinite(n) && (n > 0 || field.zeroAllowed) ? n : null;
}

function resultFor(slug: GuideSlug, [a, b, c, d]: number[]) {
  if (slug === "sorties") {
    const weight = a + (b + c) / 1000;
    return { text: `Environ ${numberFormat.format(weight)} kg au départ.`, warning: false };
  }
  const used = slug === "rangement" ? b + 2 * c + d : b + c + d;
  const remaining = Math.round((a - used) * 100) / 100;
  const amount = numberFormat.format(Math.abs(remaining));
  if (remaining < 0) return { text: `Il manque ${amount} cm.`, warning: true };
  if (remaining === 0) return { text: "Tout juste, sans marge de manœuvre.", warning: true };
  const location = slug === "rangement" ? "à répartir entre les boîtes" : "devant le clavier";
  return { text: `Il reste ${amount} cm ${location}.`, warning: false };
}

function Measurements({ slug }: { slug: GuideSlug }) {
  const { title, fields } = calculators[slug];
  const defaults = () => fields.map(field => field.initial);
  const [values, setValues] = useState(defaults);
  const parsed = values.map((value, i) => parseMeasure(value, fields[i]));
  const invalid = parsed.indexOf(null);
  const result = invalid < 0
    ? resultFor(slug, parsed as number[])
    : {
        text: !values[invalid].trim()
          ? "Complétez les mesures pour afficher le résultat."
          : `Saisissez un nombre ${fields[invalid].zeroAllowed ? "positif ou nul" : "supérieur à zéro"} avec deux décimales au maximum.`,
        warning: true,
      };

  return (
    <section className="min-w-0 rounded-lg border border-line bg-[#fff9e9] p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-lg font-black leading-tight">
        <Calculator size={20} className="shrink-0 text-teal" aria-hidden="true" />
        {title}
      </h2>
      <div className="mt-4 grid gap-3">
        {fields.map((field, i) => (
          <label key={field.label} className="grid min-w-0 grid-cols-[minmax(0,1fr)_38%] items-center gap-2 text-sm font-semibold">
            <span className="[overflow-wrap:anywhere]">{field.label}</span>
            <span className="flex min-w-0 items-center gap-1 rounded-md border border-line bg-paper px-2 focus-within:ring-2 focus-within:ring-teal">
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                maxLength={10}
                value={values[i]}
                aria-invalid={parsed[i] === null}
                onChange={event => {
                  const value = event.target.value;
                  setValues(previous => previous.map((entry, index) => index === i ? value : entry));
                }}
                className="min-h-11 w-full min-w-0 bg-transparent text-right tabular-nums outline-none"
              />
              <span className="text-xs text-muted">{field.unit}</span>
            </span>
          </label>
        ))}
      </div>
      <p
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={`mt-4 rounded-md p-3 text-sm font-bold leading-5 ${result.warning ? "bg-[#fff0df] text-[#803d10]" : "bg-[#e6f5ee] text-[#115e59]"}`}
      >
        {result.text}
      </p>
      <button
        type="button"
        onClick={() => setValues(defaults())}
        className="focus-ring mt-2 inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-bold text-teal hover:underline"
      >
        <RotateCcw size={15} aria-hidden="true" />
        Réinitialiser les mesures
      </button>
    </section>
  );
}

export function GuideCalculator({ slug }: { slug: GuideSlug }) {
  return <Measurements key={slug} slug={slug} />;
}
