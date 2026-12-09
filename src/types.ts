export type AnimalStatus = 'active' | 'lost' | 'found' | 'deceased';
export type Sex = 'male' | 'female' | 'unknown';
export type Size = 'very_small' | 'small' | 'medium' | 'large' | 'very_large';
export type SpeciesGroup = 'mammal' | 'bird' | 'reptile' | 'amphibian' | 'other';
export type PhoneKind = 'primary' | 'alternate';

export interface Species {
  id: number;
  slug: string;
  name_es: string;
  species_group: SpeciesGroup;
  sort_order: number;
}

export interface AnimalPhoto {
  id: string;
  animal_id: string;
  storage_path: string;
  is_primary: boolean;
  sort_order: number;
}

/** Columnas editables de la ficha de identificación (coinciden con los GRANT de la base). */
export interface AnimalInput {
  name: string;
  species_id: number;
  breed: string | null;
  sex: Sex;
  birth_date: string | null;
  approx_age_months: number | null;
  color: string | null;
  size: Size | null;
  approx_weight_kg: number | null;
  physical_traits: string | null;
  distinguishing_marks: string | null;
  microchip_number: string | null;
  status?: AnimalStatus;
}

export interface Animal extends AnimalInput {
  id: string;
  owner_id: string;
  status: AnimalStatus;
  status_changed_at: string;
  created_at: string;
  species: Pick<Species, 'id' | 'name_es' | 'species_group'>;
  photos: AnimalPhoto[];
  health: AnimalHealth | null;
}

export interface AnimalListItem {
  id: string;
  name: string;
  status: AnimalStatus;
  species: Pick<Species, 'name_es' | 'species_group'>;
  photos: Pick<AnimalPhoto, 'storage_path' | 'is_primary'>[];
}

export const HEALTH_TEXT_FIELDS = [
  'diseases',
  'current_medication',
  'medication_dosage',
  'allergies',
  'forbidden_foods',
  'vision_issues',
  'hearing_issues',
  'disabilities',
  'mobility_issues',
  'special_care',
  'handling_instructions',
  'additional_notes',
] as const;
export type HealthTextField = (typeof HEALTH_TEXT_FIELDS)[number];

export type AnimalHealth = {
  animal_id: string;
  species_details: Record<string, string | boolean | number>;
  is_current: boolean;
  health_updated_at: string;
} & Record<HealthTextField, string | null>;

export interface ContactPhone {
  id: string;
  kind: PhoneKind;
  label: string | null;
  phone_e164: string;
  is_whatsapp: boolean;
}

export interface StatusHistoryItem {
  id: number;
  old_status: AnimalStatus | null;
  new_status: AnimalStatus;
  changed_at: string;
}

export type QrStatus = 'active' | 'suspended' | 'replaced';
export interface QrIdentifier {
  id: string;
  animal_id: string;
  public_code: string;
  status: QrStatus;
  created_at: string;
}

export interface SharedLocation {
  id: string;
  animal_id: string;
  kind: 'gps' | 'manual';
  latitude: number | null;
  longitude: number | null;
  accuracy_m: number | null;
  manual_text: string | null;
  shared_at: string;
  read_at: string | null;
}

export interface NotificationItem {
  id: string;
  type: 'location_shared';
  payload: { animal_id?: string; location_id?: string };
  read_at: string | null;
  created_at: string;
}
