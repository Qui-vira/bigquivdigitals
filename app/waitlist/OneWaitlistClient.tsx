"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { CopyBlock, Room } from "@/app/greatwork-waitlist/WaitlistClient";
import { Arrow } from "@/components/v3/Arrow";
import { channelTag } from "@/components/WaitlistForm";
import { SKILLS, WANTS, type Want } from "@/lib/waitlist-choices";
import "@/components/v3/pages/course.css";
import "@/components/v3/pages/waitlist.css";

type Props = { startsLabel: string; calendlyUrl: string; roomUrl: string | null };

/** `aimastery` first, so the API puts everyone on one Resend list. `-one` marks people who joined after the free offer closed. */
const SOURCE = "aimastery-one";

export function OneWaitlistClient(props: Props) {
  const [joined, setJoined] = useState<Want[] | null>(null);

  function onJoined(wants: Want[]) {
    setJoined(wants);
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "instant" });
      document.getElementById("one-joined")?.focus({ preventScroll: true });
    });
  }

  return (
    <div className="v3 v3-course v3-wl-page">
      {joined ? <Joined wants={joined} {...props} /> : <Join startsLabel={props.startsLabel} onJoined={onJoined} />}
    </div>
  );
}

function Join({ startsLabel, onJoined }: { startsLabel: string; onJoined: (wants: Want[]) => void }) {
  const [wants, setWants] = useState<Want[]>([]);
  const [skill, setSkill] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const email = useRef<HTMLInputElement>(null);
  const whatsapp = useRef<HTMLInputElement>(null);

  const toggle = (id: Want) => setWants((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!wants.length) return setError("Tick at least 1 thing you want.");
    if (wants.includes("skill") && !skill) return setError("Choose the skill you want to learn.");
    setSending(true);
    try {
      const r = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.current?.value ?? "",
          whatsapp: whatsapp.current?.value ?? "",
          wants,
          skill,
          source: SOURCE + channelTag(),
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok) return onJoined(wants);
      setError(data.error || "Could not save that. Try again in a moment.");
    } catch {
      setError("Could not reach the server. Try again in a moment.");
    }
    setSending(false);
  }

  return (
    <section className="v3-section v3-section--navy v3-grain v3-one" data-nav="navy" aria-labelledby="one-title">
      <div className="v3-wrap v3-one__grid">
        <div>
          <h1 id="one-title" className="v3-display v3-one__h">
            Learn it with me. <span className="mark">Or let me do it for you.</span>
          </h1>
          <p className="v3-one__p">
            I help everyday people earn more, and businesses grow, with technology. Tick what you want and you will hear
            from me first.
          </p>
          <p className="v3-one__p">
            <b>Classes start {startsLabel}.</b> There are 7 skills. Each class is 2 weeks, and you finish with real work you
            can show.
          </p>
        </div>

        <form onSubmit={onSubmit} onChange={() => setError("")} className="v3-one__form" noValidate>
          <fieldset>
            <legend>What do you want? Tick all that fit.</legend>
            {WANTS.map((w) => (
              <div key={w.id}>
                <label className="v3-one__tick">
                  <input type="checkbox" checked={wants.includes(w.id)} onChange={() => toggle(w.id)} />
                  <span>{w.label}</span>
                </label>
                {w.id === "skill" && wants.includes("skill") ? (
                  <select className="v3-input v3-one__skill" aria-label="Which skill?" value={skill} onChange={(e) => setSkill(e.target.value)}>
                    <option value="">Which skill?</option>
                    {SKILLS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>
            ))}
          </fieldset>
          <label className="v3-one__field">
            Your email
            <input ref={email} className="v3-input" type="email" name="email" autoComplete="email" inputMode="email" required />
          </label>
          <label className="v3-one__field">
            Your WhatsApp number (you can skip this)
            <input ref={whatsapp} className="v3-input" type="tel" name="tel" autoComplete="tel" />
          </label>
          {error ? (
            <p role="alert" className="v3-wl__msg">
              {error}
            </p>
          ) : null}
          <button type="submit" disabled={sending} className="v3-btn v3-wl__btn v3-one__btn">
            {sending ? "Adding you…" : "Join the list"}
          </button>
          <p className="v3-one__note">
            You will get 1 useful email every Sunday, and you hear first when something opens. You can leave whenever you
            want. <Link href="/privacy">Privacy</Link>
          </p>
        </form>
      </div>
    </section>
  );
}

function Joined({ wants, startsLabel, calendlyUrl, roomUrl }: Props & { wants: Want[] }) {
  const has = (...w: Want[]) => w.some((x) => wants.includes(x));
  return (
    <section className="v3-section v3-section--cloud v3-grain v3-wl-page__unlocked" data-nav="cloud" aria-labelledby="one-joined">
      <div className="v3-wrap v3-wl-page__narrow">
        <h1 id="one-joined" tabIndex={-1} className="v3-h2 v3-display v3-wl-page__unlocked-h">
          You are on the list.
        </h1>
        {has("skill", "all") ? (
          <p className="v3-lede">Classes start {startsLabel}. I will email you before I tell anybody else.</p>
        ) : null}
        {has("coaching") ? (
          <div className="v3-one__next">
            <h2 className="v3-h3">You want 1-on-1</h2>
            <p>The prices for every skill are on the classes page.</p>
            <Link href="/classes" className="v3-btn">
              See the 1-on-1 prices <Arrow />
            </Link>
          </div>
        ) : null}
        {has("hire") ? (
          <div className="v3-one__next">
            <h2 className="v3-h3">You want me to do it for your business</h2>
            <p>Book a call and tell me what you need. I will give you a price for the job.</p>
            <a href={calendlyUrl} className="v3-btn">
              Book a call <Arrow />
            </a>
          </div>
        ) : null}
        <div className="v3-one__next">
          <h2 className="v3-h3">A free gift while you wait</h2>
          <p>
            The Opportunity Map finds the 1 skill you should already be getting paid for. Copy it, paste it into ChatGPT or
            Claude, and answer the questions.
          </p>
        </div>
        <CopyBlock />
        {roomUrl ? <Room url={roomUrl} /> : null}
      </div>
    </section>
  );
}
