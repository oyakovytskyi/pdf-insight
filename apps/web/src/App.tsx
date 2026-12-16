import { useEffect, useRef, useState } from "react";
import {
  type AnalysisRequest,
  type AnalysisResponse,
} from "../../../packages/shared/schema";
import { validateFile } from "./lib/file";
import {
  addHistory,
  clearHistory,
  readHistory,
  writeHistory,
  type HistoryEntry,
} from "./lib/history";
import { requestAnalysis } from "./api/analyze";
import { Results } from "./components/Results";
type Stage =
  | "empty"
  | "validating"
  | "ready"
  | "extracting"
  | "review"
  | "analyzing"
  | "success"
  | "error";
export function App() {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("empty");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [ocr, setOcr] = useState(true);
  const [save, setSave] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>(readHistory);
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const [pending, setPending] = useState<AnalysisRequest | null>(null);
  const [drag, setDrag] = useState(false);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const active = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const picker = useRef<HTMLInputElement>(null);
  const started = useRef(0);
  useEffect(
    () => () => {
      active.current?.abort();
    },
    [],
  );
  const busy = ["validating", "extracting", "analyzing"].includes(stage);
  function cancel() {
    generation.current++;
    active.current?.abort();
    setStage(file ? "ready" : "empty");
    setStatus("Przerwano. Możesz spróbować ponownie.");
    setPending(null);
  }
  async function choose(next: File | undefined) {
    if (!next) return;
    active.current?.abort();
    const id = ++generation.current;
    setStage("validating");
    setError("");
    setResult(null);
    setPending(null);
    setElapsed(null);
    setStatus("Sprawdzanie pliku…");
    try {
      await validateFile(next);
      if (id !== generation.current) return;
      setFile(next);
      setStage("ready");
      setStatus("Plik gotowy do analizy.");
    } catch (e) {
      if (id !== generation.current) return;
      setFile(null);
      setStage("error");
      setError(e instanceof Error ? e.message : "Nie można odczytać pliku.");
    }
  }
  async function submit(
    input: AnalysisRequest,
    controller: AbortController,
    id: number,
  ) {
    setStage("analyzing");
    setStatus("Analiza AI · porządkowanie informacji…");
    const response = await requestAnalysis(input, controller.signal);
    if (id !== generation.current) return;
    setResult(response);
    setElapsed(Math.round((performance.now() - started.current) / 100) / 10);
    setStage("success");
    setStatus("Analiza zakończona.");
    setPending(null);
    if (save) {
      try {
        setHistory(addHistory(response, history));
      } catch {
        setStatus(
          "Wynik gotowy. Nie udało się zapisać historii w tej przeglądarce.",
        );
      }
    }
  }
  function failed(e: unknown, id: number) {
    if (id !== generation.current) return;
    setStage("error");
    setError(
      e instanceof Error && e.name === "TimeoutError"
        ? "Przekroczono czas oczekiwania. Spróbuj ponownie."
        : e instanceof TypeError
          ? "Nie można połączyć się z usługą. Sprawdź połączenie i spróbuj ponownie."
          : e instanceof Error
            ? e.message
            : "Nie udało się przeanalizować dokumentu.",
    );
    setStatus("");
  }
  async function run() {
    if (!file) return;
    const id = ++generation.current;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    started.current = performance.now();
    setError("");
    setResult(null);
    setPending(null);
    setStage("extracting");
    setStatus("Odczyt tekstu…");
    try {
      const { extractPdf } = await import("./lib/pdf");
      const input = await extractPdf(
        file,
        controller.signal,
        (m) => {
          if (id === generation.current) setStatus(m);
        },
        ocr,
      );
      if (id !== generation.current) return;
      if (input.pages.some((p) => p.source === "unread")) {
        setPending(input);
        setStage("review");
        setStatus("Nie wszystkie strony zostały odczytane.");
        return;
      }
      await submit(input, controller, id);
    } catch (e) {
      failed(e, id);
    }
  }
  function removeHistory(id?: string) {
    try {
      if (id) {
        const next = history.filter((h) => h.id !== id);
        writeHistory(next);
        setHistory(next);
      } else {
        clearHistory();
        setHistory([]);
      }
    } catch {
      setStatus(
        "Nie udało się zmienić historii. Sprawdź ustawienia pamięci przeglądarki.",
      );
    }
  }
  const step =
    stage === "success"
      ? 3
      : stage === "analyzing"
        ? 2
        : stage === "extracting" || stage === "review"
          ? 1
          : 0;
  return (
    <>
      <header className="topbar">
        <a className="brand" href="#main">
          <span className="brand-symbol">↗</span>PDF INSIGHT
          <span className="brand-caption">DOCUMENT INTELLIGENCE</span>
        </a>
        <span className="top-label">PDF → WIEDZA</span>
      </header>
      <main id="main">
        <section className="hero">
          <div className="section-label">MNIEJ CZYTANIA. WIĘCEJ KONKRETÓW.</div>
          <h1>
            Twój dokument.
            <br />
            <span>Jasny obraz.</span>
          </h1>
          <p>
            Wgraj PDF. Otrzymaj krótkie podsumowanie,
            <br className="desktop" /> kluczowe informacje i uporządkowane dane.
          </p>
          <span className="hero-number" aria-hidden="true">
            01
          </span>
        </section>
        <ol className="workflow" aria-label="Etapy analizy">
          {["Wgranie PDF", "Odczyt tekstu", "Analiza AI", "Wynik"].map(
            (label, i) => (
              <li
                className={i === step ? "current" : i < step ? "done" : ""}
                key={label}
                aria-current={i === step ? "step" : undefined}
              >
                <span>0{i + 1}</span>
                <strong>{label}</strong>
                <span aria-hidden="true">{i < step ? "✓" : "↗"}</span>
              </li>
            ),
          )}
        </ol>
        <section className="workspace" aria-labelledby="upload-title">
          <div className="upload-panel">
            <div className="panel-heading">
              <h2 id="upload-title">Zacznij od dokumentu</h2>
              <span className="micro">01 / UPLOAD</span>
            </div>
            <div
              className={`dropzone ${drag ? "drag" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                if (!busy) setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                if (!busy) {
                  if (e.dataTransfer.files.length > 1) {
                    setError("Wybierz jeden dokument naraz.");
                    return;
                  }
                  void choose(e.dataTransfer.files[0]);
                }
              }}
            >
              <div className="file-icon" aria-hidden="true">
                PDF<span>↥</span>
              </div>
              <h3>{file ? file.name : "Przeciągnij tutaj swój PDF"}</h3>
              <p>
                {file
                  ? `${(file.size / 1024 / 1024).toFixed(2)} MB · gotowy do odczytu`
                  : "lub wybierz dokument z urządzenia"}
              </p>
              <input
                ref={picker}
                type="file"
                accept=".pdf,application/pdf"
                aria-label="Wybierz plik PDF"
                disabled={busy}
                onChange={(e) => {
                  void choose(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <button disabled={busy} onClick={() => picker.current?.click()}>
                {file ? "Zmień dokument" : "Wybierz plik"}{" "}
                <span aria-hidden="true">＋</span>
              </button>
              <span className="micro">
                TYLKO PDF · MAKS. 10 MB · DO 100 STRON
              </span>
            </div>
            <div className="options">
              <label>
                <input
                  type="checkbox"
                  checked={ocr}
                  disabled={busy}
                  onChange={(e) => setOcr(e.target.checked)}
                />{" "}
                Rozpoznawaj skany (OCR, polski i angielski)
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={save}
                  disabled={busy}
                  onChange={(e) => setSave(e.target.checked)}
                />{" "}
                Zapisz wynik lokalnie w historii na tym urządzeniu
              </label>
            </div>
            <div className="actions">
              <button
                className="primary analyze"
                disabled={!file || busy || stage === "review"}
                onClick={() => void run()}
              >
                {stage === "error"
                  ? "Spróbuj ponownie"
                  : stage === "success"
                    ? "Analizuj ponownie"
                    : "Analizuj dokument"}{" "}
                <span aria-hidden="true">↗</span>
              </button>
              {busy && <button onClick={cancel}>Anuluj</button>}
            </div>
            <p
              role="status"
              aria-live="polite"
              className={`status ${busy ? "loading" : ""}`}
            >
              {status}
              {stage === "success" && elapsed !== null
                ? ` Czas: ${elapsed} s.`
                : ""}
            </p>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            {stage === "review" && pending && (
              <div className="warning">
                <strong>Analiza będzie niepełna.</strong>
                <p>
                  Nie odczytano stron:{" "}
                  {pending.pages
                    .filter((p) => p.source === "unread")
                    .map((p) => p.page)
                    .join(", ")}
                  . Mogą zawierać kwoty, aneksy lub inne ważne informacje.
                </p>
                <button
                  onClick={() => {
                    const controller = active.current;
                    if (controller) {
                      const id = generation.current;
                      void submit(pending, controller, id).catch((e) =>
                        failed(e, id),
                      );
                    }
                  }}
                >
                  Analizuj tylko odczytane strony
                </button>
                <button onClick={cancel}>Wróć</button>
              </div>
            )}
          </div>
          <aside className="context-panel">
            <span className="section-label">OD TREŚCI DO DANYCH</span>
            <h2>
              To, co ważne.
              <br />W jednym miejscu.
            </h2>
            <div className="benefit">
              <span>01</span>
              <div>
                <h3>Podsumowanie</h3>
                <p>3–5 zdań w języku dokumentu.</p>
              </div>
            </div>
            <div className="benefit">
              <span>02</span>
              <div>
                <h3>Kluczowe informacje</h3>
                <p>Organizacje, osoby, kwoty i daty.</p>
              </div>
            </div>
            <div className="benefit">
              <span>03</span>
              <div>
                <h3>Gotowy plik JSON</h3>
                <p>Sprawdź strukturę. Pobierz i wykorzystaj.</p>
              </div>
            </div>
            <div className="privacy">
              <span aria-hidden="true">↗</span>
              <h3>Twoje dane, świadoma decyzja</h3>
              <p>
                PDF odczytujemy w przeglądarce. Wyodrębniony tekst wysyłamy do
                naszego API i zewnętrznej usługi Cloudflare Workers AI. Nie
                zapisujemy dokumentów na serwerze. Historia jest opcjonalna i
                zawiera tylko wyniki.
              </p>
              <p>
                OCR rozpoznaje do 5 stron i może wydłużyć analizę. Dokumenty do
                40 000 znaków.
              </p>
            </div>
          </aside>
        </section>
        {result && <Results result={result} />}
        <section className="history">
          <div className="panel-heading">
            <h2>
              Historia analiz <span className="muted">/ {history.length}</span>
            </h2>
            {history.length > 0 && (
              <button onClick={() => removeHistory()}>Wyczyść historię</button>
            )}
          </div>
          {!history.length ? (
            <p className="muted">
              Historia jest pusta. Zapisuj wyniki tylko wtedy, gdy chcesz
              zachować je na tym urządzeniu.
            </p>
          ) : (
            history.map((h) => (
              <div className="history-row" key={h.id}>
                <button
                  disabled={busy}
                  onClick={() => {
                    setResult(h.result);
                    setStage("success");
                    setStatus("Otworzono zapisany wynik.");
                    setElapsed(null);
                  }}
                >
                  {h.result.data.document.fileName}
                  <span>{new Date(h.savedAt).toLocaleString("pl-PL")}</span>
                </button>
                <button
                  aria-label={`Usuń ${h.result.data.document.fileName}`}
                  onClick={() => removeHistory(h.id)}
                >
                  Usuń
                </button>
              </div>
            ))
          )}
        </section>
      </main>
      <footer>
        <span>PDF INSIGHT / DOKUMENTY POD KONTROLĄ</span>
        <span>Tekst → analiza → dane</span>
      </footer>
    </>
  );
}
