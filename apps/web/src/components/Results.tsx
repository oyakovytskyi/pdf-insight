import { useState } from "react";
import { type AnalysisResponse } from "../../../../packages/shared/schema";
import { safeFilename } from "../lib/file";
export function Results({ result }: { result: AnalysisResponse }) {
  const { data, warnings } = result;
  const [message, setMessage] = useState("");
  const json = JSON.stringify(data, null, 2);
  function download() {
    const url = URL.createObjectURL(
      new Blob([json], { type: "application/json;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = safeFilename(data.document.fileName);
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="results" aria-labelledby="result-title">
      <div className="section-label">04 / WYNIK ANALIZY</div>
      <div className="result-heading">
        <h2 id="result-title">{data.document.title ?? "Twój dokument"}</h2>
        <button className="primary" onClick={download}>
          Pobierz JSON ↗
        </button>
      </div>
      <p className="muted filename">{data.document.fileName}</p>
      <div className="metadata">
        <span>{data.document.type}</span>
        <span>{data.document.pages} stron</span>
        <span>Język: {data.document.language ?? "nieustalony"}</span>
        <span>Data: {data.document.date ?? "brak danych"}</span>
      </div>
      {warnings.map((w, i) => (
        <p key={i} className="warning">
          {w}
        </p>
      ))}
      <div className="result-grid">
        <article className="panel summary">
          <div className="section-label">PODSUMOWANIE</div>
          <p>{data.summary}</p>
        </article>
        <article className="panel">
          <h3>Kluczowe informacje</h3>
          <ul>
            {data.keyPoints.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
          {!data.keyPoints.length && <p>Brak danych.</p>}
        </article>
        <article className="panel">
          <h3>Organizacje</h3>
          <ul>
            {data.entities.organizations.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
          {!data.entities.organizations.length && <p>Brak danych.</p>}
          <h3>Osoby</h3>
          <ul>
            {data.entities.people.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
          {!data.entities.people.length && <p>Brak danych.</p>}
        </article>
        <article className="panel">
          <h3>Ważne daty</h3>
          {data.dates.map((p, i) => (
            <div className="fact" key={i}>
              <strong>{p.date}</strong>
              <p>{p.context}</p>
            </div>
          ))}
          {!data.dates.length && <p>Brak danych.</p>}
        </article>
        <article className="panel full">
          <h3>Kwoty</h3>
          <div className="amounts">
            {data.amounts.map((p, i) => (
              <div className="fact" key={i}>
                <strong>
                  {new Intl.NumberFormat("pl-PL", {
                    style: "currency",
                    currency: p.currency,
                  }).format(p.value)}
                </strong>
                <p>{p.context}</p>
              </div>
            ))}
          </div>
          {!data.amounts.length && <p>Brak danych.</p>}
        </article>
      </div>
      <div className="keywords">
        {data.keywords.map((p, i) => (
          <span key={i}>{p}</span>
        ))}
      </div>
      <details className="panel">
        <summary>Podgląd JSON</summary>
        <button
          onClick={() => {
            void navigator.clipboard.writeText(json).then(
              () => setMessage("Skopiowano JSON."),
              () => setMessage("Nie można skopiować. Użyj pobierania JSON."),
            );
          }}
        >
          Kopiuj JSON
        </button>
        <span role="status">{message}</span>
        <pre>{json}</pre>
      </details>
      <p className="muted">
        Wynik AI może zawierać błędy. Zweryfikuj istotne informacje w oryginale.
      </p>
    </section>
  );
}
