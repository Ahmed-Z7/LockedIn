import { useEffect, useRef } from 'react';

export default function VideoStep() {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    // Browsers may refuse to start with sound. The visitor then presses play on the player.
    video.current?.play().catch(() => undefined);
  }, []);

  return (
    <section className="li-video">
      <h1>
        الحكاية كلها <em>في دقيقتين</em>.
      </h1>
      <video ref={video} controls playsInline preload="auto" poster="/video/poster.jpg" src="/video/lockedin.mp4" />
      <p>من أول إشعار، لحد ما التركيز يرجع. الكلام مكتوب على الشاشة.</p>
    </section>
  );
}
