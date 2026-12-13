#!/usr/bin/env node
/**
 * Auditoria das vozes dos personagens.
 *
 * Falha se qualquer fala puder sair com voz genérica, voz do navegador ou
 * voz de outro personagem:
 * - nenhum `speechSynthesis` / utterance fora de comentários;
 * - nenhum `new Audio` ou chamada a `/api/tts` fora do serviço central
 *   (`src/engine/audioEngine.ts`);
 * - nenhuma chamada de fala sem `characterId` explícito;
 * - nenhum padrão silencioso do tipo `?? 'torajo'`;
 * - todo personagem do elenco, todo guia de mundo e todo `hostCharacter`
 *   do currículo tem perfil de voz no registro central.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const notes = [];

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });
}

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const files = [...walk(path.join(root, 'src')), path.join(root, 'server.ts')];
const centralService = path.join(root, 'src/engine/audioEngine.ts');

for (const file of files) {
  const rel = path.relative(root, file);
  const code = stripComments(fs.readFileSync(file, 'utf8'));

  if (/speechSynthesis|SpeechSynthesisUtterance/.test(code)) {
    failures.push(`${rel}: usa TTS genérico do navegador (speechSynthesis)`);
  }
  if (file !== centralService && /new Audio\s*\(/.test(code)) {
    failures.push(`${rel}: cria Audio fora do serviço central de vozes`);
  }
  if (file !== centralService && rel !== 'server.ts' && /\/api\/tts/.test(code)) {
    failures.push(`${rel}: chama /api/tts fora do serviço central de vozes`);
  }
  if (/\?\?\s*['"]torajo['"]/.test(code)) {
    failures.push(`${rel}: padrão silencioso para a voz do Torajo`);
  }

  // Toda chamada de fala precisa declarar quem está falando.
  const callPattern =
    /audioEngine\.(speakWithCharacterVoice|playSyllable|playWord|playPrompt)\s*\(([\s\S]*?)\n\s*\)/g;
  for (const match of code.matchAll(callPattern)) {
    if (!/characterId/.test(match[2])) {
      const line = code.slice(0, match.index).split('\n').length;
      failures.push(`${rel}:${line}: ${match[1]} sem characterId explícito`);
    }
  }
  const sequencePattern = /audioEngine\.playSyllablesThenWord\s*\(([\s\S]*?)\n\s*\)/g;
  for (const match of code.matchAll(sequencePattern)) {
    // Segundo argumento posicional é o personagem; precisa existir.
    if (!/,\s*[A-Za-z_$][\w$.]*\s*(,|\))/.test(match[1].replace(/\{[\s\S]*?\}/, ''))) {
      const line = code.slice(0, match.index).split('\n').length;
      failures.push(`${rel}:${line}: playSyllablesThenWord sem personagem explícito`);
    }
  }
}

// Registro central cobre elenco, guias de mundo e hosts do currículo.
const registry = fs.readFileSync(path.join(root, 'src/engine/characterVoices.ts'), 'utf8');
const profileIds = new Set(
  [...registry.matchAll(/^\s{2}'?([a-z][a-z-]*)'?:\s*\{\n\s+displayName:/gm)].map((m) => m[1]),
);
const pedagogy = fs.readFileSync(path.join(root, 'src/types/pedagogy.ts'), 'utf8');
const castBlock = /export type TorajoCharacterId =([\s\S]*?);/.exec(pedagogy)?.[1] ?? '';
const castIds = [...castBlock.matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
for (const id of castIds) {
  if (!profileIds.has(id)) failures.push(`registro de vozes: personagem "${id}" sem perfil`);
}
notes.push(`elenco com perfil de voz: ${castIds.join(', ')}`);

const worldGuideBlock = /WORLD_GUIDE_VOICE_ID[^=]*=\s*\{([\s\S]*?)\};/.exec(registry)?.[1] ?? '';
const guideIds = [...worldGuideBlock.matchAll(/:\s*'([a-z-]+)'/g)].map((m) => m[1]);
for (const id of guideIds) {
  if (!profileIds.has(id)) failures.push(`registro de vozes: guia "${id}" sem perfil`);
}
notes.push(`guias de mundo com perfil de voz: ${guideIds.join(', ')}`);

const curriculum = fs.readFileSync(path.join(root, 'src/data/curriculum.ts'), 'utf8');
const hostIds = new Set([...curriculum.matchAll(/hostCharacter:\s*'([a-z]+)'/g)].map((m) => m[1]));
for (const id of hostIds) {
  if (!profileIds.has(id)) failures.push(`currículo: hostCharacter "${id}" sem perfil de voz`);
}
notes.push(`hosts das fases com perfil de voz: ${[...hostIds].join(', ')}`);

for (const note of notes) console.log(`ok - ${note}`);
if (failures.length > 0) {
  console.error('\nAuditoria de vozes FALHOU:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log('\nAuditoria de vozes aprovada: nenhuma fala sem personagem, nenhum TTS genérico.');
