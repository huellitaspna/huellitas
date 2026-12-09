export interface PublicHealth {
  diseases: string | null; current_medication: string | null; medication_dosage: string | null;
  allergies: string | null; forbidden_foods: string | null; vision_issues: string | null;
  hearing_issues: string | null; disabilities: string | null; mobility_issues: string | null;
  special_care: string | null; handling_instructions: string | null; additional_notes: string | null;
  species_details: Record<string, string | boolean | number>;
  is_current: boolean; health_updated_at: string;
}

export interface PublicPhone { phone: string; whatsapp: boolean; label: string | null; primary: boolean }

export interface PublicProfile {
  status: 'active' | 'lost' | 'found' | 'deceased';
  name: string;
  species: string;
  species_group: 'mammal' | 'bird' | 'reptile' | 'amphibian' | 'other';
  breed: string | null;
  sex: 'male' | 'female' | 'unknown';
  birth_date: string | null;
  approx_age_months: number | null;
  color: string | null;
  size: 'very_small' | 'small' | 'medium' | 'large' | 'very_large' | null;
  approx_weight_kg: number | null;
  physical_traits: string | null;
  distinguishing_marks: string | null;
  owner_name: string;
  health: PublicHealth | null;
  phones: PublicPhone[];
  photo_urls: string[];
}

export type ShareOutcome = 'ok' | 'rate_limited' | 'captcha_failed' | 'unavailable' | 'not_found' | 'error';

export interface SharePayload {
  kind: 'gps' | 'manual';
  lat?: number; lng?: number; accuracy?: number | null; text?: string; captchaToken?: string;
}
