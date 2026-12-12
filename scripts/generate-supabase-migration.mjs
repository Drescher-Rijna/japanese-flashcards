import fs from "node:fs";

const words = JSON.parse(fs.readFileSync("src/data/vocabulary.json", "utf8"));

function sqlString(value) {
  if (value === null || value === undefined) return "null";
  return `'${String(value).replaceAll("'", "''")}'`;
}

const statements = words.map((word) => {
  const alternativeMeanings = JSON.stringify(word.alternativeMeanings ?? [])
    .replaceAll("'", "''");
  const tags = `{${word.tags.map((tag) => `"${tag.replaceAll('"', '\\"')}"`).join(",")}}`;
  return `insert into public.vocabulary (
  id, japanese, hiragana, romaji, meaning, alternative_meanings, part_of_speech,
  category, tags, difficulty, frequency_rank, source, licence,
  example_sentence, example_hiragana, example_romaji, example_translation,
  word_audio_ref, sentence_audio_ref
) values (
  ${sqlString(word.id)}, ${sqlString(word.japanese)}, ${sqlString(word.hiragana)},
  ${sqlString(word.romaji)}, ${sqlString(word.meaning)}, '${alternativeMeanings}'::jsonb,
  ${sqlString(word.partOfSpeech)}, ${sqlString(word.category)}, ${sqlString(tags)}::text[],
  ${sqlString(word.difficulty)}, ${word.frequencyRank}, ${sqlString(word.source)},
  ${sqlString(word.licence)}, ${sqlString(word.exampleSentence)},
  ${sqlString(word.exampleHiragana)}, ${sqlString(word.exampleRomaji)},
  ${sqlString(word.exampleTranslation)}, null, null
) on conflict (id) do update set
  japanese = excluded.japanese,
  hiragana = excluded.hiragana,
  romaji = excluded.romaji,
  meaning = excluded.meaning,
  alternative_meanings = excluded.alternative_meanings,
  part_of_speech = excluded.part_of_speech,
  category = excluded.category,
  tags = excluded.tags,
  difficulty = excluded.difficulty,
  frequency_rank = excluded.frequency_rank,
  source = excluded.source,
  licence = excluded.licence,
  example_sentence = excluded.example_sentence,
  example_hiragana = excluded.example_hiragana,
  example_romaji = excluded.example_romaji,
  example_translation = excluded.example_translation;`;
});

fs.writeFileSync(
  "supabase/migrations/20261212000001_seed_vocabulary.sql",
  `begin;\n${statements.join("\n\n")}\ncommit;\n`
);
console.log(`Generated migration with ${words.length} vocabulary records`);
