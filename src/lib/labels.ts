import type { AnimalStatus, HealthTextField, Sex, Size, SpeciesGroup } from '../types';

export const STATUS_LABEL: Record<AnimalStatus, string> = {
  active: 'Activo',
  lost: 'Perdido',
  found: 'Encontrado',
  deceased: 'Fallecido',
};

export const STATUS_HELP: Record<AnimalStatus, string> = {
  active: 'Todo en orden. La ficha se muestra normalmente.',
  lost: 'La ficha mostrará un aviso destacado de que está perdido.',
  found: 'La ficha indicará que el animal fue encontrado.',
  deceased: 'La ficha mostrará un aviso respetuoso y se conservará la identificación.',
};

export const SEX_LABEL: Record<Sex, string> = { male: 'Macho', female: 'Hembra', unknown: 'No lo sé' };

export const SIZE_LABEL: Record<Size, string> = {
  very_small: 'Muy pequeño',
  small: 'Pequeño',
  medium: 'Mediano',
  large: 'Grande',
  very_large: 'Muy grande',
};

export const HEALTH_LABEL: Record<HealthTextField, { label: string; hint?: string }> = {
  diseases: { label: 'Enfermedades' },
  current_medication: { label: 'Medicación actual' },
  medication_dosage: { label: 'Dosis e indicaciones', hint: 'Cuánto, cada cuánto y cómo darla.' },
  allergies: { label: 'Alergias' },
  forbidden_foods: { label: 'Alimentos perjudiciales o prohibidos' },
  vision_issues: { label: 'Problemas de visión' },
  hearing_issues: { label: 'Problemas auditivos' },
  disabilities: { label: 'Discapacidades' },
  mobility_issues: { label: 'Dificultades de movilidad' },
  special_care: { label: 'Cuidados especiales' },
  handling_instructions: { label: 'Indicaciones para manipularlo', hint: 'Por ejemplo: acercarse de frente, no tocar las patas.' },
  additional_notes: { label: 'Observaciones adicionales' },
};

export interface DetailField {
  key: string;
  label: string;
  type: 'boolean' | 'text';
}

/** Debe coincidir con la lista blanca de validate_species_details() en la base de datos. */
export const SPECIES_DETAIL_FIELDS: Record<SpeciesGroup, DetailField[]> = {
  mammal: [
    { key: 'neutered', label: 'Castrado/a', type: 'boolean' },
    { key: 'vaccines_up_to_date', label: 'Vacunas al día', type: 'boolean' },
    { key: 'dewormed', label: 'Desparasitado/a', type: 'boolean' },
  ],
  bird: [
    { key: 'wing_clipped', label: 'Alas recortadas', type: 'boolean' },
    { key: 'ring_number', label: 'Número de anillo', type: 'text' },
    { key: 'diet_type', label: 'Tipo de alimentación', type: 'text' },
  ],
  reptile: [
    { key: 'heating_needs', label: 'Necesidades de calefacción', type: 'text' },
    { key: 'humidity_needs', label: 'Necesidades de humedad', type: 'text' },
    { key: 'diet_type', label: 'Tipo de alimentación', type: 'text' },
  ],
  amphibian: [],
  other: [],
};
