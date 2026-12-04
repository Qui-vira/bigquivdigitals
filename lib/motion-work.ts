/**
 * The motion design page (/motion), one list. Built 4 Dec 2026 so cold pitches
 * for motion design link one page of motion proof only (the owner was angry
 * that motion proof was mixed with other work in pitches).
 *
 * Only motion design goes here: animated type, logo and product animation,
 * motion graphics. Plain talking heads and AI films stay on /ugc and /portfolio.
 * Every piece was picked by checking frames of the final, not by its name.
 *
 * Sources (do not guess these):
 *  - Claude Motion Reel, UGC Day 12 Offer, UGC Day 13 HP Printer, Elyon - 2000 UGC Deal:
 *    gdrive:D-DRIVE-BACKUP/01 READY TO POST/ (notes in its READ ME.txt)
 *  - Peaceway logo: gdrive:D-DRIVE-BACKUP/10 CLIENTS/Peaceway/website-assets/peaceway animation.mp4
 *  - Peaceway Online film and "First time AI paid me":
 *    ContentBrain/30-DAY-CONTENT-SYSTEM/videos/day-02-*\/FINAL
 *  - De-slop reel: ContentBrain/30-DAY-CONTENT-SYSTEM/videos/trend-03dec-deslop/FINAL
 *  - Highlander listing: ContentBrain/motion-reconstruct/highlander-sale/FINAL (his own car)
 *
 * Clips: 1080 px tall, H.264 CRF 14 (maxrate 10M), AAC, faststart, in the Vercel
 * Blob store under proof/motion/. Posters: public/proof/motion/<file>.jpg.
 * Adding one: encode the same way, `vercel blob put <file> --pathname proof/motion/<file>.mp4`,
 * a poster frame at 540 px wide, then one entry below.
 *
 * ⚠ OWNER RULES, 4 Dec 2026 (two corrections, relayed by the Ophir Agency session):
 *  - Motion design only: no UGC labels, no AI video films, no automation.
 *  - NO PIECE MAY OPEN ON HIS FACE. The HP Printer clip starts at 5.0 s of the
 *    final, after his selfie intro and its "POV: your UGC..." caption.
 *  - Not motion design (his ruling): Opus Motion Tutorial, Bullet Time Bybit,
 *    Show Dont Prompt, Claude Motion Reel, UGC Day 15 PayPal robot (also opens
 *    on his face), the Peaceway website section animations.
 *  - Out because they open on his face: the Peaceway Day 2 9:16 reel (use the
 *    16:9 Peaceway Online film instead) and the uncut HP Printer reel.
 *  - Anything else goes up only at the HP Printer standard and after he confirms
 *    it. Encoded and waiting in Blob, NOT shown: highlander, elyon, day12-offer,
 *    first-ai-paid, deslop, peaceway-logo (all but peaceway-logo open on his face
 *    or are his talking head).
 *
 * ⚠ Claims: spec work for a brand that did not hire him says "Unofficial" in
 * `client`, as /portfolio does. Elyon DEX is a paid partnership: never state the
 * amount here. Peaceway is his father's pharmacy.
 */

export type MotionPiece = {
  /** clip and poster name, without extension */
  file: string;
  title: string;
  client: string;
  /** one line: what was animated */
  line: string;
  runtime: string;
  aspect: "vertical" | "wide";
};

export type MotionGroup = { name: string; items: MotionPiece[] };

export const MOTION_GROUPS: MotionGroup[] = [
  {
    name: "Product animation",
    items: [
      {
        file: "hp-printer",
        title: "HP LaserJet product film",
        client: "HP. Unofficial spec ad, not commissioned.",
        line: "Product shots, a live map and kinetic type, every effect built in code.",
        runtime: "0:40",
        aspect: "vertical",
      },
    ],
  },
  {
    name: "Animated brand explainer",
    items: [
      {
        file: "peaceway-online",
        title: "Peaceway Online explainer",
        client: "Peaceway Online, the pharmacy site I built",
        line: "Animated product screens, an isometric pharmacy and the delivery steps, scene by scene.",
        runtime: "0:50",
        aspect: "wide",
      },
    ],
  },
];
