import { useEffect, useMemo, useRef, useState } from "react";
import type { WorkoutLog } from "./firebase";
import { chime } from "./sound";
import { cabinet, longDate, type CabinetItem, type Tier, type Trophy } from "./trophyRules";

const TIERS: Tier[] = ["platinum", "gold", "silver", "bronze"];
const TIER_NAME: Record<Tier, string> = { bronze: "Bronze", silver: "Silver", gold: "Gold", platinum: "Platinum" };

/** A coin with a milled edge. */
function Medal({ tier, icon }: { tier: Tier | "locked"; icon: string }) {
  const edge = Array.from({ length: 48 }, (_, index) => { const angle = (index / 48) * Math.PI * 2; const radius = index % 2 ? 44 : 48; return `${(50 + Math.cos(angle) * radius).toFixed(1)},${(50 + Math.sin(angle) * radius).toFixed(1)}`; }).join(" ");
  return <span className={`medal ${tier}`} aria-hidden="true"><svg viewBox="0 0 100 100"><polygon points={edge} /><circle cx="50" cy="50" r="35" /></svg><span>{icon}</span></span>;
}

/** Deals the trophies a workout just won, one card at a time. */
export function TrophyPopup({ trophies, onClose }: { trophies: Trophy[]; onClose: () => void }) {
  const [at, setAt] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const trophy = trophies[at]; const left = trophies.length - at - 1;
  useEffect(() => { chime(); navigator.vibrate?.([60, 50, 60, 50, 160]); button.current?.focus({ preventScroll: true }); }, [at]);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopImmediatePropagation(); onClose(); } };
    window.addEventListener("keydown", escape, true); return () => window.removeEventListener("keydown", escape, true);
  }, [onClose]);
  return <div className="trophy-popup" role="dialog" aria-modal="true" aria-label="Trophy earned">
    <div className={`trophy-card ${trophy.tier}`} key={trophy.id}>
      <p className="card-label">{TIER_NAME[trophy.tier]} trophy{trophies.length > 1 ? `, ${at + 1} of ${trophies.length}` : ""}</p>
      <Medal tier={trophy.tier} icon={trophy.icon} />
      <h2>{trophy.name}</h2>
      <p className="card-target">{trophy.about}</p>
      <button ref={button} className="main-action" onClick={() => (left ? setAt(at + 1) : onClose())}>{left ? "Next trophy" : "Collect"}</button>
    </div>
  </div>;
}

export function Trophies({ history }: { history: WorkoutLog[] }) {
  const items = useMemo(() => cabinet(history), [history]);
  const earned = items.filter((item) => item.earnedOn).sort((a, b) => b.earnedOn!.localeCompare(a.earnedOn!) || TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier));
  const locked = items.filter((item) => !item.earnedOn).sort((a, b) => Number(!!a.secret) - Number(!!b.secret) || b.have / b.goal - a.have / a.goal);
  const row = (item: CabinetItem) => { const hidden = item.secret && !item.earnedOn; return <li key={item.id} className={item.earnedOn ? "" : "locked"}>
    <Medal tier={item.earnedOn ? item.tier : "locked"} icon={hidden ? "?" : item.icon} />
    <div><b>{hidden ? "Secret trophy" : item.name}</b><p>{hidden ? "Keep training to find out." : item.about}</p>
      {item.earnedOn ? <small>{TIER_NAME[item.tier]}, {longDate(item.earnedOn)}</small> : item.goal > 1 && !hidden ? <div className="trophy-progress"><i><b style={{ width: `${Math.min(1, item.have / item.goal) * 100}%` }} /></i><small>{Math.round(item.have).toLocaleString()} of {item.goal.toLocaleString()}</small></div> : <small>{TIER_NAME[item.tier]}</small>}</div>
  </li>; };
  return <section className="content trophies-view">
    <div className="trophy-head"><h1>{earned.length} of {items.length} trophies</h1>
      <ul>{TIERS.map((tier) => <li key={tier}><Medal tier={tier} icon="" /><b>{earned.filter((item) => item.tier === tier).length}</b><span>{TIER_NAME[tier]}</span></li>)}</ul></div>
    {earned.length > 0 && <><div className="section-heading"><h2>Earned</h2></div><ul className="trophy-list">{earned.map(row)}</ul></>}
    <div className="section-heading"><h2>{earned.length ? "Closest first" : "Up for grabs"}</h2></div><ul className="trophy-list">{locked.map(row)}</ul>
  </section>;
}
