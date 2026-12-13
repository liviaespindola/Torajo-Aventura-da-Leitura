import type { SyllablePatternId, WorldId } from '../types/pedagogy.ts';

/**
 * Redesenho mobile — estrutura dos mundos e das trilhas.
 * Cada mundo tem 8 paradas: 6 lições, 1 revisão e 1 historinha.
 * Nesta etapa só o Mundo 1 é jogável (sessão existente); os demais
 * aparecem no mapa/trilha como bloqueados até suas etapas chegarem.
 */

export type TrailStopKind = 'licao' | 'revisao' | 'historinha';

export interface TrailStop {
  id: string;
  kind: TrailStopKind;
  /** Padrão jogado nesta parada, quando já existe conteúdo. */
  patternId?: SyllablePatternId;
}

export interface RedesignWorld {
  id: WorldId;
  order: number;
  /** Nome curto, para a criança (uma linha). */
  shortName: string;
  /** O que o mundo ensina (Área dos Pais / documentação). */
  teaches: string;
  emoji: string;
  /** Uma cor por mundo. */
  color: string;
  softBg: string;
  buttonClass: string;
  bannerImage: string;
  stops: TrailStop[];
  /** Padrão cuja domínio (dias diferentes) libera o próximo mundo. */
  masteryPattern?: SyllablePatternId;
}

function stops(worldId: string, patternId?: SyllablePatternId): TrailStop[] {
  return Array.from({ length: 8 }, (_, i) => ({
    id: `${worldId}-parada-${i + 1}`,
    kind: i === 6 ? 'revisao' : i === 7 ? 'historinha' : 'licao',
    patternId,
  }));
}

export const REDESIGN_WORLDS: RedesignWorld[] = [
  {
    id: 'universo-torajo',
    order: 1,
    shortName: 'Torajo',
    teaches: 'Vogais e encontros (AI, OI, EU, AU, UI)',
    emoji: '⛰️',
    color: '#059669',
    softBg: 'bg-emerald-50',
    buttonClass: 'border-emerald-700 bg-emerald-500',
    bannerImage: '/src/assets/images/torajo_world_landscape_1797119725340.jpg',
    stops: stops('universo-torajo', 'VOGAIS'),
    masteryPattern: 'VOGAIS',
  },
  {
    id: 'mundo-bichinhos',
    order: 2,
    shortName: 'Bichinhos',
    teaches: 'M, L, V',
    emoji: '🐣',
    color: '#0284c7',
    softBg: 'bg-sky-50',
    buttonClass: 'border-sky-700 bg-sky-500',
    bannerImage: '/src/assets/images/bichinhos_storybook_banner_1797119728664.jpg',
    stops: stops('mundo-bichinhos', 'MLV'),
    masteryPattern: 'MLV',
  },
  {
    id: 'mundo-capivaras',
    order: 3,
    shortName: 'Capivaras',
    teaches: 'P, T, F, N',
    emoji: '🦫',
    color: '#d97706',
    softBg: 'bg-amber-50',
    buttonClass: 'border-amber-700 bg-amber-500',
    bannerImage: '/src/assets/images/capivaras_kawaii_banner_1797119726554.jpg',
    stops: stops('mundo-capivaras'),
  },
  {
    id: 'mundo-princesas',
    order: 4,
    shortName: 'Princesas',
    teaches: 'B, D, C, S',
    emoji: '👑',
    color: '#db2777',
    softBg: 'bg-pink-50',
    buttonClass: 'border-pink-700 bg-pink-500',
    bannerImage: '/src/assets/images/world_princesas_banner_1797116807671.jpg',
    stops: stops('mundo-princesas'),
  },
];

/**
 * Mundo surpresa (NH, LH, CH, BR, PR, TR, ÃO): nesta etapa aparece no mapa
 * como ilha bloqueada com "?", sem ocupar a tela nem prometer conteúdo.
 * Ele é liberado depois dos quatro mundos (etapa 4 do redesenho).
 */
export const SURPRISE_WORLD = {
  shortName: '?',
  emoji: '🌈',
  teaches: 'NH, LH, CH, BR, PR, TR, ÃO',
};

/** Acessórios do avatar trocados por estrelas no Álbum. */
export interface Accessory {
  id: string;
  emoji: string;
  /** Custo em estrelas do álbum. */
  cost: number;
}

export const ACCESSORIES: Accessory[] = [
  { id: 'acc-chapeu', emoji: '🎩', cost: 5 },
  { id: 'acc-oculos', emoji: '🕶️', cost: 8 },
  { id: 'acc-laco', emoji: '🎀', cost: 8 },
  { id: 'acc-cachecol', emoji: '🧣', cost: 12 },
  { id: 'acc-coroa', emoji: '👑', cost: 20 },
  { id: 'acc-asa', emoji: '🦋', cost: 30 },
];
