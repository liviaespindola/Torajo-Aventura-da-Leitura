export interface ContextualSyllablePhonetic {
  /** Texto exibido na tela (grafia original em maiúsculas, sem alteração ortográfica). */
  syllable: string;
  /**
   * Texto enviado ao motor de voz: sempre em letras minúsculas (para evitar soletração como sigla)
   * e mantendo exatamente a grafia original (sem acrescentar acentos artificiais).
   */
  spokenText: string;
  /** Transcrição fonética IPA da sílaba dentro da palavra inteira. */
  ipa: string;
  /** Marcação SSML <phoneme alphabet="ipa"> para motores compatíveis com SSML. */
  ssmlPhoneme: string;
  /** Explicação articulatória usada na Conferência e na direção fonética do TTS. */
  phenomenon: string;
  /** R brando intervocálico (tepe alveolar /ɾ/). */
  isWeakR?: boolean;
  /**
   * Indica que, em modo Web Speech offline (sem TTS neural nem gravação),
   * sintetizadores padrão podem divergir da pronúncia intra-palavra (ex.: R fraco inicializado como forte,
   * S intervocálico lido como /s/, ou vogal fechada/aberta específica).
   */
  requiresRecordedAudio?: boolean;
}

interface RawPhoneticEntry {
  syllable: string;
  ipa: string;
  phenomenon: string;
  isWeakR?: boolean;
  requiresRecordedAudio?: boolean;
}

function buildEntry(raw: RawPhoneticEntry): ContextualSyllablePhonetic {
  const cleanSyl = raw.syllable.trim().toUpperCase();
  const spokenText = cleanSyl.toLowerCase();
  return {
    syllable: cleanSyl,
    spokenText,
    ipa: raw.ipa,
    ssmlPhoneme: `<phoneme alphabet="ipa" ph="${raw.ipa}">${spokenText}</phoneme>`,
    phenomenon: raw.phenomenon,
    isWeakR: raw.isWeakR,
    requiresRecordedAudio: raw.requiresRecordedAudio,
  };
}

function buildWordMap(
  rawMap: Record<string, RawPhoneticEntry[]>,
): Record<string, ContextualSyllablePhonetic[]> {
  const result: Record<string, ContextualSyllablePhonetic[]> = {};
  for (const [word, entries] of Object.entries(rawMap)) {
    result[word] = entries.map(buildEntry);
  }
  return result;
}

function buildFamilyMap(
  rawMap: Record<string, RawPhoneticEntry>,
): Record<string, ContextualSyllablePhonetic> {
  const result: Record<string, ContextualSyllablePhonetic> = {};
  for (const [syl, entry] of Object.entries(rawMap)) {
    result[syl] = buildEntry(entry);
  }
  return result;
}

/**
 * Mapa fonético contextual (sílaba DENTRO da palavra inteira) revisado para Português do Brasil (pt-BR).
 * Regra de separação tela vs. áudio:
 * - Nenhum acento artificial é acrescentado a sílabas sem acento (ex.: CA -> "ca", BO -> "bo").
 * - Apenas sílabas com sinal próprio na ortografia (ex.: ÃO, PÃO, BALÃO -> "ão", "pão", "lão") mantêm o til.
 * - Todo texto enviado à voz vai em letras minúsculas para não ser soletrado como sigla.
 */
const WORD_SYLLABLE_CONTEXT_MAP = buildWordMap({
  CAPIVARA: [
    { syllable: 'CA', ipa: 'ka', phenomenon: 'C antes de A tem som firme /k/, vogal aberta' },
    { syllable: 'PI', ipa: 'pi', phenomenon: 'Sílaba simples /pi/' },
    { syllable: 'VA', ipa: 'ˈva', phenomenon: 'Sílaba tônica aberta /va/' },
    {
      syllable: 'RA',
      ipa: 'ɾɐ',
      phenomenon: 'R fraco entre vogais (tepe alveolar /ɾɐ/, como em arara — nunca R forte)',
      isWeakR: true,
      requiresRecordedAudio: true,
    },
  ],
  COROA: [
    {
      syllable: 'CO',
      ipa: 'ko',
      phenomenon: 'Vogal O fechada (/ko/)',
      requiresRecordedAudio: true,
    },
    {
      syllable: 'RO',
      ipa: 'ˈɾo',
      phenomenon: 'R fraco entre vogais com O fechado (/ɾo/, como em tesouro — nunca R forte)',
      isWeakR: true,
      requiresRecordedAudio: true,
    },
    { syllable: 'A', ipa: 'ɐ', phenomenon: 'Vogal A átona final' },
  ],
  CASA: [
    { syllable: 'CA', ipa: 'ˈka', phenomenon: 'C antes de A (/k/), sílaba tônica aberta' },
    {
      syllable: 'SA',
      ipa: 'zɐ',
      phenomenon: 'S entre vogais tem som de Z (/zɐ/)',
      requiresRecordedAudio: true,
    },
  ],
  NINHO: [
    { syllable: 'NI', ipa: 'ˈni', phenomenon: 'Sílaba tônica /ni/' },
    { syllable: 'NHO', ipa: 'ɲu', phenomenon: 'Dígrafo NH (/ɲ/) átono final' },
  ],
  BANHO: [
    {
      syllable: 'BA',
      ipa: 'ˈbɐ̃',
      phenomenon: 'Vogal levemente nasalizada antes de NH',
      requiresRecordedAudio: true,
    },
    { syllable: 'NHO', ipa: 'ɲu', phenomenon: 'Dígrafo NH (/ɲ/) átono final' },
  ],
  GALINHA: [
    { syllable: 'GA', ipa: 'ɡa', phenomenon: 'G antes de A tem som /ɡ/' },
    { syllable: 'LI', ipa: 'ˈli', phenomenon: 'Sílaba tônica /li/' },
    { syllable: 'NHA', ipa: 'ɲɐ', phenomenon: 'Dígrafo NH + A átono (/ɲɐ/)' },
  ],
  GATINHO: [
    { syllable: 'GA', ipa: 'ɡa', phenomenon: 'G antes de A tem som /ɡ/' },
    { syllable: 'TI', ipa: 'ˈtʃi', phenomenon: 'Sílaba tônica /ti/ (pt-BR)' },
    { syllable: 'NHO', ipa: 'ɲu', phenomenon: 'Dígrafo NH (/ɲ/) átono final' },
  ],
  JOANINHA: [
    {
      syllable: 'JO',
      ipa: 'ʒo',
      phenomenon: 'Vogal O fechada (/ʒo/)',
      requiresRecordedAudio: true,
    },
    { syllable: 'A', ipa: 'ɐ', phenomenon: 'Vogal A átona medial' },
    { syllable: 'NI', ipa: 'ˈni', phenomenon: 'Sílaba tônica /ni/' },
    { syllable: 'NHA', ipa: 'ɲɐ', phenomenon: 'Dígrafo NH + A final' },
  ],
  CAMINHO: [
    { syllable: 'CA', ipa: 'ka', phenomenon: 'C antes de A (/ka/)' },
    { syllable: 'MI', ipa: 'ˈmi', phenomenon: 'Sílaba tônica /mi/' },
    { syllable: 'NHO', ipa: 'ɲu', phenomenon: 'Dígrafo NH (/ɲ/) átono final' },
  ],
  BOLHA: [
    {
      syllable: 'BO',
      ipa: 'ˈbo',
      phenomenon: 'Vogal O fechada (/bo/ como em bolha, não aberto)',
      requiresRecordedAudio: true,
    },
    { syllable: 'LHA', ipa: 'ʎɐ', phenomenon: 'Dígrafo LH (/ʎ/) suave' },
  ],
  GALHO: [
    { syllable: 'GA', ipa: 'ˈɡa', phenomenon: 'G antes de A (/ɡa/)' },
    { syllable: 'LHO', ipa: 'ʎu', phenomenon: 'Dígrafo LH (/ʎ/) final' },
  ],
  FOLHA: [
    {
      syllable: 'FO',
      ipa: 'ˈfo',
      phenomenon: 'Vogal O fechada (/fo/ como em folha, não aberto)',
      requiresRecordedAudio: true,
    },
    { syllable: 'LHA', ipa: 'ʎɐ', phenomenon: 'Dígrafo LH (/ʎ/) suave' },
  ],
  COELHO: [
    {
      syllable: 'CO',
      ipa: 'ko',
      phenomenon: 'Vogal O fechada átona (/ko/)',
      requiresRecordedAudio: true,
    },
    {
      syllable: 'E',
      ipa: 'ˈe',
      phenomenon: 'Vogal E fechada tônica (/e/)',
      requiresRecordedAudio: true,
    },
    { syllable: 'LHO', ipa: 'ʎu', phenomenon: 'Dígrafo LH (/ʎ/) final' },
  ],
  ABELHA: [
    { syllable: 'A', ipa: 'a', phenomenon: 'Vogal inicial A' },
    {
      syllable: 'BE',
      ipa: 'ˈbe',
      phenomenon: 'Vogal E fechada (/be/ como em abelha, não aberto)',
      requiresRecordedAudio: true,
    },
    { syllable: 'LHA', ipa: 'ʎɐ', phenomenon: 'Dígrafo LH (/ʎ/) suave' },
  ],
  TOALHA: [
    {
      syllable: 'TO',
      ipa: 'to',
      phenomenon: 'Vogal O fechada átona (/to/)',
      requiresRecordedAudio: true,
    },
    { syllable: 'A', ipa: 'ˈa', phenomenon: 'Vogal A tônica aberta' },
    { syllable: 'LHA', ipa: 'ʎɐ', phenomenon: 'Dígrafo LH (/ʎ/) final' },
  ],
  CHUVA: [
    { syllable: 'CHU', ipa: 'ˈʃu', phenomenon: 'Dígrafo CH tem som de X (/ʃu/)' },
    { syllable: 'VA', ipa: 'vɐ', phenomenon: 'Sílaba simples final' },
  ],
  CHAVE: [
    { syllable: 'CHA', ipa: 'ˈʃa', phenomenon: 'Dígrafo CH tem som de X (/ʃa/)' },
    {
      syllable: 'VE',
      ipa: 'vi',
      phenomenon: 'Sílaba simples átona final (/vi/)',
      requiresRecordedAudio: true,
    },
  ],
  MOCHILA: [
    {
      syllable: 'MO',
      ipa: 'mo',
      phenomenon: 'Vogal O fechada átona (/mo/)',
      requiresRecordedAudio: true,
    },
    { syllable: 'CHI', ipa: 'ˈʃi', phenomenon: 'Dígrafo CH com som de X (/ʃi/)' },
    { syllable: 'LA', ipa: 'lɐ', phenomenon: 'Sílaba simples final' },
  ],
  BOLACHA: [
    {
      syllable: 'BO',
      ipa: 'bo',
      phenomenon: 'Vogal O fechada átona (/bo/)',
      requiresRecordedAudio: true,
    },
    { syllable: 'LA', ipa: 'ˈla', phenomenon: 'Sílaba tônica aberta' },
    { syllable: 'CHA', ipa: 'ʃɐ', phenomenon: 'Dígrafo CH com som de X (/ʃɐ/)' },
  ],
  CHINELO: [
    { syllable: 'CHI', ipa: 'ʃi', phenomenon: 'Dígrafo CH com som de X (/ʃi/)' },
    {
      syllable: 'NE',
      ipa: 'ˈnɛ',
      phenomenon: 'Vogal E aberta tônica (/nɛ/ como em chinelo)',
      requiresRecordedAudio: true,
    },
    { syllable: 'LO', ipa: 'lu', phenomenon: 'Sílaba átona final' },
  ],
  BRAÇO: [
    { syllable: 'BRA', ipa: 'ˈbɾa', phenomenon: 'Encontro consonantal BR (/bɾa/) com vogal aberta' },
    { syllable: 'ÇO', ipa: 'su', phenomenon: 'Ç tem som de S firme (/su/)' },
  ],
  ZEBRA: [
    {
      syllable: 'ZE',
      ipa: 'ˈze',
      phenomenon: 'Vogal E fechada tônica (/ze/ como em zebra)',
      requiresRecordedAudio: true,
    },
    { syllable: 'BRA', ipa: 'bɾɐ', phenomenon: 'Encontro consonantal BR (/bɾɐ/)' },
  ],
  ABRAÇO: [
    { syllable: 'A', ipa: 'a', phenomenon: 'Vogal inicial A' },
    { syllable: 'BRA', ipa: 'ˈbɾa', phenomenon: 'Encontro consonantal BR (/bɾa/)' },
    { syllable: 'ÇO', ipa: 'su', phenomenon: 'Ç tem som de S firme (/su/)' },
  ],
  BRIGADEIRO: [
    { syllable: 'BRI', ipa: 'bɾi', phenomenon: 'Encontro consonantal BR (/bɾi/)' },
    { syllable: 'GA', ipa: 'ɡa', phenomenon: 'G antes de A tem som /ɡ/' },
    {
      syllable: 'DEI',
      ipa: 'ˈdej',
      phenomenon: 'Ditongo fechado tônico /dej/',
      requiresRecordedAudio: true,
    },
    {
      syllable: 'RO',
      ipa: 'ɾu',
      phenomenon: 'R fraco entre vogais (tepe alveolar /ɾu/ — nunca R forte)',
      isWeakR: true,
      requiresRecordedAudio: true,
    },
  ],
  CABRITO: [
    { syllable: 'CA', ipa: 'ka', phenomenon: 'C antes de A (/ka/)' },
    { syllable: 'BRI', ipa: 'ˈbɾi', phenomenon: 'Encontro consonantal BR (/bɾi/)' },
    { syllable: 'TO', ipa: 'tu', phenomenon: 'Sílaba átona final' },
  ],
  PRATO: [
    { syllable: 'PRA', ipa: 'ˈpɾa', phenomenon: 'Encontro consonantal PR (/pɾa/)' },
    { syllable: 'TO', ipa: 'tu', phenomenon: 'Sílaba átona final' },
  ],
  PRAIA: [
    { syllable: 'PRA', ipa: 'ˈpɾaj', phenomenon: 'Encontro consonantal PR (/pɾa/)' },
    { syllable: 'IA', ipa: 'jɐ', phenomenon: 'Semivogal + A final' },
  ],
  PRIMA: [
    { syllable: 'PRI', ipa: 'ˈpɾi', phenomenon: 'Encontro consonantal PR (/pɾi/)' },
    { syllable: 'MA', ipa: 'mɐ', phenomenon: 'Sílaba simples final' },
  ],
  PRINCESA: [
    { syllable: 'PRIN', ipa: 'pɾĩ', phenomenon: 'Encontro PR + vogal nasal (/pɾĩ/)' },
    {
      syllable: 'CE',
      ipa: 'ˈse',
      phenomenon: 'C antes de E tem som de S (/se/) com E fechado',
      requiresRecordedAudio: true,
    },
    {
      syllable: 'SA',
      ipa: 'zɐ',
      phenomenon: 'S entre vogais tem som de Z (/zɐ/)',
      requiresRecordedAudio: true,
    },
  ],
  TREVO: [
    {
      syllable: 'TRE',
      ipa: 'ˈtɾe',
      phenomenon: 'Encontro TR com E fechado (/tɾe/ como em trevo)',
      requiresRecordedAudio: true,
    },
    { syllable: 'VO', ipa: 'vu', phenomenon: 'Sílaba simples final' },
  ],
  POTRO: [
    {
      syllable: 'PO',
      ipa: 'ˈpo',
      phenomenon: 'Vogal O fechada tônica (/po/ como em potro)',
      requiresRecordedAudio: true,
    },
    { syllable: 'TRO', ipa: 'tɾu', phenomenon: 'Encontro consonantal TR (/tɾu/)' },
  ],
  TRILHA: [
    { syllable: 'TRI', ipa: 'ˈtɾi', phenomenon: 'Encontro consonantal TR (/tɾi/)' },
    { syllable: 'LHA', ipa: 'ʎɐ', phenomenon: 'Dígrafo LH (/ʎ/)' },
  ],
  LETRA: [
    {
      syllable: 'LE',
      ipa: 'ˈle',
      phenomenon: 'Vogal E fechada tônica (/le/ como em letra)',
      requiresRecordedAudio: true,
    },
    { syllable: 'TRA', ipa: 'tɾɐ', phenomenon: 'Encontro consonantal TR (/tɾɐ/)' },
  ],
  PÃO: [{ syllable: 'PÃO', ipa: 'ˈpɐ̃w̃', phenomenon: 'Som nasal /pɐ̃w̃/ pelo nariz' }],
  MÃO: [{ syllable: 'MÃO', ipa: 'ˈmɐ̃w̃', phenomenon: 'Som nasal /mɐ̃w̃/ pelo nariz' }],
  CÃO: [{ syllable: 'CÃO', ipa: 'ˈkɐ̃w̃', phenomenon: 'C antes de A + ditongo nasal /kɐ̃w̃/' }],
  CHÃO: [{ syllable: 'CHÃO', ipa: 'ˈʃɐ̃w̃', phenomenon: 'Dígrafo CH (/ʃ/) + ditongo nasal /ɐ̃w̃/' }],
  BALÃO: [
    { syllable: 'BA', ipa: 'ba', phenomenon: 'Sílaba simples átona inicial' },
    { syllable: 'LÃO', ipa: 'ˈlɐ̃w̃', phenomenon: 'Ditongo nasal tônico /lɐ̃w̃/ (nunca "lao" ou "lan")' },
  ],
  LIMÃO: [
    { syllable: 'LI', ipa: 'li', phenomenon: 'Sílaba simples átona inicial' },
    { syllable: 'MÃO', ipa: 'ˈmɐ̃w̃', phenomenon: 'Ditongo nasal tônico /mɐ̃w̃/' },
  ],
  MELÃO: [
    {
      syllable: 'ME',
      ipa: 'me',
      phenomenon: 'Vogal E fechada átona (/me/)',
      requiresRecordedAudio: true,
    },
    { syllable: 'LÃO', ipa: 'ˈlɐ̃w̃', phenomenon: 'Ditongo nasal tônico /lɐ̃w̃/' },
  ],
  SABÃO: [
    { syllable: 'SA', ipa: 'sa', phenomenon: 'S no início da palavra tem som firme /sa/' },
    { syllable: 'BÃO', ipa: 'ˈbɐ̃w̃', phenomenon: 'Ditongo nasal tônico /bɐ̃w̃/' },
  ],
  BOTÃO: [
    {
      syllable: 'BO',
      ipa: 'bo',
      phenomenon: 'Vogal O fechada átona (/bo/)',
      requiresRecordedAudio: true,
    },
    { syllable: 'TÃO', ipa: 'ˈtɐ̃w̃', phenomenon: 'Ditongo nasal tônico /tɐ̃w̃/' },
  ],
  FEIJÃO: [
    { syllable: 'FEI', ipa: 'fej', phenomenon: 'Ditongo fechado átono /fej/' },
    { syllable: 'JÃO', ipa: 'ˈʒɐ̃w̃', phenomenon: 'J com som /ʒ/ + ditongo nasal /ɐ̃w̃/' },
  ],
  LEÃO: [
    {
      syllable: 'LE',
      ipa: 'le',
      phenomenon: 'Vogal E fechada átona (/le/)',
      requiresRecordedAudio: true,
    },
    { syllable: 'ÃO', ipa: 'ˈɐ̃w̃', phenomenon: 'Ditongo nasal puro /ɐ̃w̃/ (nunca "ao" ou "an")' },
  ],
  AVIÃO: [
    { syllable: 'A', ipa: 'a', phenomenon: 'Vogal inicial átona' },
    { syllable: 'VI', ipa: 'vi', phenomenon: 'Sílaba simples átona medial' },
    { syllable: 'ÃO', ipa: 'ˈɐ̃w̃', phenomenon: 'Ditongo nasal tônico /ɐ̃w̃/' },
  ],
  // Pares contrastivos e opções da avaliação
  PINO: [
    { syllable: 'PI', ipa: 'ˈpi', phenomenon: 'Sílaba tônica /pi/' },
    { syllable: 'NO', ipa: 'nu', phenomenon: 'N simples sem H' },
  ],
  PINHO: [
    { syllable: 'PI', ipa: 'ˈpi', phenomenon: 'Sílaba tônica /pi/' },
    { syllable: 'NHO', ipa: 'ɲu', phenomenon: 'Dígrafo NH (/ɲ/)' },
  ],
  NINO: [
    { syllable: 'NI', ipa: 'ˈni', phenomenon: 'Sílaba tônica /ni/' },
    { syllable: 'NO', ipa: 'nu', phenomenon: 'N simples sem H' },
  ],
  MANA: [
    {
      syllable: 'MA',
      ipa: 'ˈmɐ̃',
      phenomenon: 'Vogal nasalizada antes de N',
      requiresRecordedAudio: true,
    },
    { syllable: 'NA', ipa: 'nɐ', phenomenon: 'N simples sem H' },
  ],
  MANHA: [
    {
      syllable: 'MA',
      ipa: 'ˈmɐ̃',
      phenomenon: 'Vogal nasalizada antes de NH',
      requiresRecordedAudio: true,
    },
    { syllable: 'NHA', ipa: 'ɲɐ', phenomenon: 'Dígrafo NH (/ɲ/)' },
  ],
  BOLA: [
    {
      syllable: 'BO',
      ipa: 'ˈbɔ',
      phenomenon: 'Vogal O aberta (/bɔ/ como em bola)',
      requiresRecordedAudio: true,
    },
    { syllable: 'LA', ipa: 'lɐ', phenomenon: 'L simples sem H' },
  ],
  GALO: [
    { syllable: 'GA', ipa: 'ˈɡa', phenomenon: 'G antes de A (/ɡa/)' },
    { syllable: 'LO', ipa: 'lu', phenomenon: 'L simples sem H' },
  ],
  BICO: [
    { syllable: 'BI', ipa: 'ˈbi', phenomenon: 'Sílaba tônica /bi/' },
    { syllable: 'CO', ipa: 'ku', phenomenon: 'C antes de O (/k/)' },
  ],
  BICHO: [
    { syllable: 'BI', ipa: 'ˈbi', phenomenon: 'Sílaba tônica /bi/' },
    { syllable: 'CHO', ipa: 'ʃu', phenomenon: 'Dígrafo CH (/ʃ/)' },
  ],
  CAPA: [
    { syllable: 'CA', ipa: 'ˈka', phenomenon: 'C antes de A (/k/)' },
    { syllable: 'PA', ipa: 'pɐ', phenomenon: 'Sílaba simples final' },
  ],
  CAVA: [
    { syllable: 'CA', ipa: 'ˈka', phenomenon: 'C antes de A (/k/)' },
    { syllable: 'VA', ipa: 'vɐ', phenomenon: 'Sílaba simples final' },
  ],
  CHAPA: [
    { syllable: 'CHA', ipa: 'ˈʃa', phenomenon: 'Dígrafo CH (/ʃ/)' },
    { syllable: 'PA', ipa: 'pɐ', phenomenon: 'Sílaba simples final' },
  ],
  BARCO: [
    { syllable: 'BAR', ipa: 'ˈbaʁ', phenomenon: 'Coda R após vogal' },
    { syllable: 'CO', ipa: 'ku', phenomenon: 'C antes de O (/k/)' },
  ],
  PARTE: [
    { syllable: 'PAR', ipa: 'ˈpaʁ', phenomenon: 'Coda R após vogal' },
    { syllable: 'TE', ipa: 'tʃi', phenomenon: 'Sílaba átona final' },
  ],
  TARDE: [
    { syllable: 'TAR', ipa: 'ˈtaʁ', phenomenon: 'Coda R após vogal' },
    { syllable: 'DE', ipa: 'dʒi', phenomenon: 'Sílaba átona final' },
  ],
  TRAMA: [
    {
      syllable: 'TRA',
      ipa: 'ˈtɾɐ̃',
      phenomenon: 'Encontro consonantal TR + vogal nasal antes de M',
      requiresRecordedAudio: true,
    },
    { syllable: 'MA', ipa: 'mɐ', phenomenon: 'Sílaba simples final' },
  ],
  LATA: [
    { syllable: 'LA', ipa: 'ˈla', phenomenon: 'Sílaba tônica aberta' },
    { syllable: 'TA', ipa: 'tɐ', phenomenon: 'Sílaba simples final' },
  ],
  MALA: [
    { syllable: 'MA', ipa: 'ˈma', phenomenon: 'Sílaba tônica aberta' },
    { syllable: 'LA', ipa: 'lɐ', phenomenon: 'L simples final' },
  ],
});

const FAMILY_SYLLABLE_DEFAULTS = buildFamilyMap({
  NHA: { syllable: 'NHA', ipa: 'ɲa', phenomenon: 'Dígrafo NH + A' },
  NHE: { syllable: 'NHE', ipa: 'ɲe', phenomenon: 'Dígrafo NH + E', requiresRecordedAudio: true },
  NHI: { syllable: 'NHI', ipa: 'ɲi', phenomenon: 'Dígrafo NH + I', requiresRecordedAudio: true },
  NHO: { syllable: 'NHO', ipa: 'ɲo', phenomenon: 'Dígrafo NH + O' },
  NHU: { syllable: 'NHU', ipa: 'ɲu', phenomenon: 'Dígrafo NH + U', requiresRecordedAudio: true },
  LHA: { syllable: 'LHA', ipa: 'ʎa', phenomenon: 'Dígrafo LH + A' },
  LHE: { syllable: 'LHE', ipa: 'ʎe', phenomenon: 'Dígrafo LH + E', requiresRecordedAudio: true },
  LHI: { syllable: 'LHI', ipa: 'ʎi', phenomenon: 'Dígrafo LH + I', requiresRecordedAudio: true },
  LHO: { syllable: 'LHO', ipa: 'ʎo', phenomenon: 'Dígrafo LH + O' },
  LHU: { syllable: 'LHU', ipa: 'ʎu', phenomenon: 'Dígrafo LH + U', requiresRecordedAudio: true },
  CHA: { syllable: 'CHA', ipa: 'ʃa', phenomenon: 'Dígrafo CH (/ʃ/) + A' },
  CHE: { syllable: 'CHE', ipa: 'ʃe', phenomenon: 'Dígrafo CH (/ʃ/) + E', requiresRecordedAudio: true },
  CHI: { syllable: 'CHI', ipa: 'ʃi', phenomenon: 'Dígrafo CH (/ʃ/) + I' },
  CHO: { syllable: 'CHO', ipa: 'ʃo', phenomenon: 'Dígrafo CH (/ʃ/) + O' },
  CHU: { syllable: 'CHU', ipa: 'ʃu', phenomenon: 'Dígrafo CH (/ʃ/) + U' },
  BRA: { syllable: 'BRA', ipa: 'bɾa', phenomenon: 'Encontro BR (/bɾ/) + A' },
  BRE: { syllable: 'BRE', ipa: 'bɾe', phenomenon: 'Encontro BR (/bɾ/) + E', requiresRecordedAudio: true },
  BRI: { syllable: 'BRI', ipa: 'bɾi', phenomenon: 'Encontro BR (/bɾ/) + I' },
  BRO: { syllable: 'BRO', ipa: 'bɾo', phenomenon: 'Encontro BR (/bɾ/) + O', requiresRecordedAudio: true },
  BRU: { syllable: 'BRU', ipa: 'bɾu', phenomenon: 'Encontro BR (/bɾ/) + U', requiresRecordedAudio: true },
  PRA: { syllable: 'PRA', ipa: 'pɾa', phenomenon: 'Encontro PR (/pɾ/) + A' },
  PRE: { syllable: 'PRE', ipa: 'pɾe', phenomenon: 'Encontro PR (/pɾ/) + E', requiresRecordedAudio: true },
  PRI: { syllable: 'PRI', ipa: 'pɾi', phenomenon: 'Encontro PR (/pɾ/) + I' },
  PRO: { syllable: 'PRO', ipa: 'pɾo', phenomenon: 'Encontro PR (/pɾ/) + O', requiresRecordedAudio: true },
  PRU: { syllable: 'PRU', ipa: 'pɾu', phenomenon: 'Encontro PR (/pɾ/) + U', requiresRecordedAudio: true },
  TRA: { syllable: 'TRA', ipa: 'tɾa', phenomenon: 'Encontro TR (/tɾ/) + A' },
  TRE: { syllable: 'TRE', ipa: 'tɾe', phenomenon: 'Encontro TR (/tɾ/) + E', requiresRecordedAudio: true },
  TRI: { syllable: 'TRI', ipa: 'tɾi', phenomenon: 'Encontro TR (/tɾ/) + I' },
  TRO: { syllable: 'TRO', ipa: 'tɾo', phenomenon: 'Encontro TR (/tɾ/) + O', requiresRecordedAudio: true },
  TRU: { syllable: 'TRU', ipa: 'tɾu', phenomenon: 'Encontro TR (/tɾ/) + U', requiresRecordedAudio: true },
  ÃO: {
    syllable: 'ÃO',
    ipa: 'ɐ̃w̃',
    phenomenon: 'Ditongo nasal /ɐ̃w̃/ (nunca "ao" ou "an")',
    requiresRecordedAudio: true,
  },
  PÃO: { syllable: 'PÃO', ipa: 'pɐ̃w̃', phenomenon: 'Som nasal /pɐ̃w̃/' },
  MÃO: { syllable: 'MÃO', ipa: 'mɐ̃w̃', phenomenon: 'Som nasal /mɐ̃w̃/' },
  CÃO: { syllable: 'CÃO', ipa: 'kɐ̃w̃', phenomenon: 'Som nasal /kɐ̃w̃/' },
  CHÃO: { syllable: 'CHÃO', ipa: 'ʃɐ̃w̃', phenomenon: 'CH (/ʃ/) + som nasal /ɐ̃w̃/' },
  LÃO: { syllable: 'LÃO', ipa: 'lɐ̃w̃', phenomenon: 'L + som nasal /ɐ̃w̃/' },
  BÃO: { syllable: 'BÃO', ipa: 'bɐ̃w̃', phenomenon: 'B + som nasal /ɐ̃w̃/' },
  TÃO: { syllable: 'TÃO', ipa: 'tɐ̃w̃', phenomenon: 'T + som nasal /ɐ̃w̃/' },
  JÃO: { syllable: 'JÃO', ipa: 'ʒɐ̃w̃', phenomenon: 'J (/ʒ/) + som nasal /ɐ̃w̃/' },
});

export function resolveSyllablePhonetics(
  syllable: string,
  wordContext?: string,
  syllableIndex?: number,
): ContextualSyllablePhonetic {
  const cleanSyl = syllable.trim().toUpperCase();
  const cleanWord = wordContext?.trim().toUpperCase();

  if (cleanWord && WORD_SYLLABLE_CONTEXT_MAP[cleanWord]) {
    const entries = WORD_SYLLABLE_CONTEXT_MAP[cleanWord];
    if (
      typeof syllableIndex === 'number' &&
      entries[syllableIndex] &&
      entries[syllableIndex].syllable === cleanSyl
    ) {
      return entries[syllableIndex];
    }
    const matched = entries.find((e) => e.syllable === cleanSyl);
    if (matched) return matched;
  }

  if (FAMILY_SYLLABLE_DEFAULTS[cleanSyl]) {
    return FAMILY_SYLLABLE_DEFAULTS[cleanSyl];
  }

  return buildEntry({
    syllable: cleanSyl,
    ipa: cleanSyl.toLowerCase(),
    phenomenon: 'Pronúncia padrão em Português do Brasil',
  });
}

export function getWordPhoneticsOverview(word: string): ContextualSyllablePhonetic[] {
  return WORD_SYLLABLE_CONTEXT_MAP[word.trim().toUpperCase()] ?? [];
}

/**
 * Retorna exclusivamente o texto de áudio em minúsculas, mantendo a grafia original
 * (sem acentos inventados e sem maiúsculas que induzam soletração).
 */
export function toPtBrAudioSyllable(
  syllable: string,
  wordContext?: string,
  syllableIndex?: number,
): string {
  return resolveSyllablePhonetics(syllable, wordContext, syllableIndex).spokenText;
}

/** Alias mantido para compatibilidade com importações existentes. */
export const toPtBrPhoneticSyllable = toPtBrAudioSyllable;
