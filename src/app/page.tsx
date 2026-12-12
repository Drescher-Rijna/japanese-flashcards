"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { DefaultScheduler, Rating } from "ts-fsrs";
import type { User } from "@supabase/supabase-js";
import vocabulary from "@/data/vocabulary.json";
import { BarChart3, BookOpen, Download, Home, Languages, LogOut, Menu, Settings, UserRound, Volume2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

type View = "home" | "study" | "vocabulary" | "kana" | "difficult" | "progress" | "account";
type Word = (typeof vocabulary)[number];
type Review = { id: string; wordId: string; direction: "recognition" | "production"; rating: "Again" | "Hard" | "Good" | "Easy"; at: string; card: unknown };
type Progress = { introduced: string[]; recognition: Record<string, unknown>; production: Record<string, unknown>; reviews: Review[]; kana: string[] };

const STORAGE_KEY = "kotoba-progress-v1";
const hiragana = ["あ","い","う","え","お","か","き","く","け","こ","さ","し","す","せ","そ","た","ち","つ","て","と","な","に","ぬ","ね","の","は","ひ","ふ","へ","ほ","ま","み","む","め","も","や","ゆ","よ","ら","り","る","れ","ろ","わ","を","ん"];
const hiraganaIds = ["h-a","h-i","h-u","h-e","h-o","h-ka","h-ki","h-ku","h-ke","h-ko","h-sa","h-shi","h-su","h-se","h-so","h-ta","h-chi","h-tsu","h-te","h-to","h-na","h-ni","h-nu","h-ne","h-no","h-ha","h-hi","h-fu","h-he","h-ho","h-ma","h-mi","h-mu","h-me","h-mo","h-ya","h-yu","h-yo","h-ra","h-ri","h-ru","h-re","h-ro","h-wa","h-wo","h-n"];
const emptyProgress = (): Progress => ({ introduced: [], recognition: {}, production: {}, reviews: [], kana: [] });
const normalizeKanaId = (value: string) => {
  const index = hiragana.indexOf(value);
  return index < 0 ? value : hiraganaIds[index];
};

function readProgress(key = STORAGE_KEY): Progress {
  if (typeof window === "undefined") return emptyProgress();
  try { return { ...emptyProgress(), ...JSON.parse(localStorage.getItem(key) || "{}") }; }
  catch { return emptyProgress(); }
}

function mergeProgress(local: Progress, remote: Progress): Progress {
  const reviews = new Map<string, Review>();
  for (const review of [...local.reviews, ...remote.reviews]) reviews.set(review.id, review);
  return {
    introduced: [...new Set([...local.introduced, ...remote.introduced])],
    recognition: { ...local.recognition, ...remote.recognition },
    production: { ...local.production, ...remote.production },
    reviews: [...reviews.values()].sort((a, b) => a.at.localeCompare(b.at)),
    kana: [...new Set([...local.kana, ...remote.kana].map(normalizeKanaId))],
  };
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
  const [user, setUser] = useState<User | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [accountLoading, setAccountLoading] = useState(Boolean(supabase));
  const [cloudReady, setCloudReady] = useState(false);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [authError, setAuthError] = useState("");
  const [canResendConfirmation, setCanResendConfirmation] = useState(false);

  useEffect(() => {
    localStorage.setItem(userId ? `${STORAGE_KEY}:${userId}` : STORAGE_KEY, JSON.stringify(progress));
  }, [progress, userId]);
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);
  useEffect(() => {
    const client = supabase;
    if (!client) return;

    let active = true;
    let revision = 0;
    const activateSession = async (activeUser: User | null) => {
      const currentRevision = ++revision;
      setUser(activeUser);
      setAuthError("");
      setCloudReady(false);
      setAccountLoading(true);
      if (!activeUser) {
        setUserId(null);
        setProgress(readProgress());
        setCloudReady(true);
        setAccountLoading(false);
        return;
      }

      const scopedKey = `${STORAGE_KEY}:${activeUser.id}`;
      const scopedLocal = readProgress(scopedKey);
      const legacyLocal = localStorage.getItem("kotoba-legacy-progress-migrated") === "true"
        ? emptyProgress()
        : readProgress();
      setProgress(scopedLocal);
      setUserId(activeUser.id);

      let progressResult;
      let reviewResult;
      let kanaResult;
      try {
        [progressResult, reviewResult, kanaResult] = await Promise.all([
          client.from("user_vocabulary_progress").select("vocabulary_id,introduced_at,recognition_card,production_card"),
          client.from("flashcard_review_history").select("client_id,vocabulary_id,direction,rating,reviewed_at,card").order("reviewed_at"),
          client.from("user_kana_progress").select("kana_id"),
        ]);
      } catch (error) {
        if (active && currentRevision === revision) {
          setAuthError(error instanceof Error ? `Could not load cloud progress: ${error.message}` : "Could not load cloud progress.");
          setCloudReady(false);
          setAccountLoading(false);
        }
        return;
      }
      if (!active || currentRevision !== revision) return;
      const error = progressResult.error || reviewResult.error || kanaResult.error;
      if (error) {
        setAuthError(`Could not load cloud progress: ${error.message}`);
        setCloudReady(false);
        setAccountLoading(false);
        return;
      }

      const rows = progressResult.data ?? [];
      const remote: Progress = {
        introduced: rows.filter((row) => row.introduced_at).map((row) => row.vocabulary_id),
        recognition: Object.fromEntries(rows.filter((row) => row.recognition_card).map((row) => [row.vocabulary_id, row.recognition_card])),
        production: Object.fromEntries(rows.filter((row) => row.production_card).map((row) => [row.vocabulary_id, row.production_card])),
        reviews: (reviewResult.data ?? []).filter((row) => row.client_id).map((row) => ({
          id: row.client_id as string,
          wordId: row.vocabulary_id,
          direction: row.direction as Review["direction"],
          rating: row.rating as Review["rating"],
          at: row.reviewed_at,
          card: row.card,
        })),
        kana: (kanaResult.data ?? []).map((row) => row.kana_id),
      };
      const hasCloudProgress = rows.length > 0 || remote.reviews.length > 0 || remote.kana.length > 0;
      const merged = mergeProgress(remote, mergeProgress(scopedLocal, legacyLocal));
      setProgress(merged);
      if (legacyLocal.introduced.length + legacyLocal.reviews.length + legacyLocal.kana.length > 0) {
        localStorage.setItem("kotoba-legacy-progress-migrated", "true");
      }
      setCloudReady(true);
      setAccountLoading(false);
      setAuthMessage(hasCloudProgress ? "Progress synced with your account." : "Account ready. Your progress will sync here.");
    };

    void client.auth.getSession().then(({ data, error }) => {
      if (error) setAuthError(error.message);
      if (active) void activateSession(data.session?.user ?? null);
    }).catch((error: unknown) => {
      if (active) {
        setAuthError(error instanceof Error ? error.message : "Could not check the current session.");
        setAccountLoading(false);
      }
    });
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      if (active) void activateSession(session?.user ?? null);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const newToday = progress.introduced.length < 5 ? vocabulary.slice(progress.introduced.length, progress.introduced.length + 5) : [];
  const categories = useMemo(() => ["All", ...Array.from(new Set(vocabulary.map((word) => word.category)))], []);
  const filtered = useMemo(() => vocabulary.filter((word) =>
    (category === "All" || word.category === category)
    && `${word.japanese} ${word.romaji} ${word.meaning}`.toLowerCase().includes(search.toLowerCase())
  ).slice(0, 100), [category, search]);

  const persistProgress = useCallback(async (ownerId: string, value: Progress) => {
    if (!supabase) return;
    const rows = value.introduced.map((vocabularyId) => ({
      user_id: ownerId,
      vocabulary_id: vocabularyId,
      introduced_at: new Date().toISOString(),
      recognition_card: value.recognition[vocabularyId] ?? null,
      production_card: value.production[vocabularyId] ?? null,
      recognition_difficult: false,
      production_difficult: false,
    }));
    if (rows.length) {
      const { error } = await supabase.from("user_vocabulary_progress").upsert(rows, { onConflict: "user_id,vocabulary_id" });
      if (error) throw error;
    }

    if (value.reviews.length) {
      const reviews = value.reviews.map((review) => ({
        client_id: review.id,
        user_id: ownerId,
        vocabulary_id: review.wordId,
        direction: review.direction,
        rating: review.rating,
        reviewed_at: review.at,
        card: review.card,
      }));
      const { error } = await supabase.from("flashcard_review_history").upsert(reviews, { onConflict: "client_id" });
      if (error) throw error;
    }
    if (value.kana.length) {
      const kanaRows = value.kana.map((kanaId) => ({ user_id: ownerId, kana_id: kanaId }));
      const { error } = await supabase.from("user_kana_progress").upsert(kanaRows, { onConflict: "user_id,kana_id" });
      if (error) throw error;
    }
  }, []);

  useEffect(() => {
    if (!supabase || !userId || !cloudReady || accountLoading) return;
    void persistProgress(userId, progress).catch((error: unknown) => {
      setAuthError(error instanceof Error ? error.message : "Could not sync progress.");
    });
  }, [progress, userId, cloudReady, accountLoading, persistProgress]);

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setAuthError("Supabase is not configured. Add the project URL and publishable key to .env.local.");
      return;
    }
    setAuthError("");
    setAuthMessage("");
    setCanResendConfirmation(false);
    try {
      const result = authMode === "signup"
        ? await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: window.location.origin },
          })
        : await supabase.auth.signInWithPassword({ email, password });
      if (result.error) {
        setAuthError(result.error.message);
        setCanResendConfirmation(authMode === "signin" && result.error.message.toLowerCase().includes("email not confirmed"));
        return;
      }
      if (authMode === "signup" && !result.data.session) {
        setAuthMessage("Account created. Check your email to confirm the address, then sign in.");
        setCanResendConfirmation(true);
        return;
      }
      setAuthMessage("Signed in. Loading your saved progress…");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Authentication request failed.");
    }
  }

  async function resendConfirmation() {
    if (!supabase) return;
    setAuthError("");
    setAuthMessage("");
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) setAuthError(error.message);
      else setAuthMessage("Confirmation email sent. Check your inbox and spam folder.");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Could not resend confirmation email.");
    }
  }

  async function signOut() {
    if (!supabase) return;
    try {
      const { error } = await supabase.auth.signOut();
      if (error) setAuthError(error.message);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Sign out failed.");
    }
  }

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
        reviews: [...current.reviews, { id: crypto.randomUUID(), wordId: studyWord.id, direction, rating, at: new Date().toISOString(), card: result.card }],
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
      ["account", user ? "Account" : "Sign in", UserRound],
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
        <div className="sidebar-foot">{user ? <><div>{user.email}</div><button className="account-link" onClick={signOut}><LogOut size={14}/> Sign out</button></> : <>Daily goal<br/><strong>5 new words</strong></>}</div>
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
          <header className="topbar"><h1>Hiragana practice</h1><span className="today">{progress.kana.filter((kana)=>kana.startsWith("h-")).length} of 46 studied</span></header>
          <div className="card"><div className="kana-grid">{hiragana.map((kana,index)=><button key={kana} onClick={()=>{setProgress((current)=>({...current,kana:[...new Set([...current.kana,hiraganaIds[index]])]}));speak(kana)}}>{kana}</button>)}</div></div>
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

        {view === "account" && <>
          <header className="topbar"><h1>Account</h1></header>
          <section className="card account-card">
            {accountLoading ? <p>Connecting to your account…</p> : user ? <>
              <h3>You’re signed in</h3>
              <p>{user.email}</p>
              <p>{cloudReady ? "Your learning progress is syncing with Supabase." : "Cloud progress is not currently available."}</p>
              <button className="primary" onClick={signOut}>Sign out</button>
            </> : <>
              <h3>{authMode === "signin" ? "Sign in to sync your progress" : "Create your account"}</h3>
              <p>Your progress will be saved to your private account and available across devices.</p>
              <form className="auth-form" onSubmit={submitAuth}>
                <label>Email<input type="email" autoComplete="email" required value={email} onChange={(event)=>setEmail(event.target.value)} /></label>
                <label>Password<input type="password" autoComplete={authMode === "signup" ? "new-password" : "current-password"} minLength={8} required value={password} onChange={(event)=>setPassword(event.target.value)} /></label>
                <button className="primary" type="submit">{authMode === "signin" ? "Sign in" : "Sign up"}</button>
              </form>
              <button className="text-button" onClick={()=>{setAuthMode(authMode === "signin" ? "signup" : "signin");setAuthError("");setAuthMessage("");}}>
                {authMode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
              </button>
            </>}
            {authError && <p className="auth-error" role="alert">{authError}</p>}
            {authMessage && <p className="auth-message" role="status">{authMessage}</p>}
            {canResendConfirmation && <button className="text-button" onClick={resendConfirmation}>Resend confirmation email</button>}
            {!supabase && <p className="auth-error">Supabase environment variables are missing.</p>}
          </section>
        </>}
      </main>
    </div>
  );
}
