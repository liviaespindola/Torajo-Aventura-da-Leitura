import type { WorldConfig, WorldId } from '../types/pedagogy.ts';

export const WORLDS: Record<WorldId, WorldConfig> = {
  'universo-torajo': {
    id: 'universo-torajo',
    title: 'Mundo Torajo · Montanhas de Verade',
    subtitle: 'Céu azul, montanhas roxas e trilha de aventura com a turma',
    everydayStoryIntro:
      'Com montanhas roxas no horizonte e pinheiros verdes pelo caminho, Torajo, Zulmi, Pessy, Morajo e Linn guiam você por fases divertidas para montar sílabas e ler palavras novas!',
    bannerImage: '/src/assets/images/torajo_world_landscape_1797119725340.jpg',
    accentBgClass: 'bg-emerald-50',
    accentTextClass: 'text-emerald-950',
    accentButtonClass: 'bg-emerald-500 hover:bg-emerald-600 border-b-4 border-emerald-700',
    borderClass: 'border-emerald-300',
    requiredStarsToExplore: 0,
  },
  'mundo-princesas': {
    id: 'mundo-princesas',
    title: 'Mundo das Princesas',
    subtitle: 'Princesas gentis, bichinhos amigos e jardim do castelo',
    everydayStoryIntro:
      'A Princesa Clara conversa com passarinhos, coelhinhos e cachorrinhos no jardim do castelo e preparou desafios carinhosos de leitura para hoje.',
    bannerImage: '/src/assets/images/world_princesas_banner_1797116807671.jpg',
    accentBgClass: 'bg-pink-50',
    accentTextClass: 'text-pink-950',
    accentButtonClass: 'bg-pink-500 hover:bg-pink-600 border-b-4 border-pink-700',
    borderClass: 'border-pink-300',
    requiredStarsToExplore: 0,
  },
  'mundo-capivaras': {
    id: 'mundo-capivaras',
    title: 'Mundo das Capivaras',
    subtitle: 'Laranjinhas na cabeça, chá quentinho e lago tranquilo',
    everydayStoryIntro:
      'A capivara Pipoca equilibrou uma tangerina na cabeça perto do lago calmo e convidou você para descobrir palavras juntando cada sílaba.',
    bannerImage: '/src/assets/images/capivaras_kawaii_banner_1797119726554.jpg',
    accentBgClass: 'bg-amber-50',
    accentTextClass: 'text-amber-950',
    accentButtonClass: 'bg-amber-500 hover:bg-amber-600 border-b-4 border-amber-700',
    borderClass: 'border-amber-300',
    requiredStarsToExplore: 0,
  },
  'mundo-bichinhos': {
    id: 'mundo-bichinhos',
    title: 'Mundo dos Bichinhos',
    subtitle: 'Patinho leitor, livros coloridos e amigos fofinhos',
    everydayStoryIntro:
      'O patinho branco lê livrinhos na estante aconchegante junto com seus amigos e ajuda você a juntar cada sílaba no ritmo certo.',
    bannerImage: '/src/assets/images/bichinhos_storybook_banner_1797119728664.jpg',
    accentBgClass: 'bg-sky-50',
    accentTextClass: 'text-sky-950',
    accentButtonClass: 'bg-sky-500 hover:bg-sky-600 border-b-4 border-sky-700',
    borderClass: 'border-sky-300',
    requiredStarsToExplore: 0,
  },
};

export const VERADE_PLAZA_BANNER = '/src/assets/images/torajo_world_landscape_1797119725340.jpg';
export const STUDIO_HERO_BANNER = '/src/assets/images/torajo_studio_hero_1797118396885.jpg';
