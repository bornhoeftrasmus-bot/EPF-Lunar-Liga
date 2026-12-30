import "./frister.css";

export const metadata = {
  title: "EPF · Lunar Liga frister",
  robots: { index: false, follow: false },
};

import { SOURCES, parseDeadlines, upcomingDeadlines, localClock, formatLabel, signupLinks } from "./deadlines.mjs";

// Render time-sensitive cutoffs on each request; cache public source fetches for 5 minutes.
export const revalidate = 0;
async function getDeadlines() {
  const results = await Promise.all(SOURCES.map(async source => {
    try {
      const response = await fetch(source.url, {
        next: { revalidate: 300 },
        headers: { "User-Agent": "EPF-Lunar-Frister/2.0" },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return null;
      return parseDeadlines(await response.text(), source);
    } catch { return null; }
  }));
  return results;
}
const MONTH_LABELS = ["JAN","FEB","MAR","APR","MAJ","JUN","JUL","AUG","SEP","OKT","NOV","DEC"];
function daysBetween(fromISO, toISO) {
  const [fy, fm, fd] = fromISO.split("-").map(Number);
  const [ty, tm, td] = toISO.split("-").map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000);
}

function dateParts(iso) {
  const [, month, day] = iso.split("-").map(Number);
  return { day, month, monthLabel: MONTH_LABELS[month - 1] };
}

function shortDate(iso) {
  const { day, monthLabel } = dateParts(iso);
  return `${day}. ${monthLabel}`;
}

function statusFor(days) {
  if (days === 0) return { tone: "urgent", label: "Frist i dag", sub: "Fristen er i dag" };
  if (days === 1) return { tone: "urgent", label: "Frist i morgen", sub: "Der er 1 dag til fristen" };
  if (days <= 7) return { tone: "soon", label: "Kommende frist", sub: `Der er ${days} dage til fristen` };
  return { tone: "normal", label: "Næste frist", sub: `Der er ${days} dage til fristen` };
}

export default async function FristerPage() {
  const sources = await getDeadlines();
  const now = new Date();
  const today = localClock(now).date;
  const partial = sources.some(source => !source);
  const upcoming = upcomingDeadlines(sources, now).slice(0, partial ? 2 : 3);
  if (!upcoming.length) {
    return (
      <main className="deadlineFrame">
        <section className="deadlineWidget emptyWidget">
          <div>
            <span className="eyebrow">LUNAR LIGA</span>
            <h1>Se de næste frister hos DPF</h1>
            <p>{partial ? "Fristoversigten kunne ikke bekræftes lige nu." : "Se den aktuelle sæson og de officielle datoer."}</p>
          </div>
          <div className="deadlineLinks">
            {SOURCES.map(source => <a key={source.key} className="allDatesButton" href={source.url} target="_blank" rel="noreferrer">{source.label} →</a>)}
          </div>
        </section>
      </main>
    );
  }
  const main = upcoming[0];
  const mainDate = dateParts(main.date);
  const status = statusFor(daysBetween(today, main.date));
  return (
    <main className="deadlineFrame">
      <section className="deadlineWidget">
        <header className="deadlineTopbar">
          <div className="deadlineTitleWrap"><div>
            <span className="eyebrow">LUNAR LIGA · {main.season.toUpperCase()}</span>
            <h1>Vigtige frister</h1>
          </div></div>
          <span className="season">{main.season}</span>
        </header>
        <div className={`deadlinePrimary ${status.tone}`}>
          <div className="deadlineDateCard"><strong>{mainDate.day}</strong><span>{mainDate.monthLabel}</span></div>
          <div className="deadlineMainCopy">
            <span className="deadlineStatus"><i />{status.label}</span>
            <h2>{main.title}{main.time ? ` kl. ${main.time.replace(":", ".")}` : ""}</h2>
            <span className="deadlineFormat">{formatLabel(main)}</span>
            <p>{status.sub}</p>
            {signupLinks(main).length > 0 && <div className="signupLinks">{signupLinks(main).map(link => <a key={link.label} href={link.url} target="_blank" rel="noreferrer">{link.label} →</a>)}</div>}
          </div>
        </div>
        {upcoming.length > 1 && <div className="deadlineNext">
          <div className="deadlineNextLabel">DEREFTER</div>
          {upcoming.slice(1).map(item => <div className="deadlineNextRow" key={`${item.season}-${item.date}-${item.title}-${item.formats.join()}`}>
            <strong className="deadlineNextDate">{shortDate(item.date)}</strong>
            <span>{item.title}{item.time && ` kl. ${item.time.replace(":", ".")}`}<small className="deadlineFormat">{formatLabel(item)}</small></span>
          </div>)}
        </div>}
        {partial && <small className="deadlineSourceWarning">Én af oversigterne kunne ikke bekræftes. Se DPF.</small>}
        <footer className="deadlineFooter">
          <span>{partial ? "En af fristoversigterne kunne ikke bekræftes" : "Opdateres automatisk fra Dansk Padel Forbund"}</span>
          <div className="deadlineLinks">{SOURCES.map(source => <a href={source.url} key={source.key} target="_blank" rel="noreferrer">{source.key === '4p' ? 'DPF: 4P' : 'DPF: Ligaen'} <b>→</b></a>)}</div>
        </footer>
      </section>
    </main>
  );
}
