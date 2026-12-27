"use client";

import { ExternalLink, Truck } from "lucide-react";
import { useState } from "react";

const carriers = [
  ["Chronopost", "https://www.chronopost.fr/fr/suivi-colis"],
  ["DPD", "https://www.dpd.com/fr/fr/recevoir-des-colis/?lang=fr"],
  ["DHL", "https://www.dhl.com/fr-fr/home/suivi.html"],
  ["UPS", "https://www.ups.com/track?loc=fr_FR"],
] as const;

export function TrackingLookupForm() {
  const [trackingNumber, setTrackingNumber] = useState("");
  const [error, setError] = useState("");
  return (
    <section className="rounded-lg border border-line bg-paper p-6 shadow-sm" aria-labelledby="titre-suivi">
      <div className="flex items-center gap-3">
        <Truck size={24} className="text-teal" aria-hidden="true" />
        <h2 id="titre-suivi" className="text-xl font-black">La Poste et Colissimo</h2>
      </div>
      <form className="mt-5 grid gap-3" onSubmit={(event) => {
        event.preventDefault();
        const code = trackingNumber.replace(/\s+/g, "").toUpperCase();
        if (!/^[A-Z0-9]{8,30}$/.test(code)) {
          setError("Vérifiez le numéro de suivi dans l’e-mail d’expédition. Le numéro de commande ne convient pas.");
          return;
        }
        const target = new URL("https://www.laposte.fr/outils/suivre-vos-envois");
        target.searchParams.set("code", code);
        window.location.assign(target.href);
      }}>
        <label className="grid gap-2 text-sm font-bold">
          Numéro de suivi du colis
          <input
            value={trackingNumber}
            onChange={(event) => { setTrackingNumber(event.target.value); setError(""); }}
            className="focus-ring min-h-12 w-full rounded-md border border-line px-3 text-base font-normal"
            placeholder="Ex. LP123456789FR"
            aria-invalid={Boolean(error)}
            aria-describedby="aide-suivi"
            maxLength={45}
            required
          />
        </label>
        <p id="aide-suivi" className="text-sm leading-6 text-muted">
          En lançant la recherche, vous transmettez ce numéro à La Poste et ouvrez son site de suivi.
        </p>
        {error && <p role="alert" className="text-sm font-bold text-rose">{error}</p>}
        <button type="submit"
          className="focus-ring inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-teal px-5 py-3 text-sm font-bold text-white hover:bg-[#115e59]">
          Suivre sur La Poste <ExternalLink size={16} aria-hidden="true" />
        </button>
      </form>
      <h3 className="mt-7 border-t border-line pt-5 font-black">Autre transporteur</h3>
      <p className="mt-1 text-sm leading-6 text-muted">Choisissez le transporteur indiqué dans votre e-mail, puis saisissez le numéro sur son site.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {carriers.map(([name, url]) => (
          <a key={name} href={url} rel="noreferrer" className="focus-ring inline-flex min-h-11 items-center justify-between gap-1 rounded-md border border-line px-3 text-sm font-bold hover:bg-[#f1eadf]">
            {name} <ExternalLink size={15} aria-hidden="true" />
          </a>
        ))}
      </div>
    </section>
  );
}
