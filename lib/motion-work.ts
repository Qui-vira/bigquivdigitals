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
    name: "Motion graphics and logo animation",
    items: [
      {
        file: "claude-motion-reel",
        title: "Claude motion reel",
        client: "My own reel, built with Claude",
        line: "Squash and stretch, shape rhythm, animated charts and easing curves. Every keyframe and the music written in code.",
        runtime: "0:15",
        aspect: "wide",
      },
      {
        file: "peaceway-logo",
        title: "Peaceway logo animation",
        client: "Peaceway Pharmacy, my father's pharmacy",
        line: "The mark builds piece by piece, then the wordmark writes itself on.",
        runtime: "0:07",
        aspect: "wide",
      },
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
  {
    name: "Product animation",
    items: [
      {
        file: "hp-printer",
        title: "HP LaserJet product film",
        client: "HP. Unofficial spec ad, not commissioned.",
        line: "Product shots, a live map and kinetic type, every effect built in code.",
        runtime: "0:45",
        aspect: "vertical",
      },
      {
        file: "highlander",
        title: "Toyota Highlander listing",
        client: "My own car, listed for sale",
        line: "The car cut out of the footage, each angle named, the specs landing on animated cards.",
        runtime: "0:25",
        aspect: "vertical",
      },
    ],
  },
  {
    name: "Motion graphics on real footage",
    items: [
      {
        file: "elyon",
        title: "Elyon DEX reel",
        client: "Elyon DEX, paid partnership",
        line: "Animated type, a comment box and checklist cards over my take.",
        runtime: "1:25",
        aspect: "vertical",
      },
      {
        file: "day12-offer",
        title: "UGC Day 12: my offer",
        client: "My own reel",
        line: "Kinetic captions, checklist cards, a before-and-after slider and easing curves over my take.",
        runtime: "0:52",
        aspect: "vertical",
      },
      {
        file: "first-ai-paid",
        title: "The first time AI paid me",
        client: "My own reel",
        line: "Paper-cut cards, stickers, a tweet card and numbers that land on the beat.",
        runtime: "2:35",
        aspect: "vertical",
      },
      {
        file: "deslop",
        title: "Editing with Claude, step by step",
        client: "My own reel",
        line: "Kinetic type that bends around me, with screen cards for every step.",
        runtime: "2:19",
        aspect: "vertical",
      },
    ],
  },
];
