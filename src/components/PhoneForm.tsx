import { useState, type FormEvent } from 'react';
import { Button, CheckField, SelectField, TextField } from './ui';
import { isValidE164, normalizePhone } from '../lib/validation';
import type { PhoneInput } from '../lib/api';
import type { ContactPhone } from '../types';

export function PhoneForm({ initial, defaultKind, onSubmit, onCancel, submitLabel = 'Guardar teléfono' }: {
  initial?: ContactPhone;
  defaultKind?: PhoneInput['kind'];
  onSubmit: (input: PhoneInput) => Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
}) {
  const [number, setNumber] = useState(initial?.phone_e164 ?? '');
  const [label, setLabel] = useState(initial?.label ?? '');
  const [kind, setKind] = useState<PhoneInput['kind']>(initial?.kind ?? defaultKind ?? 'primary');
  const [whatsapp, setWhatsapp] = useState(initial?.is_whatsapp ?? true);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    const n = normalizePhone(number);
    if (!isValidE164(n)) return setError('Escribilo con código de país, por ejemplo +54 9 11 1234 5678.');
    setError(undefined);
    setBusy(true);
    try {
      await onSubmit({ phone_e164: n, label: label.trim() || null, kind, is_whatsapp: whatsapp });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="stack" noValidate>
      <TextField label="Número de teléfono" type="tel" inputMode="tel" autoComplete="tel" value={number} onChange={(e) => setNumber(e.target.value)} error={error}
        hint="Con código de país. Argentina (celular): +54 9 y el número con código de área, sin 0 ni 15." required />
      <div className="form-grid">
        <TextField label="Etiqueta (opcional)" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} hint="Ej.: Mi celular, Casa" />
        <SelectField label="Tipo" value={kind} onChange={(e) => setKind(e.target.value as PhoneInput['kind'])}>
          <option value="primary">Principal</option>
          <option value="alternate">Alternativo</option>
        </SelectField>
      </div>
      <CheckField checked={whatsapp} onChange={(e) => setWhatsapp(e.target.checked)} label="Este número tiene WhatsApp" />
      <div className="row">
        <Button type="submit" loading={busy}>{submitLabel}</Button>
        {onCancel && <Button variant="secondary" onClick={onCancel}>Cancelar</Button>}
      </div>
    </form>
  );
}
