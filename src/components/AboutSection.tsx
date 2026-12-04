import type { ReactNode } from 'react'
import { contact } from '../data/contact'
import './about.css'

/** First professional year; the count never drops below the 7 years already on the résumé. */
const CAREER_START = 2019
const yearsOfExperience = Math.max(7, new Date().getFullYear() - CAREER_START)

function markPortraitLoaded(image: HTMLImageElement | null) {
  if (image?.complete && image.naturalWidth > 0) image.dataset.loaded = ''
}

/** Each block decodes through the Hero's dither once the scan front reaches it (SceneScroll). */
function Decoded({ children }: { children: ReactNode }) {
  return (
    <>
      <span className="about-decode__text">{children}</span>
      <span className="dither-skeleton" aria-hidden="true" hidden />
    </>
  )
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
            <span className="earth-pin__label" data-marker-label>Santa Catarina, Brazil</span>
          </figcaption>
        </figure>
      </div>
      <div className="about-layout">
        <div className="about-transmission">
          <div className="about-projector" aria-hidden="true" data-scene-clearing>
            <canvas className="about-beam" />
            <canvas className="about-satellite" />
          </div>
          <article className="about-hologram" data-frame="off" data-scene-obstacle>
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
                <h2 id="about-title" className="about-decode"><Decoded>Hi there</Decoded></h2>
                <p className="about-decode">
                  <Decoded>
                    I’m Gianlucca Claudino, a senior <strong>Product Engineer</strong> from Brazil. For <strong>{yearsOfExperience}+ years</strong> I’ve helped tech startups grow, adapting to whatever they needed next.
                  </Decoded>
                </p>
                <p className="about-decode">
                  <Decoded>
                    I’m at home in <strong>React</strong>, <strong>TypeScript</strong> and <strong>Ruby on Rails</strong>, and solid engineering fundamentals let me pick up any other stack quickly.
                  </Decoded>
                </p>
                <p className="about-decode">
                  <Decoded>
                    Outside work, I cycle through hobbies: lately chess, guitar, game dev and magic tricks. The constants are video games, the outdoors, traveling and, above all, <strong>Italian food</strong>.
                  </Decoded>
                </p>
                <p className="about-contact about-decode">
                  <Decoded>
                    <a className="scene-link" href={contact.linkedIn} target="_blank" rel="noopener">
                      Get in touch on LinkedIn{'\u00a0'}<span className="scene-link__arrow" aria-hidden="true">↗</span>
                    </a>
                  </Decoded>
                </p>
              </div>
            </div>
            {/* The readout rides the bottom rule: it takes no height from the bio. */}
            <div className="about-telemetry" aria-hidden="true">
              <span className="about-telemetry__status">
                <span className="about-telemetry__bars"><i /><i /><i /><i /></span>
                SAT-01 · <span className="about-telemetry__state">Standby</span>
              </span>
              <span className="about-telemetry__fix">
                <span className="about-telemetry__coords">27.3°S 50.5°W · </span>
                <time className="about-telemetry__clock">--:--</time> local
              </span>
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
