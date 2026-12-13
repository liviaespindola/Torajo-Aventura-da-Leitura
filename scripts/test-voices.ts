/**
 * Testes funcionais do sistema de vozes (sem chamar a API de síntese):
 * conversão PCM->WAV, registro central, guias de mundo e fallback seguro.
 * Rodar com: npm run test:voices
 */
process.env['GEMINI_API_KEY'] = process.env['GEMINI_API_KEY'] ?? 'dummy-test-key';

const { ensureWavBuffer, isWavBuffer } = await import('../src/lib/wav.ts');
const { CHARACTER_VOICE_PROFILES, isCharacterVoiceId, resolveWorldGuideVoiceId } =
  await import('../src/engine/characterVoices.ts');
const { synthesizePtBrWav } = await import('../src/lib/gemini-tts.ts');

function assert(condition: unknown, message: string): void {
  if (!condition) throw new Error(message);
}

// PCM cru do modelo vira WAV válido (24 kHz, mono, 16-bit).
const pcm = Buffer.alloc(4800);
const wav = ensureWavBuffer(pcm, 'audio/L16;codec=pcm;rate=24000');
assert(isWavBuffer(wav), 'PCM não virou WAV');
assert(wav.readUInt32LE(24) === 24000, 'sample rate errado no cabeçalho WAV');
assert(wav.readUInt16LE(22) === 1, 'canais errados no cabeçalho WAV');
assert(wav.length === 44 + pcm.length, 'tamanho do WAV errado');

// WAV já válido e formatos comprimidos passam intactos.
assert(ensureWavBuffer(wav) === wav, 'WAV válido foi alterado');
const mp3 = Buffer.from('ID3xxxx');
assert(ensureWavBuffer(mp3, 'audio/mpeg') === mp3, 'MP3 foi embrulhado como WAV');

// Registro central: elenco completo + guias dos outros mundos.
assert(Object.keys(CHARACTER_VOICE_PROFILES).length === 12, 'perfis de voz != 12');
assert(resolveWorldGuideVoiceId('universo-torajo') === 'torajo', 'guia do Mundo Torajo');
assert(resolveWorldGuideVoiceId('mundo-princesas') === 'princesa-clara', 'guia das Princesas');
assert(resolveWorldGuideVoiceId('mundo-capivaras') === 'pipoca-capivara', 'guia das Capivaras');
assert(resolveWorldGuideVoiceId('mundo-bichinhos') === 'patinho', 'guia dos Bichinhos');
assert(!isCharacterVoiceId('desconhecido'), 'personagem desconhecido foi aceito');
assert(!isCharacterVoiceId(undefined), 'personagem ausente foi aceito');

// Fallback seguro: personagem sem voz registrada nunca sintetiza com
// a voz de outro personagem nem com voz genérica.
let refused = false;
try {
  await synthesizePtBrWav({
    text: 'oi',
    mode: 'prompt',
    context: 'explanation',
    // @ts-expect-error personagem inválido de propósito
    characterId: 'desconhecido',
  });
} catch (error) {
  refused = error instanceof Error && /sem voz personalizada/.test(error.message);
}
assert(refused, 'personagem desconhecido não foi recusado');

console.log('Testes de voz OK: WAV, registro central, guias de mundo e fallback seguro.');
