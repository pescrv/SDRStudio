import type {
  BandCategory,
  BandEntry,
  BandplanKind,
  BandplanPack,
  DemodMode,
  DifficultyLevel,
  PolarizationType,
  PropagationType,
  ResolvedBand,
} from './types';

const VALID_MODES = new Set<DemodMode>(['NFM', 'WFM', 'AM', 'USB', 'LSB', 'CW', 'DSB', 'RAW']);
const VALID_KINDS = new Set<BandplanKind>(['region', 'theme']);
const VALID_CATEGORIES = new Set<BandCategory>([
  'broadcast',
  'amateur',
  'aviation',
  'maritime',
  'satellite',
  'ism-iot',
  'pmr-cb',
  'utility',
  'navigation',
  'public-safety',
]);
const VALID_POLARIZATIONS = new Set<PolarizationType>(['vertical', 'horizontal', 'rhcp', 'lhcp', 'mixed']);
const VALID_PROPAGATIONS = new Set<PropagationType>([
  'line-of-sight',
  'ionospheric-skywave',
  'groundwave',
  'satellite-pass',
]);
const VALID_DIFFICULTIES = new Set<DifficultyLevel>(['beginner', 'intermediate', 'advanced']);

const CUSTOM_PACKS_STORAGE_KEY = 'sdrstudio.customBandplans.v1';

// Auto-discover every JSON config file placed in studio_config/bandplans/{regions,themes}/
const rawPackModules = import.meta.glob<{ default?: unknown }>('@bandplans/{regions,themes}/*.json', {
  eager: true,
});

export interface BandplanValidationResult {
  valid: boolean;
  errors: string[];
  pack?: BandplanPack;
}

export function validateBandplanPack(raw: unknown): BandplanValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['El archivo no contiene un objeto JSON válido.'] };
  }

  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || !/^[a-z0-9-]+$/.test(obj.id)) {
    errors.push('Campo "id" inválido (usa minúsculas, números y guiones).');
  }
  if (typeof obj.name !== 'string' || obj.name.trim().length < 2) {
    errors.push('Campo "name" obligatorio.');
  }
  if (typeof obj.kind !== 'string' || !VALID_KINDS.has(obj.kind as BandplanKind)) {
    errors.push('Campo "kind" debe ser "region" o "theme".');
  }
  if (typeof obj.code !== 'string' || obj.code.trim().length < 2 || obj.code.trim().length > 12) {
    errors.push('Campo "code" debe tener entre 2 y 12 caracteres.');
  }
  if (typeof obj.description !== 'string' || obj.description.trim().length < 4) {
    errors.push('Campo "description" obligatorio.');
  }
  if (typeof obj.color !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(obj.color)) {
    errors.push('Campo "color" debe ser hexadecimal (#RRGGBB).');
  }
  if (typeof obj.defaultEnabled !== 'boolean') {
    errors.push('Campo "defaultEnabled" debe ser booleano.');
  }
  if (typeof obj.version !== 'string' || obj.version.trim().length === 0) {
    errors.push('Campo "version" obligatorio.');
  }

  if (!Array.isArray(obj.bands) || obj.bands.length === 0) {
    errors.push('El mapa debe incluir al menos una banda en "bands[]".');
  } else {
    const seenBandIds = new Set<string>();
    obj.bands.forEach((b, idx) => {
      const prefix = `bands[${idx}]`;
      if (!b || typeof b !== 'object') {
        errors.push(`${prefix}: debe ser un objeto.`);
        return;
      }
      const band = b as Partial<BandEntry>;
      if (typeof band.id !== 'string' || !/^[a-z0-9-]+$/.test(band.id)) {
        errors.push(`${prefix}.id inválido.`);
      } else if (seenBandIds.has(band.id)) {
        errors.push(`${prefix}.id duplicado: "${band.id}".`);
      } else {
        seenBandIds.add(band.id);
      }

      if (typeof band.name !== 'string' || band.name.trim().length < 2) {
        errors.push(`${prefix}.name obligatorio.`);
      }
      if (typeof band.shortLabel !== 'string' || band.shortLabel.trim().length < 1) {
        errors.push(`${prefix}.shortLabel obligatorio.`);
      }
      if (typeof band.startHz !== 'number' || typeof band.endHz !== 'number' || band.startHz < 0 || band.endHz <= band.startHz) {
        errors.push(`${prefix}: requiere 0 <= startHz < endHz.`);
      }
      if (band.centerHz !== undefined && (typeof band.centerHz !== 'number' || band.centerHz < 0)) {
        errors.push(`${prefix}.centerHz debe ser un número positivo.`);
      }
      if (!band.category || !VALID_CATEGORIES.has(band.category)) {
        errors.push(`${prefix}.category inválida.`);
      }

      if (!band.recommended || typeof band.recommended !== 'object') {
        errors.push(`${prefix}.recommended obligatorio.`);
      } else {
        if (!VALID_MODES.has(band.recommended.mode)) {
          errors.push(`${prefix}.recommended.mode inválido.`);
        }
        if (typeof band.recommended.bandwidthHz !== 'number' || band.recommended.bandwidthHz <= 0) {
          errors.push(`${prefix}.recommended.bandwidthHz debe ser > 0.`);
        }
        if (typeof band.recommended.stepHz !== 'number' || band.recommended.stepHz <= 0) {
          errors.push(`${prefix}.recommended.stepHz debe ser > 0.`);
        }
      }

      if (!band.rfProfile || typeof band.rfProfile !== 'object') {
        errors.push(`${prefix}.rfProfile obligatorio.`);
      } else {
        if (!VALID_POLARIZATIONS.has(band.rfProfile.polarization)) {
          errors.push(`${prefix}.rfProfile.polarization inválida.`);
        }
        if (!Array.isArray(band.rfProfile.recommendedAntennas) || band.rfProfile.recommendedAntennas.length === 0) {
          errors.push(`${prefix}.rfProfile.recommendedAntennas debe incluir al menos una antena.`);
        }
        if (!VALID_PROPAGATIONS.has(band.rfProfile.propagation)) {
          errors.push(`${prefix}.rfProfile.propagation inválida.`);
        }
        if (typeof band.rfProfile.idealLocation !== 'string' || band.rfProfile.idealLocation.trim().length < 4) {
          errors.push(`${prefix}.rfProfile.idealLocation obligatorio.`);
        }
      }

      if (!band.learning || typeof band.learning !== 'object') {
        errors.push(`${prefix}.learning obligatorio.`);
      } else {
        if (typeof band.learning.summary !== 'string' || band.learning.summary.trim().length < 4) {
          errors.push(`${prefix}.learning.summary obligatorio.`);
        }
        if (typeof band.learning.whatYouHear !== 'string' || band.learning.whatYouHear.trim().length < 4) {
          errors.push(`${prefix}.learning.whatYouHear obligatorio.`);
        }
        if (!Array.isArray(band.learning.tips) || band.learning.tips.length === 0) {
          errors.push(`${prefix}.learning.tips debe incluir al menos un consejo.`);
        }
        if (!VALID_DIFFICULTIES.has(band.learning.difficulty)) {
          errors.push(`${prefix}.learning.difficulty inválida.`);
        }
      }
    });
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, errors: [], pack: obj as unknown as BandplanPack };
}

export function loadBuiltInBandplans(): BandplanPack[] {
  const packs: BandplanPack[] = [];
  for (const mod of Object.values(rawPackModules)) {
    const candidate = mod && typeof mod === 'object' && 'default' in mod ? mod.default : mod;
    const check = validateBandplanPack(candidate);
    if (check.valid && check.pack) {
      packs.push(check.pack);
    }
  }
  return packs.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'region' ? -1 : 1;
    if (a.defaultEnabled !== b.defaultEnabled) return a.defaultEnabled ? -1 : 1;
    return a.name.localeCompare(b.name, 'es');
  });
}

export function loadCustomBandplans(): BandplanPack[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_PACKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: BandplanPack[] = [];
    for (const item of parsed) {
      const check = validateBandplanPack(item);
      if (check.valid && check.pack) valid.push(check.pack);
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveCustomBandplans(packs: BandplanPack[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CUSTOM_PACKS_STORAGE_KEY, JSON.stringify(packs));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function mergeActiveBands(packs: BandplanPack[], enabledPackIds: Set<string>): ResolvedBand[] {
  const merged: ResolvedBand[] = [];
  for (const pack of packs) {
    if (!enabledPackIds.has(pack.id)) continue;
    for (const band of pack.bands) {
      merged.push({
        ...band,
        packId: pack.id,
        packName: pack.name,
        packKind: pack.kind,
        packCode: pack.code,
        packColor: band.color ?? pack.color,
      });
    }
  }
  return merged.sort((a, b) => {
    if (a.startHz !== b.startHz) return a.startHz - b.startHz;
    return (a.endHz - a.startHz) - (b.endHz - b.startHz);
  });
}

export function findBandsAtFrequency(bands: ResolvedBand[], freqHz: number): ResolvedBand[] {
  const matches = bands.filter((b) => freqHz >= b.startHz && freqHz <= b.endHz);
  // Prefer narrowest (most specific) band first, then theme overlays before broad region blocks
  return matches.sort((a, b) => {
    const spanA = a.endHz - a.startHz;
    const spanB = b.endHz - b.startHz;
    if (spanA !== spanB) return spanA - spanB;
    if (a.packKind !== b.packKind) return a.packKind === 'theme' ? -1 : 1;
    return a.name.localeCompare(b.name, 'es');
  });
}

export function createBandplanTemplate(): BandplanPack {
  return {
    $schema: '../bandplan.schema.json',
    id: 'custom-mi-zona',
    name: 'Mi Región / Temática Personalizada',
    kind: 'theme',
    code: 'CUSTOM',
    region: 'Local',
    description: 'Plantilla lista para añadir nuevas frecuencias o repetir repetidores locales en SDRStudio.',
    color: '#2DD4BF',
    defaultEnabled: true,
    author: 'Tu Nombre',
    version: '1.0.0',
    bands: [
      {
        id: 'custom-repetidor-local',
        name: 'Repetidor Local Ejemplo',
        shortLabel: 'RPT LOCAL',
        startHz: 145625000,
        endHz: 145675000,
        centerHz: 145650000,
        category: 'amateur',
        recommended: {
          mode: 'NFM',
          bandwidthHz: 12500,
          stepHz: 12500,
          squelchDb: -72,
        },
        rfProfile: {
          polarization: 'vertical',
          recommendedAntennas: ['quarter-wave', 'yagi-directional'],
          propagation: 'line-of-sight',
          idealLocation: 'Balcón o ventana orientada al repetidor de montaña.',
        },
        learning: {
          summary: 'Ejemplo de ficha configurable por archivo JSON.',
          whatYouHear: 'Conversaciones locales e indicativos en FM estrecha.',
          tips: ['Ajusta startHz, endHz y centerHz a tu frecuencia real en hercios.'],
          difficulty: 'beginner',
        },
      },
    ],
  };
}
