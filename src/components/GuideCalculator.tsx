"use client";

import { useState } from "react";
import { Calculator, ChevronDown, RotateCcw } from "lucide-react";
import { ProductMessageForm } from "@/components/ProductMessageForm";
import { measurementsForMessage, parseMeasure, type Measure } from "@/lib/guide-measurements";

type GuideSlug = "rangement" | "bureau" | "sorties";
type GuideCalculatorProps = {
  slug: GuideSlug;
  product?: { id: string; slug: string; name: string; price: number; availabilityOnRequest: true };
};

const questions: Record<GuideSlug, string> = {
  rangement: "Quelles sont les dimensions extérieures de chaque bocal, couvercle compris ?",
  bureau: "Quelle profondeur le support déplié occupe-t-il selon son inclinaison ?",
  sorties: "Quels sont le poids à vide, la capacité et le diamètre maximal de la gourde ?",
};

const calculators: Record<GuideSlug, { title: string; fields: Measure[] }> = {
  rangement: {
    title: "Mes boîtes passent-elles ?",
    fields: [
      { label: "Largeur de l’étagère", unit: "cm", initial: "46" },
      { label: "Place prise par la charnière", unit: "cm", initial: "3", zeroAllowed: true },
      { label: "Largeur de la première boîte", unit: "cm", initial: "15" },
      { label: "Largeur de la deuxième boîte", unit: "cm", initial: "15" },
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

function resultFor(slug: GuideSlug, measures: number[]) {
  if (slug === "sorties") {
    const [bag, bottle, water] = measures;
    const weight = bag + (bottle + water) / 1000;
    return { text: `Environ ${numberFormat.format(weight)} kg au départ.`, warning: false };
  }
  const [available, ...occupied] = measures;
  const used = occupied.reduce((sum, length) => sum + length, 0);
  const remaining = Math.round((available - used) * 100) / 100;
  const amount = numberFormat.format(Math.abs(remaining));
  if (remaining < 0) return { text: `Il manque ${amount} cm.`, warning: true };
  if (remaining === 0) return { text: "Tout juste, sans marge de manœuvre.", warning: true };
  const location = slug === "bureau" ? "devant le clavier"
    : measures.length === 3 ? "à côté de la boîte" : "à répartir entre les boîtes";
  return { text: `Il reste ${amount} cm ${location}.`, warning: false };
}

function Measurements({ slug, product }: GuideCalculatorProps) {
  const { title, fields } = calculators[slug];
  const defaults = () => fields.map(field => field.initial);
  const [values, setValues] = useState(defaults);
  const [boxCount, setBoxCount] = useState(3);
  const visibleFields = slug === "rangement" ? fields.slice(0, 2 + boxCount) : fields;
  const parsed = visibleFields.map((field, i) => parseMeasure(values[i], field));
  const invalid = parsed.indexOf(null);
  const result = invalid < 0
    ? resultFor(slug, parsed as number[])
    : {
        text: !values[invalid].trim()
          ? "Complétez les mesures pour afficher le résultat."
          : `Saisissez un nombre ${fields[invalid].zeroAllowed ? "positif ou nul" : "supérieur à zéro"} avec deux décimales au maximum.`,
        warning: true,
      };

  const calculator = (
    <section className="min-w-0 rounded-lg border border-line bg-[#fff9e9] p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-lg font-black leading-tight">
        <Calculator size={20} className="shrink-0 text-teal" aria-hidden="true" />
        {title}
      </h2>
      <p className="mt-2 text-sm leading-5 text-muted">
        Les valeurs préremplies sont des exemples. Remplacez-les par vos mesures et vérifiez celles du modèle choisi.
      </p>
      <div className="mt-4 grid gap-3">
        {slug === "rangement" && (
          <label className="grid grid-cols-[minmax(0,1fr)_38%] items-center gap-2 text-sm font-semibold">
            Nombre de boîtes
            <select
              value={boxCount}
              onChange={event => setBoxCount(Number(event.target.value))}
              className="focus-ring min-h-11 rounded-md border border-line bg-paper px-2"
            >
              {[1, 2, 3].map(count => <option key={count} value={count}>{count}</option>)}
            </select>
          </label>
        )}
        {visibleFields.map((field, i) => (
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
      {slug === "rangement" && (
        <p className="mt-2 text-sm leading-5 text-muted">
          Ce calcul porte uniquement sur la largeur. Vérifiez aussi la hauteur et la profondeur, couvercles compris.
        </p>
      )}
      <button
        type="button"
        onClick={() => {
          setBoxCount(3);
          setValues(defaults());
        }}
        className="focus-ring mt-2 inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-bold text-teal hover:underline"
      >
        <RotateCcw size={15} aria-hidden="true" />
        Réinitialiser les mesures
      </button>
    </section>
  );

  if (!product) return calculator;
  return (
    <>
      {calculator}
      <details className="group mt-3 min-w-0 rounded-lg border border-line bg-paper">
        <summary className="focus-ring flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-lg p-4 hover:bg-[#eef8f6]">
          <span>
            <span className="block font-bold text-teal">Demander le prix livré</span>
            <span className="mt-1 block text-sm text-muted">{product.name}</span>
          </span>
          <ChevronDown size={20} aria-hidden="true" className="shrink-0 text-teal group-open:rotate-180" />
        </summary>
        <ProductMessageForm
          key={product.id}
          product={product}
          guide={{ question: questions[slug], measurements: measurementsForMessage(visibleFields, parsed) }}
        />
      </details>
    </>
  );
}

export function GuideCalculator({ slug, product }: GuideCalculatorProps) {
  return <Measurements key={slug} slug={slug} product={product} />;
}
