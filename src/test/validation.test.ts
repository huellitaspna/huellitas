import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ageLabel, isValidE164, normalizePhone, toAnimalInput, validateAnimal, validatePassword } from '../lib/validation';
import { emptyAnimalValues } from '../components/AnimalForm';
import { SPECIES_DETAIL_FIELDS } from '../lib/labels';

describe('teléfonos', () => {
  it('normaliza separadores y prefijo 00', () => {
    expect(normalizePhone('+54 9 (11) 1234-5678')).toBe('+5491112345678');
    expect(normalizePhone('0054 9 11 1234 5678')).toBe('+5491112345678');
  });
  it('valida formato E.164 igual que la base', () => {
    expect(isValidE164('+5491112345678')).toBe(true);
    expect(isValidE164('1112345678')).toBe(false);
    expect(isValidE164('+0123456789')).toBe(false);
    expect(isValidE164('+123')).toBe(false);
  });
});

describe('contraseña', () => {
  it('exige 10 caracteres con letras y números', () => {
    expect(validatePassword('corta1')).not.toBeNull();
    expect(validatePassword('sololetrasaqui')).not.toBeNull();
    expect(validatePassword('1234567890123')).not.toBeNull();
    expect(validatePassword('perro12345abc')).toBeNull();
  });
});

describe('ficha del animal', () => {
  const ok = { ...emptyAnimalValues, name: 'Luna', species_id: '1' };
  it('exige nombre y especie', () => {
    const e = validateAnimal(emptyAnimalValues);
    expect(e.name).toBeTruthy();
    expect(e.species_id).toBeTruthy();
    expect(validateAnimal(ok)).toEqual({});
  });
  it('rechaza peso, edad, microchip y fecha inválidos', () => {
    expect(validateAnimal({ ...ok, approx_weight_kg: '-3' }).approx_weight_kg).toBeTruthy();
    expect(validateAnimal({ ...ok, approx_weight_kg: 'abc' }).approx_weight_kg).toBeTruthy();
    expect(validateAnimal({ ...ok, approx_age_years: '80' }).approx_age_years).toBeTruthy();
    expect(validateAnimal({ ...ok, microchip_number: '<script>' }).microchip_number).toBeTruthy();
    expect(validateAnimal({ ...ok, birth_date: '2999-01-01' }).birth_date).toBeTruthy();
  });
  it('convierte texto vacío en null y años en meses', () => {
    const i = toAnimalInput({ ...ok, name: ' Luna ', breed: '  ', approx_age_years: '2,5', approx_weight_kg: '12,5' });
    expect(i).toMatchObject({ name: 'Luna', species_id: 1, breed: null, approx_age_months: 30, approx_weight_kg: 12.5, size: null });
  });
  it('ignora la edad aproximada si hay fecha de nacimiento', () => {
    expect(toAnimalInput({ ...ok, birth_date: '2020-01-01', approx_age_years: '9' }).approx_age_months).toBeNull();
  });
  it('describe la edad', () => {
    expect(ageLabel(null, 6)).toBe('6 meses');
    expect(ageLabel(null, 30)).toBe('2 años');
    expect(ageLabel(null, null)).toBeNull();
  });
});

describe('coherencia con la base de datos', () => {
  it('los campos por especie de la app coinciden con la lista blanca del trigger SQL', () => {
    const sql = readFileSync('supabase/migrations/0003_functions_triggers.sql', 'utf8');
    for (const group of ['mammal', 'bird', 'reptile'] as const) {
      const m = sql.match(new RegExp(`when '${group}'\\s+then array\\[([^\\]]+)\\]`));
      expect(m, group).toBeTruthy();
      const dbKeys = [...m![1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]).sort();
      expect(SPECIES_DETAIL_FIELDS[group].map((f) => f.key).sort()).toEqual(dbKeys);
    }
    expect(SPECIES_DETAIL_FIELDS.amphibian).toEqual([]);
    expect(SPECIES_DETAIL_FIELDS.other).toEqual([]);
  });
});
