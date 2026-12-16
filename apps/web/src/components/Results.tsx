import { useLanguage } from "../lib/language";
import { useState } from "react";
import { type AnalysisResponse } from "../../../../packages/shared/schema";
import { safeFilename } from "../lib/file";
export function Results({ result }: { result: AnalysisResponse }) {
  const { t, language, locale } = useLanguage();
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
      <div className="section-label">{t("04 / WYNIK ANALIZY")}</div>
      <div className="result-heading">
        <h2 id="result-title">{data.document.title ?? t("Twój dokument")}</h2>
        <button className="primary" onClick={download}>
          {t("Pobierz JSON ↗")}
        </button>
      </div>
      <p className="muted filename">{data.document.fileName}</p>
      <div className="metadata">
        <span>
          {language === "en"
            ? {
                faktura: "invoice",
                umowa: "contract",
                oferta: "offer",
                raport: "report",
                inne: "other",
              }[data.document.type]
            : data.document.type}
        </span>
        <span>
          {data.document.pages} {language === "pl" ? "stron" : "pages"}
        </span>
        <span>
          {t("Język:")} {data.document.language ?? t("nieustalony")}
        </span>
        <span>
          {t("Data:")} {data.document.date ?? t("brak danych")}
        </span>
      </div>
      {warnings.map((w, i) => (
        <p key={i} className="warning">
          {t(w)}
        </p>
      ))}
      <div className="result-grid">
        <article className="panel summary">
          <div className="section-label">{t("PODSUMOWANIE")}</div>
          <p>{data.summary}</p>
        </article>
        <article className="panel">
          <h3>{t("Kluczowe informacje")}</h3>
          <ul>
            {data.keyPoints.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
          {!data.keyPoints.length && <p>{t("Brak danych.")}</p>}
        </article>
        <article className="panel">
          <h3>{t("Organizacje")}</h3>
          <ul>
            {data.entities.organizations.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
          {!data.entities.organizations.length && <p>{t("Brak danych.")}</p>}
          <h3>{t("Osoby")}</h3>
          <ul>
            {data.entities.people.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
          {!data.entities.people.length && <p>{t("Brak danych.")}</p>}
        </article>
        <article className="panel">
          <h3>{t("Ważne daty")}</h3>
          {data.dates.map((p, i) => (
            <div className="fact" key={i}>
              <strong>{p.date}</strong>
              <p>{p.context}</p>
            </div>
          ))}
          {!data.dates.length && <p>{t("Brak danych.")}</p>}
        </article>
        <article className="panel full">
          <h3>{t("Kwoty")}</h3>
          <div className="amounts">
            {data.amounts.map((p, i) => (
              <div className="fact" key={i}>
                <strong>
                  {new Intl.NumberFormat(locale, {
                    style: "currency",
                    currency: p.currency,
                  }).format(p.value)}
                </strong>
                <p>{p.context}</p>
              </div>
            ))}
          </div>
          {!data.amounts.length && <p>{t("Brak danych.")}</p>}
        </article>
      </div>
      <div className="keywords">
        {data.keywords.map((p, i) => (
          <span key={i}>{p}</span>
        ))}
      </div>
      <details className="panel">
        <summary>{t("Podgląd JSON")}</summary>
        <button
          onClick={() => {
            void navigator.clipboard.writeText(json).then(
              () => setMessage("Skopiowano JSON."),
              () => setMessage("Nie można skopiować. Użyj pobierania JSON."),
            );
          }}
        >
          {t("Kopiuj JSON")}
        </button>
        <span role="status">{t(message)}</span>
        <pre>{json}</pre>
      </details>
      <p className="muted">
        {t(
          "Wynik AI może zawierać błędy. Zweryfikuj istotne informacje w oryginale.",
        )}
      </p>
    </section>
  );
}
