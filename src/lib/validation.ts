import type { AnimalInput } from '../types';

export const PASSWORD_MIN = 10;

/** Quita espacios, guiones, puntos y paréntesis; convierte "00" inicial en "+". */
export function normalizePhone(raw: string): string {
  let s = raw.replace(/[\s().-]/g, '');
  if (s.startsWith('00')) s = '+' + s.slice(2);
  return s;
}

export function isValidE164(value: string): boolean {
  return /^\+[1-9][0-9]{7,14}$/.test(value);
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export function validatePassword(pw: string): string | null {
  if (pw.length < PASSWORD_MIN) return `Usá al menos ${PASSWORD_MIN} caracteres.`;
  if (!/[a-zA-Z]/.test(pw) || !/[0-9]/.test(pw)) return 'Combiná letras y números.';
  return null;
}

/** Texto vacío -> null (la base guarda NULL, no cadenas vacías). */
export function cleanText(value: string): string | null {
  const t = value.trim();
  return t === '' ? null : t;
}

export function parseDecimal(value: string): number | null {
  const t = value.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

export type FieldErrors<K extends string = string> = Partial<Record<K, string>>;

export interface AnimalFormValues {
  name: string;
  species_id: string;
  breed: string;
  sex: AnimalInput['sex'];
  birth_date: string;
  approx_age_years: string;
  color: string;
  size: string;
  approx_weight_kg: string;
  physical_traits: string;
  distinguishing_marks: string;
  microchip_number: string;
}

export function validateAnimal(v: AnimalFormValues): FieldErrors<keyof AnimalFormValues> {
  const e: FieldErrors<keyof AnimalFormValues> = {};
  if (v.name.trim().length < 1 || v.name.trim().length > 60) e.name = 'Ingresá un nombre (hasta 60 caracteres).';
  if (!v.species_id) e.species_id = 'Elegí la especie.';
  if (v.breed.length > 80) e.breed = 'Máximo 80 caracteres.';
  if (v.color.length > 60) e.color = 'Máximo 60 caracteres.';
  if (v.physical_traits.length > 500) e.physical_traits = 'Máximo 500 caracteres.';
  if (v.distinguishing_marks.length > 500) e.distinguishing_marks = 'Máximo 500 caracteres.';
  if (v.birth_date && v.birth_date > new Date().toISOString().slice(0, 10)) e.birth_date = 'La fecha no puede ser futura.';
  const age = parseDecimal(v.approx_age_years);
  if (Number.isNaN(age) || (age !== null && (age < 0 || age > 50))) e.approx_age_years = 'Ingresá una edad válida (0 a 50 años).';
  const w = parseDecimal(v.approx_weight_kg);
  if (Number.isNaN(w) || (w !== null && (w <= 0 || w > 2000))) e.approx_weight_kg = 'Ingresá un peso válido en kg.';
  if (v.microchip_number.trim() && !/^[0-9A-Za-z-]{9,20}$/.test(v.microchip_number.trim()))
    e.microchip_number = 'Entre 9 y 20 letras, números o guiones.';
  return e;
}

export function toAnimalInput(v: AnimalFormValues): AnimalInput {
  const age = parseDecimal(v.approx_age_years);
  return {
    name: v.name.trim(),
    species_id: Number(v.species_id),
    breed: cleanText(v.breed),
    sex: v.sex,
    birth_date: v.birth_date || null,
    approx_age_months: v.birth_date || age === null ? null : Math.round(age * 12),
    color: cleanText(v.color),
    size: (v.size || null) as AnimalInput['size'],
    approx_weight_kg: parseDecimal(v.approx_weight_kg),
    physical_traits: cleanText(v.physical_traits),
    distinguishing_marks: cleanText(v.distinguishing_marks),
    microchip_number: cleanText(v.microchip_number),
  };
}

export function ageLabel(birthDate: string | null, approxMonths: number | null): string | null {
  const now = new Date();
  let months: number | null = approxMonths;
  if (birthDate) {
    const b = new Date(birthDate);
    months = (now.getFullYear() - b.getFullYear()) * 12 + (now.getMonth() - b.getMonth());
  }
  if (months === null || months < 0) return null;
  if (months < 12) return months === 1 ? '1 mes' : `${months} meses`;
  const y = Math.floor(months / 12);
  return y === 1 ? '1 año' : `${y} años`;
}
