import type {
  MissionDefinition,
  ShopItem,
  TorajoCharacterId,
  WorldId,
} from '../types/pedagogy.ts';

/**
 * Regra inegociável de segurança de conteúdo:
 * Zero referências a magia, ocultismo ou seres sobrenaturais.
 */
export const FORBIDDEN_CONTENT_TERMS = [
  'magia',
  'mágico',
  'mágica',
  'feitiço',
  'feitiços',
  'feitiçaria',
  'encantamento',
  'encantado',
  'encantada',
  'bruxa',
  'bruxo',
  'mago',
  'feiticeiro',
  'feiticeira',
  'fada',
  'duende',
  'gnomo',
  'fantasma',
  'espírito',
  'demônio',
  'ocultismo',
  'esoterismo',
  'astrologia',
  'adivinhação',
  'tarot',
  'runas',
  'pentagrama',
  'poção',
  'varinha',
  'portal sobrenatural',
  'invocação',
  'ritual',
  'sobrenatural',
  'cristal mágico',
  'poderes',
];

export function validateContentSafety(text: string): { safe: boolean; matches: string[] } {
  const normalized = text.toLowerCase();
  const matches = FORBIDDEN_CONTENT_TERMS.filter((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-záéíóúâêôãõç])${escaped}([^a-záéíóúâêôãõç]|$)`, 'i');
    return regex.test(normalized);
  });
  return { safe: matches.length === 0, matches };
}

export interface TorajoCharacterMeta {
  id: TorajoCharacterId;
  name: string;
  role: string;
  expectedFileName: string;
  defaultAssetPath: string;
  portraitImage?: string;
  primaryColor: string;
  secondaryColor: string;
  badgeBgClass: string;
  borderClass: string;
  textClass: string;
  softBgClass: string;
  catchphrase: string;
}

/**
 * Elenco do Mundo Torajo com ilustrações visuais consistentes com as cores e traços
 * de cada personagem e suporte prioritário para arquivos oficiais em `/assets/torajo/<id>.png`
 * ou importação direta pelos responsáveis no Painel.
 */
export const TORAJO_CAST: Record<TorajoCharacterId, TorajoCharacterMeta> = {
  torajo: {
    id: 'torajo',
    name: 'Torajo',
    role: 'Guia da trilha · Maçã verde',
    expectedFileName: 'torajo.png',
    defaultAssetPath: '/assets/torajo/torajo.png',
    portraitImage: '/assets/torajo/torajo.png',
    primaryColor: '#16a34a',
    secondaryColor: '#dcfce7',
    badgeBgClass: 'bg-emerald-500',
    borderClass: 'border-emerald-400',
    textClass: 'text-emerald-900',
    softBgClass: 'bg-emerald-50',
    catchphrase: 'Fala, galera! Bora explorar a trilha das palavras e conquistar estrelas hoje!',
  },
  zulmi: {
    id: 'zulmi',
    name: 'Zulmi',
    role: 'Amiga criativa · Mirtilo azul',
    expectedFileName: 'zulmi.png',
    defaultAssetPath: '/assets/torajo/zulmi.png',
    portraitImage: '/assets/torajo/zulmi.png',
    primaryColor: '#0284c7',
    secondaryColor: '#e0f2fe',
    badgeBgClass: 'bg-sky-500',
    borderClass: 'border-sky-400',
    textClass: 'text-sky-950',
    softBgClass: 'bg-sky-50',
    catchphrase: 'Juntar sílabas é como costurar um visual lindo: um pedacinho de cada vez!',
  },
  pessy: {
    id: 'pessy',
    name: 'Pessy',
    role: 'Detetive de pistas · Pêssego laranja',
    expectedFileName: 'pessy.png',
    defaultAssetPath: '/assets/torajo/pessy.png',
    portraitImage: '/assets/torajo/pessy.png',
    primaryColor: '#ea580c',
    secondaryColor: '#ffedd5',
    badgeBgClass: 'bg-orange-500',
    borderClass: 'border-orange-400',
    textClass: 'text-orange-950',
    softBgClass: 'bg-orange-50',
    catchphrase: 'Peguei minha lupa! Vamos investigar os sons escondidos em cada palavra!',
  },
  morajo: {
    id: 'morajo',
    name: 'Morajo',
    role: 'Irmão esperto · Maçã vermelha',
    expectedFileName: 'morajo.png',
    defaultAssetPath: '/assets/torajo/morajo.png',
    portraitImage: '/assets/torajo/morajo.png',
    primaryColor: '#dc2626',
    secondaryColor: '#fee2e2',
    badgeBgClass: 'bg-red-500',
    borderClass: 'border-red-400',
    textClass: 'text-red-950',
    softBgClass: 'bg-red-50',
    catchphrase: 'Olhe bem a ordem de cada letra! Você consegue montar direitinho!',
  },
  linn: {
    id: 'linn',
    name: 'Linn',
    role: 'Amigo tranquilo · Limão amarelo',
    expectedFileName: 'linn.png',
    defaultAssetPath: '/assets/torajo/linn.png',
    portraitImage: '/assets/torajo/linn.png',
    primaryColor: '#eab308',
    secondaryColor: '#fef9c3',
    badgeBgClass: 'bg-amber-400',
    borderClass: 'border-amber-400',
    textClass: 'text-amber-950',
    softBgClass: 'bg-amber-50',
    catchphrase: 'Sem pressa! Respira fundo, ouve o som e monta no seu tempo!',
  },
  azedo: {
    id: 'azedo',
    name: 'Azedo',
    role: 'Irmão animado · Limão verde',
    expectedFileName: 'azedo.png',
    defaultAssetPath: '/assets/torajo/azedo.png',
    portraitImage: '/assets/torajo/azedo.png',
    primaryColor: '#65a30d',
    secondaryColor: '#ecfccb',
    badgeBgClass: 'bg-lime-500',
    borderClass: 'border-lime-400',
    textClass: 'text-lime-950',
    softBgClass: 'bg-lime-50',
    catchphrase: 'Aposto que você descobre essa palavra rapidinho! Vamos nessa!',
  },
  jay: {
    id: 'jay',
    name: 'Jay',
    role: 'Amigo estiloso · Laranja dourado',
    expectedFileName: 'jay.png',
    defaultAssetPath: '/assets/torajo/jay.png',
    portraitImage: '/assets/torajo/jay.png',
    primaryColor: '#ea580c',
    secondaryColor: '#fef3c7',
    badgeBgClass: 'bg-amber-500',
    borderClass: 'border-amber-400',
    textClass: 'text-amber-950',
    softBgClass: 'bg-amber-50',
    catchphrase: 'Cada sílaba aprendida deixa sua leitura muito mais forte!',
  },
  margo: {
    id: 'margo',
    name: 'Margo',
    role: 'Amiga animada · Morango rosa',
    expectedFileName: 'margo.png',
    defaultAssetPath: '/assets/torajo/margo.png',
    portraitImage: '/assets/torajo/margo.png',
    primaryColor: '#db2777',
    secondaryColor: '#fce7f3',
    badgeBgClass: 'bg-pink-600',
    borderClass: 'border-pink-400',
    textClass: 'text-pink-950',
    softBgClass: 'bg-pink-50',
    catchphrase: 'Capriche na leitura para conquistar um troféu brilhante!',
  },
  abel: {
    id: 'abel',
    name: 'Abel',
    role: 'Narrador de Verade · Lavanda e ardósia',
    expectedFileName: 'abel.png',
    defaultAssetPath: '/assets/torajo/abel.png',
    portraitImage: '/assets/torajo/abel.png',
    primaryColor: '#475569',
    secondaryColor: '#f3f0ff',
    badgeBgClass: 'bg-slate-700',
    borderClass: 'border-slate-400',
    textClass: 'text-slate-900',
    softBgClass: 'bg-slate-50',
    catchphrase: 'Mais um capítulo especial da sua aventura de leitura começa agora.',
  },
};

export const TORAJO_CAST_LIST: TorajoCharacterMeta[] = [
  TORAJO_CAST.torajo,
  TORAJO_CAST.zulmi,
  TORAJO_CAST.pessy,
  TORAJO_CAST.morajo,
  TORAJO_CAST.linn,
  TORAJO_CAST.azedo,
  TORAJO_CAST.jay,
  TORAJO_CAST.margo,
  TORAJO_CAST.abel,
];

export const MAIN_ADVENTURE_GUIDES: TorajoCharacterMeta[] = [
  TORAJO_CAST.torajo,
  TORAJO_CAST.zulmi,
  TORAJO_CAST.pessy,
  TORAJO_CAST.morajo,
  TORAJO_CAST.linn,
  TORAJO_CAST.azedo,
  TORAJO_CAST.margo,
];

const CUSTOM_ASSET_STORAGE_KEY = 'torajo_custom_character_assets_v1';

export function getCustomCharacterAssets(): Partial<Record<TorajoCharacterId, string>> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CUSTOM_ASSET_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<Record<TorajoCharacterId, string>>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function setCustomCharacterAsset(id: TorajoCharacterId, dataUrl: string): void {
  if (typeof window === 'undefined') return;
  const current = getCustomCharacterAssets();
  const next = { ...current, [id]: dataUrl };
  window.localStorage.setItem(CUSTOM_ASSET_STORAGE_KEY, JSON.stringify(next));
}

export function clearCustomCharacterAsset(id: TorajoCharacterId): void {
  if (typeof window === 'undefined') return;
  const current = getCustomCharacterAssets();
  delete current[id];
  window.localStorage.setItem(CUSTOM_ASSET_STORAGE_KEY, JSON.stringify(current));
}

export interface CompanionAsset {
  worldId: WorldId;
  characterId?: TorajoCharacterId;
  displayName: string;
  roleLabel: string;
  imageUrl?: string;
  primaryColor: string;
  secondaryColor: string;
}

export const CHARACTER_ASSETS: Record<WorldId, CompanionAsset> = {
  'universo-torajo': {
    worldId: 'universo-torajo',
    characterId: 'torajo',
    displayName: 'Torajo',
    roleLabel: 'Guia da Trilha da Aventura',
    imageUrl: '/assets/torajo/torajo.png',
    primaryColor: '#16a34a',
    secondaryColor: '#dcfce7',
  },
  'mundo-princesas': {
    worldId: 'mundo-princesas',
    displayName: 'Princesa Clara',
    roleLabel: 'Amiga dos bichinhos no jardim do castelo',
    imageUrl: '/src/assets/images/world_princesas_banner_1797116807671.jpg',
    primaryColor: '#be185d',
    secondaryColor: '#fce7f3',
  },
  'mundo-capivaras': {
    worldId: 'mundo-capivaras',
    displayName: 'Pipoca, a Capivara',
    roleLabel: 'Amiga fofinha da beira do lago',
    imageUrl: '/src/assets/images/capivaras_kawaii_banner_1797119726554.jpg',
    primaryColor: '#b45309',
    secondaryColor: '#fef3c7',
  },
  'mundo-bichinhos': {
    worldId: 'mundo-bichinhos',
    displayName: 'Patinho e Amigos',
    roleLabel: 'Leitores da estante aconchegante',
    imageUrl: '/src/assets/images/bichinhos_storybook_banner_1797119728664.jpg',
    primaryColor: '#0369a1',
    secondaryColor: '#e0f2fe',
  },
};

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: 'item-claquete',
    title: 'Claquete da Trilha',
    description: 'Item clássico das aventuras do Torajo em Verade.',
    cost: 0,
    category: 'item',
    accentClass: 'bg-emerald-500',
    previewSymbol: 'CLQ',
  },
  {
    id: 'item-lupa-pessy',
    title: 'Lupa da Pessy',
    description: 'Para investigar sílabas escondidas na trilha.',
    cost: 40,
    category: 'item',
    accentClass: 'bg-orange-500',
    previewSymbol: 'LUP',
  },
  {
    id: 'item-atelier-zulmi',
    title: 'Kit Costura da Zulmi',
    description: 'Linhas coloridas e botões vibrantes para sua mochila.',
    cost: 60,
    category: 'moldura',
    accentClass: 'bg-sky-500',
    previewSymbol: 'ZUL',
  },
  {
    id: 'item-microfone-verade',
    title: 'Microfone de Aventura',
    description: 'Para anunciar suas leituras com voz firme.',
    cost: 75,
    category: 'item',
    accentClass: 'bg-indigo-600',
    previewSymbol: 'MIC',
  },
  {
    id: 'item-caderno-morajo',
    title: 'Diário do Morajo',
    description: 'Anotações organizadas de cada som que você domina.',
    cost: 90,
    category: 'cenario',
    accentClass: 'bg-red-500',
    previewSymbol: 'MOR',
  },
  {
    id: 'item-camera-estudio',
    title: 'Câmera da Turma',
    description: 'Para registrar cada conquista na floresta e na praça.',
    cost: 120,
    category: 'cenario',
    accentClass: 'bg-amber-500',
    previewSymbol: 'CAM',
  },
];

export const MISSIONS_CATALOG: MissionDefinition[] = [
  {
    id: 'mission-first-ep',
    title: 'Primeiro Passo na Trilha',
    description: 'Complete 1 fase de leitura sem pressa.',
    target: 1,
    rewardCoins: 30,
    hostCharacter: 'torajo',
  },
  {
    id: 'mission-word-hunter',
    title: 'Colecionadora de Palavras',
    description: 'Monte e conquiste 6 palavras diferentes no álbum.',
    target: 6,
    rewardCoins: 45,
    hostCharacter: 'zulmi',
  },
  {
    id: 'mission-detective-pessy',
    title: 'Detetive das Pistas',
    description: 'Leia 2 palavras novas antes de olhar a figura.',
    target: 2,
    rewardCoins: 60,
    hostCharacter: 'pessy',
  },
  {
    id: 'mission-studio-marathon',
    title: 'Campeã das Sílabas',
    description: 'Domine 2 fases completas na trilha de aventura.',
    target: 2,
    rewardCoins: 80,
    hostCharacter: 'morajo',
  },
];

export const COMPANION_PHRASES = {
  welcome: [
    'Vamos descobrir palavras novas juntos sem pressa!',
    'Que alegria explorar a trilha de leitura com você hoje!',
    'Cada sílaba montada é uma estrela na sua jornada.',
  ],
  encouragement: [
    'Mandou bem!',
    'Você conseguiu!',
    'Mais uma estrela para sua coleção!',
    'Uau! Você está aprendendo muito!',
  ],
  gentleRetry: [
    'Quase lá! Vamos ouvir juntas bem devagar.',
    'Sem pressa! Olhe para cada letra com calma.',
    'Estou com você! Vamos tentar de outro jeito?',
  ],
  strategySwitch: [
    'Vamos mudar o jeito de treinar para ficar bem leve e divertido!',
  ],
};
