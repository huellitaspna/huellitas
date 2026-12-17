import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Animal, QrIdentifier } from '../types';

vi.mock('../lib/api', () => ({
  countScansSince: vi.fn(),
  getActiveQr: vi.fn(),
  replaceQr: vi.fn(),
}));

vi.mock('../lib/qr', () => ({
  buildQrUrl: vi.fn(() => 'https://huella.example/a/#public-code'),
  downloadDataUrl: vi.fn(),
  downloadSvg: vi.fn(),
  isProvisionalBase: vi.fn(() => false),
  publicBaseUrl: vi.fn(() => 'https://huella.example'),
  qrPngDataUrl: vi.fn(),
  qrSvg: vi.fn(() => Promise.resolve('<svg />')),
  safeFilename: vi.fn(() => 'huellitas-qr-luna'),
  svgToDataUri: vi.fn(() => 'data:image/svg+xml,'),
}));

import { countScansSince, getActiveQr } from '../lib/api';
import { QrTab } from '../pages/panel/QrTab';

const animal: Animal = {
  id: 'animal-1',
  owner_id: 'owner-1',
  name: 'Luna',
  species_id: 1,
  breed: null,
  sex: 'female',
  birth_date: null,
  approx_age_months: null,
  color: null,
  size: null,
  approx_weight_kg: null,
  physical_traits: null,
  distinguishing_marks: null,
  microchip_number: null,
  status: 'active',
  status_changed_at: '2026-01-01T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  species: { id: 1, name_es: 'Perro', species_group: 'mammal' },
  photos: [],
  health: null,
};

const qr: QrIdentifier = {
  id: 'qr-1',
  animal_id: animal.id,
  public_code: 'abcdefghijklmnopqrstuv',
  status: 'active',
  created_at: '2026-01-01T00:00:00Z',
};

describe('QrTab', () => {
  beforeEach(() => {
    vi.mocked(getActiveQr).mockResolvedValue(qr);
    vi.mocked(countScansSince).mockResolvedValue(0);
  });

  it('confirma el alta y da el siguiente paso cuando la ficha se acaba de crear', async () => {
    render(<QrTab animal={animal} justCreated />);

    expect(await screen.findByText(/la ficha de Luna ya tiene su QR/i)).toBeInTheDocument();
  });

  it('no repite la confirmación al volver a una ficha existente', async () => {
    render(<QrTab animal={animal} />);

    expect(await screen.findByRole('img', { name: 'Código QR de Luna' })).toBeInTheDocument();
    expect(screen.queryByText(/la ficha de Luna ya tiene su QR/i)).not.toBeInTheDocument();
  });
});
