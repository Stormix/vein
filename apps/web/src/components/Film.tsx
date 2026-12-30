import { Play } from 'lucide-react';
import { type MouseEvent, useRef, useState } from 'react';
import poster from '../assets/film.webp?url';

const FILM = '/film.mp4';

/** The film opens on a knitted LGTM with a loose thread. It has sound, so it waits for a press. */
export function Film() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  const play = (event: MouseEvent) => {
    event.preventDefault();
    setPlaying(true);
    video.current!.focus({ preventScroll: true });
    // A refused start leaves the browser's own controls on screen.
    video.current!.play().catch(() => {});
  };
  const rewind = () => {
    setPlaying(false);
    video.current!.load();
  };

  return (
    <div className="screen">
      <video ref={video} src={FILM} poster={poster} preload="none" playsInline controls={playing} tabIndex={playing ? 0 : -1} onEnded={rewind} aria-label="The Vein film. All of its words are on screen." />
      {!playing && (
        <a className="pull" href={FILM} onClick={play} onPointerEnter={() => (video.current!.preload = 'auto')}>
          <span>
            <Play size={18} fill="currentColor" aria-hidden="true" />
            Pull the thread
          </span>
          <small>Watch the film, 65 seconds with sound</small>
        </a>
      )}
    </div>
  );
}
