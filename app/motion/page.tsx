import type { Metadata } from "next";
import { Arrow } from "@/components/v3/Arrow";
import { MotionTile } from "@/components/v3/fx/MotionTile";
import { MOTION_GROUPS } from "@/lib/motion-work";
import "@/components/v3/pages/motion.css";

/**
 * /motion — motion design only. Built 4 Dec 2026 so motion design pitches (the
 * Opportunity Agent's `ophir_service_links.motion_design`) link one page of
 * motion proof, never mixed with UGC or AI films. The list and its sources are
 * in lib/motion-work.ts.
 *
 * ⚠ NO PRICES ON THIS PAGE. Spec work stays labelled unofficial.
 * Only the hero reel autoplays (muted); every other tile loads on tap.
 */

const DESCRIPTION =
  "Motion design by Big Quiv: animated type, logo and product animation, and motion graphics over real footage. Tap any video to play it with sound.";

export const metadata: Metadata = {
  title: "Motion Design | BigQuiv Digitals",
  description: DESCRIPTION,
  alternates: { canonical: "/motion" },
  openGraph: {
    title: "Motion Design | BigQuiv Digitals",
    description: DESCRIPTION,
    url: "/motion",
    images: [{ url: "/proof/motion/claude-motion-reel.jpg", alt: "Claude motion reel by Big Quiv" }],
  },
};

const EMAIL = "contact@bigquivdigitals.com";
const WHATSAPP = "https://wa.me/2347065092434";

const HERO = MOTION_GROUPS[0].items[0];

export default function MotionPage() {
  return (
    <div className="v3 v3-motion">
      <section className="v3-section v3-section--navy v3-grain v3-motion-hero" data-nav="navy" aria-labelledby="motion-title">
        <div className="v3-wrap v3-motion-hero__grid">
          <div>
            <p className="v3-label v3-motion-hero__label">Motion design portfolio</p>
            <h1 id="motion-title" className="v3-display v3-motion-hero__h">
              Motion <span className="mark">design</span>
            </h1>
            <p className="v3-motion-hero__line">
              Animated type, logo and product animation, and motion graphics over real footage. I design and animate every
              piece myself.
            </p>
            <div className="v3-motion-hero__actions">
              <a href={`mailto:${EMAIL}`} className="v3-btn v3-btn--lg">
                Email me <Arrow />
              </a>
              <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="v3-link">
                WhatsApp me
              </a>
            </div>
          </div>
          <figure className="v3-motion-hero__reel">
            <MotionTile file={HERO.file} title={HERO.title} runtime={HERO.runtime} aspect={HERO.aspect} autoPlay priority />
            <figcaption>
              {HERO.title}. {HERO.client}
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="v3-section v3-section--paper" data-nav="cloud" aria-labelledby="motion-work">
        <div className="v3-wrap">
          <h2 id="motion-work" className="v3-h2 v3-display">
            Tap any video to play it.
          </h2>
          {MOTION_GROUPS.map((g, gi) => (
            <section key={g.name} className="v3-motion-group" aria-labelledby={`mg-${gi}`}>
              <h3 id={`mg-${gi}`} className="v3-motion-group__h">
                {g.name}
              </h3>
              <ul className={`v3-motion-grid v3-motion-grid--${g.items[0].aspect}`}>
                {g.items.map((p) => (
                  <li key={p.file}>
                    <figure>
                      <MotionTile file={p.file} title={p.title} runtime={p.runtime} aspect={p.aspect} />
                      <figcaption>
                        <h4>{p.title}</h4>
                        <p className="v3-motion-client">{p.client}</p>
                        <p>{p.line}</p>
                      </figcaption>
                    </figure>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>

      <section className="v3-section v3-section--navy v3-grain" data-nav="navy" aria-labelledby="motion-contact">
        <div className="v3-wrap v3-motion-close">
          <h2 id="motion-contact" className="v3-display v3-motion-close__h">
            Want your product <span className="mark">moving?</span>
          </h2>
          <div className="v3-motion-hero__actions">
            <a href={`mailto:${EMAIL}`} className="v3-btn v3-btn--lg">
              Email me <Arrow />
            </a>
            <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="v3-link">
              WhatsApp me
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
