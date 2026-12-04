"use client";

import Image from "next/image";
import { useState } from "react";
import { VIDEO_BASE } from "@/components/ProofFilm";

/**
 * One motion piece in its own shape (9:16 or 16:9, never cropped). Same play
 * rules as PhoneMockup: `autoPlay` is muted and looping and is for ONE video per
 * page; every other tile mounts no <video> until tapped, then plays with sound.
 * Without NEXT_PUBLIC_PROOF_VIDEO_BASE it shows the poster only.
 */
export function MotionTile({
  file,
  title,
  runtime,
  aspect,
  autoPlay = false,
  priority = false,
}: {
  file: string;
  title: string;
  runtime: string;
  aspect: "vertical" | "wide";
  autoPlay?: boolean;
  priority?: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const src = VIDEO_BASE ? `${VIDEO_BASE}/motion/${file}.mp4` : null;
  const poster = `/proof/motion/${file}.jpg`;

  let screen: React.ReactNode;
  if (src && (autoPlay || playing)) {
    screen = (
      <video
        src={src}
        poster={poster}
        autoPlay
        muted={autoPlay}
        loop={autoPlay}
        playsInline
        controls
        preload="auto"
        aria-label={autoPlay ? `${title}, playing muted` : title}
        className="v3-mtile__media"
      />
    );
  } else {
    const still = (
      <>
        <Image src={poster} alt={title} fill priority={priority} sizes="(max-width: 640px) 90vw, 560px" className="v3-mtile__media" />
        <span className="v3-mtile__play" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M8 5.5v13l11-6.5z" />
          </svg>
        </span>
        <span className="v3-mtile__time">{runtime}</span>
      </>
    );
    screen = src ? (
      <button type="button" className="v3-mtile__btn" onClick={() => setPlaying(true)} aria-label={`Play ${title}`} data-cursor="Play">
        {still}
      </button>
    ) : (
      still
    );
  }

  return <div className={`v3-mtile v3-mtile--${aspect}`}>{screen}</div>;
}
