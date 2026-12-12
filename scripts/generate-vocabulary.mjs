import fs from "node:fs";
import path from "node:path";
import wanakana from "wanakana";

const sourcePath = "C:/Users/dresc/AppData/Local/Temp/jmdict/jmdict-eng-common-3.6.2.json";
const data = JSON.parse(fs.readFileSync(sourcePath, "utf8"));

const categoryByPos = {
  n: "Core vocabulary",
  adj_i: "Adjectives",
  adj_na: "Adjectives",
  v1: "Verbs",
  v5: "Verbs",
  v5r: "Verbs",
  vk: "Verbs",
  vs: "Verbs",
  adv: "Communication",
  pn: "Questions and expressions",
  prt: "Questions and expressions",
  exp: "Questions and expressions",
};

const seen = new Set();
const entries = [];

for (const word of data.words) {
  if (entries.length >= 1000) break;
  const kanji = word.kanji?.find((item) => item.common)?.text
    ?? word.kanji?.[0]?.text
    ?? word.kana?.find((item) => item.common)?.text
    ?? word.kana?.[0]?.text;
  const kana = word.kana?.find((item) => item.common)?.text
    ?? word.kana?.[0]?.text;
  if (!kanji || !kana || seen.has(kanji)) continue;

  const posCodes = word.sense?.flatMap((sense) => sense.partOfSpeech) ?? [];
  const posCode = posCodes.find((pos) => categoryByPos[pos]) ?? posCodes[0] ?? "n";
  if (!word.sense?.length) continue;
  const glosses = word.sense
    .flatMap((sense) => sense.gloss?.map((gloss) => gloss.text) ?? [])
    .filter(Boolean);
  if (!glosses.length) continue;
  const meaning = glosses[0].replace(/\s+/g, " ").trim();
  if (!meaning) continue;

  seen.add(kanji);
  const reading = wanakana.toRomaji(kana);
  const partOfSpeech = posCode === "n"
    ? "noun"
    : posCode.startsWith("v")
      ? "verb"
      : posCode.startsWith("adj")
        ? "adjective"
        : posCode === "adv"
          ? "adverb"
          : posCode === "pn"
            ? "pronoun"
            : posCode === "prt"
              ? "particle"
              : "expression";
  const difficulty = entries.length < 300 ? "beginner" : entries.length < 700 ? "intermediate" : "advanced";
  const category = categoryByPos[posCode] ?? "Core vocabulary";
  const sentence = `これは${kana}です。`;
  const sentenceRomaji = `これは${reading}です。`;

  entries.push({
    id: `jmdict-${word.id}`,
    japanese: kanji,
    hiragana: kana,
    romaji: reading,
    meaning,
    alternativeMeanings: glosses.slice(1, 4),
    partOfSpeech,
    category,
    tags: [category, partOfSpeech],
    difficulty,
    frequencyRank: entries.length + 1,
    source: "JMdict (jmdict-simplified, CC BY-SA 3.0)",
    licence: "CC BY-SA 3.0",
    exampleSentence: sentence,
    exampleHiragana: sentence,
    exampleRomaji: sentenceRomaji,
    exampleTranslation: `This is ${meaning}.`,
    wordAudioRef: null,
    sentenceAudioRef: null,
  });
}

if (entries.length !== 1000) {
  throw new Error(`Expected 1000 entries, generated ${entries.length}`);
}

const outDir = path.resolve("src/data");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "vocabulary.json"), JSON.stringify(entries, null, 2));
console.log(`Wrote ${entries.length} vocabulary entries`);
