import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { WorkoutLog } from "./firebase";
import { chime } from "./sound";
import { cabinet, fullDate, longDate, sessionName, TROPHIES, type CabinetItem, type Tier, type Trophy } from "./trophyRules";

const TIERS: Tier[] = ["platinum", "gold", "silver", "bronze"];
const TIER_NAME: Record<Tier, string> = { bronze: "Bronze", silver: "Silver", gold: "Gold", platinum: "Platinum" };

/** A coin with a milled edge. */
function Medal({ tier, icon }: { tier: Tier | "locked"; icon: string }) {
  const edge = Array.from({ length: 48 }, (_, index) => { const angle = (index / 48) * Math.PI * 2; const radius = index % 2 ? 44 : 48; return `${(50 + Math.cos(angle) * radius).toFixed(1)},${(50 + Math.sin(angle) * radius).toFixed(1)}`; }).join(" ");
  return <span className={`medal ${tier}`} aria-hidden="true"><svg viewBox="0 0 100 100"><polygon points={edge} /><circle cx="50" cy="50" r="35" /></svg><span>{icon}</span></span>;
}

/** Escape closes it, and nothing behind it hears the key. */
function useEscape(onClose: () => void) {
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopImmediatePropagation(); onClose(); } };
    window.addEventListener("keydown", escape, true); return () => window.removeEventListener("keydown", escape, true);
  }, [onClose]);
}

/** Deals the trophies a workout just won, one card at a time. The last card says what to chase next. */
export function TrophyPopup({ trophies, revealed, onClose }: { trophies: Trophy[]; revealed: Trophy[]; onClose: () => void }) {
  const [at, setAt] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const trophy = trophies[at]; const left = trophies.length - at - 1;
  useEffect(() => { chime(); navigator.vibrate?.([60, 50, 60, 50, 160]); button.current?.focus({ preventScroll: true }); }, [at]);
  useEscape(onClose);
  return <div className="trophy-popup" role="dialog" aria-modal="true" aria-label="Trophy earned">
    <div className={`trophy-card ${trophy.tier}`} key={trophy.id}>
      <p className="card-label">{TIER_NAME[trophy.tier]} trophy{trophies.length > 1 ? `, ${at + 1} of ${trophies.length}` : ""}</p>
      <Medal tier={trophy.tier} icon={trophy.icon} />
      <h2>{trophy.name}</h2>
      <p className="card-target">{trophy.about}</p>
      {!left && revealed.length > 0 && <p className="revealed">Now showing: {revealed.slice(0, 2).map((item) => item.name).join(", ")}{revealed.length > 2 ? ` and ${revealed.length - 2} more` : ""}</p>}
      <button ref={button} className="main-action" onClick={() => (left ? setAt(at + 1) : onClose())}>{left ? "Next trophy" : "Collect"}</button>
    </div>
  </div>;
}

function Bar({ item }: { item: CabinetItem }) {
  return <span className="trophy-progress"><i><b style={{ width: `${Math.min(1, item.have / item.goal) * 100}%` }} /></i><small>{Math.floor(item.have).toLocaleString()} of {item.goal.toLocaleString()}{item.unit === "%" ? "%" : ` ${item.unit}`}</small></span>;
}

/** One trophy up close: what it is for, and the workout that won it or how far along it is. */
function TrophyDetail({ item, onClose, onOpen }: { item: CabinetItem; onClose: () => void; onOpen: (date: string, session: string) => void }) {
  const close = useRef<HTMLButtonElement>(null); const { won } = item;
  useEffect(() => { const from = document.activeElement; close.current?.focus({ preventScroll: true }); return () => { if (from instanceof HTMLElement) from.focus({ preventScroll: true }); }; }, []);
  useEscape(onClose);
  return <div className="trophy-popup" role="dialog" aria-modal="true" aria-label={item.name}>
    <button className="trophy-backdrop" tabIndex={-1} aria-hidden="true" onClick={onClose} />
    <div className={`trophy-card detail ${won ? item.tier : "paper"}`}>
      <Medal tier={won ? item.tier : "locked"} icon={item.icon} />
      <div className="detail-title"><p className="card-label">{TIER_NAME[item.tier]} trophy{won ? "" : ", not won yet"}</p><h2>{item.name}</h2><p className="card-target">{item.about}</p></div>
      {won ? <dl><div><dt>Won on</dt><dd>{fullDate(won.date)}</dd></div><div><dt>Workout</dt><dd>{sessionName(won.session)} day</dd></div>{won.proof && <div><dt>How</dt><dd>{won.proof}</dd></div>}</dl> : item.goal > 1 && <Bar item={item} />}
      <div className="card-actions">{won && <button className="round wide" onClick={() => onOpen(won.date, won.session)}>See workout</button>}<button ref={close} className="main-action" onClick={onClose}>Close</button></div>
    </div>
  </div>;
}

export function Trophies({ history, onOpen }: { history: WorkoutLog[]; onOpen: (date: string, session: string) => void }) {
  const { won, next, hidden } = useMemo(() => cabinet(history), [history]);
  const [open, setOpen] = useState<string | null>(null);
  const closeDetail = useCallback(() => setOpen(null), []);
  const newest = [...won].sort((a, b) => b.won!.date.localeCompare(a.won!.date) || TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier));
  const closest = [...next].sort((a, b) => b.have / b.goal - a.have / a.goal);
  const shown = [...won, ...next].find((item) => item.id === open);
  const row = (item: CabinetItem) => <li key={item.id} className={item.won ? "" : "locked"}><button onClick={() => setOpen(item.id)}>
    <Medal tier={item.won ? item.tier : "locked"} icon={item.icon} />
    <span className="trophy-text"><b>{item.name}</b><span className="about">{item.about}</span>{item.won ? <small>{TIER_NAME[item.tier]}, {longDate(item.won.date)}</small> : item.goal > 1 ? <Bar item={item} /> : <small>{TIER_NAME[item.tier]}</small>}</span>
  </button></li>;
  return <section className="content trophies-view">
    {shown && <TrophyDetail item={shown} onClose={closeDetail} onOpen={onOpen} />}
    <div className="trophy-head"><h1>{won.length} of {TROPHIES.length} trophies</h1>
      <ul>{TIERS.map((tier) => <li key={tier}><Medal tier={tier} icon="" /><b>{won.filter((item) => item.tier === tier).length}</b><span>{TIER_NAME[tier]}</span></li>)}</ul></div>
    {closest.length > 0 && <><div className="section-heading"><h2>Chase these</h2></div><ul className="trophy-list">{closest.map(row)}</ul></>}
    {hidden > 0 && <div className="face-down"><span aria-hidden="true"><i /><i /><i /></span><p><b>{hidden} more face down</b>Win trophies to turn more over. Some stay secret until you win them.</p></div>}
    {won.length > 0 && <><div className="section-heading"><h2>Won</h2></div><ul className="trophy-list">{newest.map(row)}</ul></>}
  </section>;
}
