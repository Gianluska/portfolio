import { contact } from '../data/contact'
import './about.css'

function markPortraitLoaded(image: HTMLImageElement | null) {
  if (image?.complete && image.naturalWidth > 0) image.dataset.loaded = ''
}

export default function AboutSection() {
  return (
    <section className="about-view" tabIndex={-1} aria-labelledby="about-title" inert>
      <button type="button" className="about-return scene-button" data-scene-clearing>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M6 11V2M2 6l4-4 4 4" fill="none" stroke="currentColor" />
        </svg>
        Back to experience
      </button>
      <div className="about-backdrop">
        <figure className="earth-anchor">
          <figcaption className="earth-pin" data-scene-marker>
            <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
              <g fill="none" strokeDasharray="2 3">
                <path className="earth-pin__underlay" d="M23 23 9 9H1" strokeWidth="3" />
                <path d="M23 23 9 9H1" stroke="currentColor" />
              </g>
              <circle className="earth-pin__marker" cx="28" cy="28" r="8" />
              <circle cx="28" cy="28" r="5" fill="none" stroke="currentColor" />
              <circle cx="28" cy="28" r="1.25" fill="currentColor" />
            </svg>
            <span className="earth-pin__label">Santa Catarina, Brazil</span>
          </figcaption>
        </figure>
      </div>
      <div className="about-layout">
        <div className="about-transmission">
          <div className="about-projector" aria-hidden="true" data-scene-clearing>
            <canvas className="about-beam" />
            <canvas className="about-satellite" />
          </div>
          <article className="about-hologram">
            <canvas className="about-signal" aria-hidden="true" />
            <div className="about-projection-content">
              <div className="about-scan" aria-hidden="true" hidden />
              <figure className="about-portrait">
                <img
                  className="about-portrait__dither"
                  src="/art/gianlucca-dither.png"
                  alt=""
                  width={255}
                  height={340}
                  decoding="async"
                />
                <img
                  className="about-portrait__original"
                  src="/art/gianlucca-portrait.webp"
                  alt="Gianlucca Claudino holding a fork and knife at a restaurant"
                  width={450}
                  height={600}
                  decoding="async"
                  ref={markPortraitLoaded}
                  onLoad={({ currentTarget }) => markPortraitLoaded(currentTarget)}
                />
              </figure>
              <div className="about-copy" data-scene-clearing>
                <h2 id="about-title">Hi there</h2>
                <p>
                  I’m Gianlucca Claudino, a senior product engineer from Brazil. At GLS.AI, I build software for operations teams.
                </p>
                <p>
                  I’m at home in React, TypeScript and Ruby on Rails. I’ve worked on design systems and developer tooling. Outside work, I play games and build{' '}
                  <a className="scene-link" href="https://lab.gianlucca.dev" target="_blank" rel="noopener">
                    3D experiences{'\u00a0'}<span className="scene-link__arrow" aria-hidden="true">↗</span>
                  </a> for the web.
                </p>
                <p className="about-contact">
                  <a className="scene-link" href={contact.linkedIn} target="_blank" rel="noopener">
                    Get in touch on LinkedIn{'\u00a0'}<span className="scene-link__arrow" aria-hidden="true">↗</span>
                  </a>
                </p>
              </div>
            </div>
          </article>
        </div>
        <button type="button" className="about-next scene-button" data-scene-clearing>
          Contact
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M6 1v9M2 6l4 4 4-4" fill="none" stroke="currentColor" />
          </svg>
        </button>
      </div>
    </section>
  )
}
