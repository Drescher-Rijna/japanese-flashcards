import fs from "node:fs";

const words = JSON.parse(fs.readFileSync("src/data/vocabulary.json", "utf8"));
const required = ["id","japanese","hiragana","romaji","meaning","partOfSpeech","category","tags","difficulty","frequencyRank","source","licence","exampleSentence","exampleHiragana","exampleRomaji","exampleTranslation"];
const ids = new Set();
const japanese = new Set();
const failures = [];

if (words.length !== 1000) failures.push(`Expected 1000 entries, found ${words.length}`);
for (const word of words) {
  for (const field of required) if (word[field] === null || word[field] === undefined || word[field] === "") failures.push(`Missing ${field}: ${word.id}`);
  if (ids.has(word.id)) failures.push(`Duplicate id: ${word.id}`);
  if (japanese.has(word.japanese)) failures.push(`Duplicate Japanese: ${word.japanese}`);
  ids.add(word.id);
  japanese.add(word.japanese);
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log(`Validated ${words.length} distinct vocabulary entries.`);
