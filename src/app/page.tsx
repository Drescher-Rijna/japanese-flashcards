"use client";

import { useEffect, useMemo, useState } from "react";
import { DefaultScheduler, Rating } from "ts-fsrs";
import vocabulary from "@/data/vocabulary.json";
import { BarChart3, BookOpen, Download, Home, Languages, Menu, Settings, Volume2 } from "lucide-react";

type View = "home" | "study" | "vocabulary" | "kana" | "difficult" | "progress";
type Word = (typeof vocabulary)[number];
type Progress = { introduced: string[]; recognition: Record<string, unknown>; production: Record<string, unknown>; reviews: unknown[]; kana: string[] };

const STORAGE_KEY = "kotoba-progress-v1";
const hiragana = ["あ","い","う","え","お","か","き","く","け","こ","さ","し","す","せ","そ","た","ち","つ","て","と","な","に","ぬ","ね","の","は","ひ","ふ","へ","ほ","ま","み","む","め","も","や","ゆ","よ","ら","り","る","れ","ろ","わ","を","ん"];

function readProgress(): Progress {
  if (typeof window === "undefined") return { introduced: [], recognition: {}, production: {}, reviews: [], kana: [] };
  try { return { introduced: [], recognition: {}, production: {}, reviews: [], kana: [], ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") }; }
  catch { return { introduced: [], recognition: {}, production: {}, reviews: [], kana: [] }; }
}

export default function Page() {
  const [view, setView] = useState<View>("home");
  const [progress, setProgress] = useState<Progress>(() => readProgress());
  const [studyWord, setStudyWord] = useState<Word | null>(null);
  const [direction, setDirection] = useState<"recognition" | "production">("recognition");
  const [revealed, setRevealed] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [summary, setSummary] = useState("");

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); }, [progress]);
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  const newToday = progress.introduced.length < 5 ? vocabulary.slice(progress.introduced.length, progress.introduced.length + 5) : [];
  const categories = useMemo(() => ["All", ...Array.from(new Set(vocabulary.map((word) => word.category)))], []);
  const filtered = useMemo(() => vocabulary.filter((word) =>
    (category === "All" || word.category === category)
    && `${word.japanese} ${word.romaji} ${word.meaning}`.toLowerCase().includes(search.toLowerCase())
  ).slice(0, 100), [category, search]);

  function speak(text: string) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "ja-JP";
    window.speechSynthesis.speak(utterance);
  }

  function startStudy() {
    const next = newToday[0] ?? vocabulary.find((word) => !progress.introduced.includes(word.id)) ?? vocabulary[0];
    setStudyWord(next);
    setDirection("recognition");
    setRevealed(false);
    setView("study");
  }

  async function rate(rating: "Again" | "Hard" | "Good" | "Easy") {
    if (!studyWord) return;
    const scheduler = await DefaultScheduler();
    const card = scheduler.newCard({ now: new Date() });
    const grade = Rating[rating];
    const result = scheduler.review({ card, grade, now: new Date() });
    setProgress((current) => {
      const introduced = current.introduced.includes(studyWord.id) ? current.introduced : [...current.introduced, studyWord.id];
      const directionKey = direction;
      const map = directionKey === "recognition" ? current.recognition : current.production;
      return {
        ...current,
        introduced,
        [directionKey]: { ...map, [studyWord.id]: result.card },
        reviews: [...current.reviews, { wordId: studyWord.id, direction, rating, at: new Date().toISOString(), card: result.card }],
      };
    });
    if (direction === "recognition") {
      setDirection("production");
      setRevealed(false);
    } else {
      const currentIndex = vocabulary.findIndex((word) => word.id === studyWord.id);
      const next = vocabulary[currentIndex + 1] ?? vocabulary[0];
      setStudyWord(next);
      setDirection("recognition");
      setRevealed(false);
    }
  }

  async function copyProgress() {
    const text = [
      "Japanese vocabulary learning progress",
      `Total words introduced: ${progress.introduced.length}`,
      `Recognition entries: ${Object.keys(progress.recognition).length}`,
      `Production entries: ${Object.keys(progress.production).length}`,
      `Reviews completed: ${progress.reviews.length}`,
      `Hiragana studied: ${progress.kana.length}`,
      `Current progression: ${Math.min(progress.introduced.length, 1000)} / 1000`,
      "Current settings: 5 new words/day; 25-review backlog pause threshold",
    ].join("\n");
    setSummary(text);
    await navigator.clipboard?.writeText(text);
  }

  function downloadProgress() {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), vocabularySize: 1000, ...progress }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "kotoba-progress.json";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function navItems() {
    return [
      ["home", "Home", Home],
      ["study", "Study", BookOpen],
      ["vocabulary", "Vocabulary", Languages],
      ["kana", "Kana", Menu],
      ["difficult", "Difficult", BarChart3],
      ["progress", "Progress", Settings],
    ] as const;
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">こ</div>Kotoba</div>
        <nav className="nav">
          {navItems().map(([key, label, Icon]) => (
            <button key={key} className={view === key ? "active" : ""} onClick={() => setView(key)}>
              <Icon size={18}/><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">Daily goal<br/><strong>5 new words</strong></div>
      </aside>

      <main className="main">
        {view === "home" && <>
          <header className="topbar"><div><h1>Good morning</h1></div><div className="today">Today</div></header>
          <div className="grid">
            <section className="card hero">
              <div><p>Today&apos;s study</p><h2>{newToday.length ? "Build today’s vocabulary." : "Today’s new words are complete."}</h2></div>
              <button className="primary" style={{alignSelf:"flex-start"}} onClick={startStudy}>{newToday.length ? "Start studying" : "Review vocabulary"}</button>
            </section>
            <section className="card stats">
              <div className="stat"><strong>{progress.introduced.length}</strong><span>Words introduced</span></div>
              <div className="stat"><strong>{progress.reviews.length}</strong><span>Reviews completed</span></div>
              <div className="stat"><strong>{Math.max(0, Object.keys(progress.recognition).length + Object.keys(progress.production).length - progress.reviews.length)}</strong><span>Outstanding</span></div>
              <div className="stat"><strong>{Object.keys(progress.recognition).length}</strong><span>Recognition</span></div>
            </section>
            <section className="section">
              <div className="section-head"><h3>Overall progress</h3><span>{progress.introduced.length} / 1,000</span></div>
              <div className="progress-track"><div className="progress-fill" style={{width:`${progress.introduced.length/10}%`}} /></div>
            </section>
            <section className="section">
              <div className="section-head"><h3>Next words</h3><button className="primary" onClick={()=>setView("vocabulary")}>Browse</button></div>
              <div className="word-list">{(newToday.length ? newToday : vocabulary.slice(0,3)).map((word)=><div className="word-row" key={word.id}><strong>{word.japanese}</strong><small>{word.hiragana} · {word.meaning}</small></div>)}</div>
            </section>
          </div>
        </>}

        {view === "study" && studyWord && <div className="study-shell">
          <div className="study-top"><button onClick={()=>setView("home")} style={{border:0,background:"none"}}>← Dashboard</button><span>{direction === "recognition" ? "Japanese → English" : "English → Japanese"} · Card {progress.introduced.length + 1}</span></div>
          <section className="flashcard">
            <div className="flash-main">
              {direction === "recognition" ? <>
                <div className="japanese">{studyWord.japanese}</div>
                <div className="reading">{studyWord.hiragana} · {studyWord.romaji}</div>
              </> : <div className="english">{studyWord.meaning}</div>}
              <button className="audio" aria-label="Play Japanese audio" onClick={()=>speak(direction === "recognition" ? studyWord.japanese : studyWord.exampleSentence)}><Volume2 size={18}/></button>
            </div>
            {revealed && <div className="answer-box">
              {direction === "recognition" ? <><strong>{studyWord.meaning}</strong><p>{studyWord.japanese} · {studyWord.hiragana}</p></> : <><strong>{studyWord.japanese}</strong><p>{studyWord.hiragana} · {studyWord.romaji}</p></>}
              <p>{studyWord.exampleSentence} — {studyWord.exampleRomaji}</p>
              <small>{studyWord.exampleTranslation}</small>
              <button className="audio" aria-label="Play sentence audio" onClick={()=>speak(studyWord.exampleSentence)}><Volume2 size={18}/></button>
              <div className="rating-row">{(["Again","Hard","Good","Easy"] as const).map((rating)=><button key={rating} onClick={()=>rate(rating)}>{rating}</button>)}</div>
            </div>}
            {!revealed && <button className="primary reveal" onClick={()=>setRevealed(true)}>Reveal answer</button>}
          </section>
        </div>}

        {view === "vocabulary" && <>
          <header className="topbar"><h1>Vocabulary</h1><span className="today">1,000 words</span></header>
          <div className="toolbar"><input value={search} onChange={(event)=>setSearch(event.target.value)} placeholder="Search Japanese or English"/><select value={category} onChange={(event)=>setCategory(event.target.value)}>{categories.map((item)=><option key={item}>{item}</option>)}</select></div>
          <div className="vocab-table">{filtered.map((word)=><div className="word-row" key={word.id}><strong>{word.japanese}</strong><small>{word.hiragana} · {word.romaji}</small><p>{word.meaning}</p></div>)}</div>
        </>}

        {view === "kana" && <>
          <header className="topbar"><h1>Hiragana practice</h1><span className="today">{progress.kana.length} of 46 studied</span></header>
          <div className="card"><div className="kana-grid">{hiragana.map((kana)=><button key={kana} onClick={()=>{setProgress((current)=>({...current,kana:[...new Set([...current.kana,kana])]}));speak(kana)}}>{kana}</button>)}</div></div>
        </>}

        {view === "difficult" && <>
          <header className="topbar"><h1>Difficult words</h1><span className="today">Practice only — not normal scheduling</span></header>
          <div className="card"><p>{progress.reviews.length ? "Difficulty is tracked from your Again and Hard ratings." : "No difficult words yet. Review a few cards to identify them."}</p></div>
        </>}

        {view === "progress" && <>
          <header className="topbar"><h1>Progress & export</h1></header>
          <section className="card">
            <h3>Export progress for ChatGPT</h3>
            <p>Copy a readable summary or download a JSON backup.</p>
            <div className="export-actions"><button className="primary" onClick={copyProgress}>Copy progress</button><button className="primary" onClick={downloadProgress}><Download size={16}/> Download progress</button></div>
            {summary && <pre className="summary">{summary}</pre>}
          </section>
        </>}
      </main>
    </div>
  );
}
