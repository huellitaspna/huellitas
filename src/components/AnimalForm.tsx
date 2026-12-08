import { useState, type FormEvent } from 'react';
import { Button, SelectField, TextArea, TextField } from './ui';
import { SEX_LABEL, SIZE_LABEL } from '../lib/labels';
import { validateAnimal, type AnimalFormValues, type FieldErrors } from '../lib/validation';
import type { Animal, Species } from '../types';

export const emptyAnimalValues: AnimalFormValues = {
  name: '', species_id: '', breed: '', sex: 'unknown', birth_date: '', approx_age_years: '', color: '',
  size: '', approx_weight_kg: '', physical_traits: '', distinguishing_marks: '', microchip_number: '',
};

export function animalToFormValues(a: Animal): AnimalFormValues {
  return {
    name: a.name,
    species_id: String(a.species_id),
    breed: a.breed ?? '',
    sex: a.sex,
    birth_date: a.birth_date ?? '',
    approx_age_years: a.approx_age_months != null ? String(Math.round((a.approx_age_months / 12) * 10) / 10) : '',
    color: a.color ?? '',
    size: a.size ?? '',
    approx_weight_kg: a.approx_weight_kg != null ? String(a.approx_weight_kg) : '',
    physical_traits: a.physical_traits ?? '',
    distinguishing_marks: a.distinguishing_marks ?? '',
    microchip_number: a.microchip_number ?? '',
  };
}

/** compact = solo lo esencial (alta rápida). Completo = ficha de identificación entera. */
export function AnimalForm({ species, initial = emptyAnimalValues, compact, submitLabel, onSubmit }: {
  species: Species[];
  initial?: AnimalFormValues;
  compact?: boolean;
  submitLabel: string;
  onSubmit: (v: AnimalFormValues) => Promise<void> | void;
}) {
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors<keyof AnimalFormValues>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof AnimalFormValues>(k: K) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setV((s) => ({ ...s, [k]: e.target.value as AnimalFormValues[K] }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errs = validateAnimal(v);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try { await onSubmit(v); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="stack" noValidate>
      <div className="form-grid">
        <TextField label="Nombre" value={v.name} onChange={set('name')} error={errors.name} maxLength={60} required />
        <SelectField label="Especie" value={v.species_id} onChange={set('species_id')} error={errors.species_id} required>
          <option value="">Elegí una…</option>
          {species.map((s) => <option key={s.id} value={s.id}>{s.name_es}</option>)}
        </SelectField>
        <SelectField label="Sexo" value={v.sex} onChange={set('sex')}>
          {Object.entries(SEX_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </SelectField>
        {!compact && <>
          <TextField label="Raza o variedad" value={v.breed} onChange={set('breed')} error={errors.breed} maxLength={80} />
          <TextField label="Fecha de nacimiento" type="date" value={v.birth_date} onChange={set('birth_date')} error={errors.birth_date} max={new Date().toISOString().slice(0, 10)} />
          <TextField label="Edad aproximada (años)" inputMode="decimal" value={v.approx_age_years} onChange={set('approx_age_years')} error={errors.approx_age_years}
            disabled={!!v.birth_date} hint={v.birth_date ? 'Se calcula con la fecha de nacimiento.' : 'Si no sabés la fecha exacta.'} />
          <TextField label="Color" value={v.color} onChange={set('color')} error={errors.color} maxLength={60} />
          <SelectField label="Tamaño" value={v.size} onChange={set('size')}>
            <option value="">Sin indicar</option>
            {Object.entries(SIZE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </SelectField>
          <TextField label="Peso aproximado (kg)" inputMode="decimal" value={v.approx_weight_kg} onChange={set('approx_weight_kg')} error={errors.approx_weight_kg} />
          <TextField label="Número de microchip" value={v.microchip_number} onChange={set('microchip_number')} error={errors.microchip_number} className="full" hint="Opcional. Entre 9 y 20 caracteres." />
          <TextArea label="Características físicas" value={v.physical_traits} onChange={set('physical_traits')} error={errors.physical_traits} maxLength={500} className="full" />
          <TextArea label="Señas particulares" value={v.distinguishing_marks} onChange={set('distinguishing_marks')} error={errors.distinguishing_marks} maxLength={500} className="full" />
        </>}
      </div>
      <div><Button type="submit" loading={busy}>{submitLabel}</Button></div>
    </form>
  );
}
