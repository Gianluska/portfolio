import { useEffect, useRef } from 'react'
import { SKELETON_CSS } from 'ascii-reveal/core'
import { Director } from './director'
import { introLogo } from './lib/intro'
import { heroRoles } from './data/hero-roles'
import { work } from './data/work'
import AboutSection from './components/AboutSection'
import ContactSection from './components/ContactSection'

const heroLine = 'hero__line relative block w-full'
const skeletonOverlay = 'dither-skeleton'
const heroSkeleton = `hero__skeleton ${skeletonOverlay} tracking-normal [&[hidden]]:hidden`

const noteFields = [
  ['period', 'Period'], ['role', 'Role'], ['summary', 'Summary'], ['stack', 'Stack'], ['link', 'Link'],
] as const

const sceneAction = 'scene-button pointer-events-auto flex min-h-11 w-fit cursor-pointer items-center gap-2 border-0 px-3 font-mono text-xs text-scene-ink focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-scene-ink'
const sceneButton = `${sceneAction} absolute inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] mx-auto bg-transparent`

function ScrollArrow({ up = false }: { up?: boolean }) {
  return (
    <svg className={up ? 'rotate-180' : undefined} width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M6 1v9M2 6l4 4 4-4" fill="none" stroke="currentColor" />
    </svg>
  )
}

export default function App() {
  const root = useRef<HTMLDivElement>(null)
  const scene = useRef<Director>(null)

  useEffect(() => {
    const el = root.current!
    const $ = (s: string) => el.querySelector<HTMLElement>(s)!
    const director = new Director(
      {
        loader: $('.loader'),
        loaderLogo: $('.loader__logo'),
        field: el.querySelector<HTMLCanvasElement>('.field')!,
        hero: $('.hero'),
        meadow: $('.meadow-view'),
        space: $('.space-view'),
        about: $('.about-view'),
        contact: $('.contact-view'),
        tiltButton: el.querySelector<HTMLButtonElement>('.tilt-button')!,
        soundButton: el.querySelector<HTMLButtonElement>('.sound-button')!,
      },
    )
    scene.current = director
    director.run()
    return () => {
      scene.current = null
      director.destroy()
    }
  }, [])

  return (
    <div ref={root}>
      <style>{SKELETON_CSS}</style>

      <div className="loader group/loader fixed inset-0 z-1 grid place-items-center bg-scene [&[hidden]]:hidden" data-intro-palette aria-hidden="true">
        <pre className="loader__logo intro-logo invisible group-[.is-on]/loader:visible">{introLogo}</pre>
      </div>

      <canvas className="field pointer-events-none fixed inset-0 z-0 block size-full data-[state=waiting]:invisible" data-state="waiting" aria-hidden="true" />


      <main className="h-dvh">
        <section className="meadow-view pointer-events-none fixed inset-0 z-3 outline-none" tabIndex={-1} aria-labelledby="meadow-title">
          <div className="hero peer absolute inset-x-page top-[77svh] grid -translate-y-1/2 justify-items-center text-center [&[hidden]]:grid [&[hidden]]:invisible" hidden>
            <div className="pointer-events-auto relative w-fit max-w-full [--ascii-font:var(--font-ascii)] [--ascii-skeleton:currentColor] [font-synthesis:none]">
              <h1 className="hero__name group/nickname m-0 font-title text-[clamp(24px,min(6.8vw,9svh),96px)]/[1.05] font-normal
                whitespace-normal text-scene-ink focus-visible:outline-1 focus-visible:outline-offset-8 focus-visible:outline-scene-ink" id="meadow-title" tabIndex={0} aria-label={'Gianlucca "lvsk" Claudino'}>
                <span className={heroLine}>
                  <span className="hero__text text-clearance block" data-hero-name aria-hidden="true">
                    Gianlucca{' '}
                    <span className="inline-grid grid-cols-[0fr] align-baseline font-title text-[0.9em] text-scene-soft
                      [transition:grid-template-columns_400ms_var(--ease-scene)] group-[.is-nickname-open]/nickname:grid-cols-[1fr] motion-reduce:transition-none">
                      <span className="min-w-0 overflow-x-clip">
                        <span className="hero__nickname-content relative me-[0.25em] block w-max origin-left opacity-0
                          [transform:translateY(3px)_scale(0.96)] [transition:opacity_200ms_var(--ease-scene),transform_400ms_var(--ease-scene)]
                          group-[.is-nickname-open]/nickname:opacity-100 group-[.is-nickname-open]/nickname:[transform:none]
                          motion-reduce:transition-none motion-reduce:[transform:none]">
                          {/* The title face has no quote marks; ProFont supplies them. At full size their contour covered
                              the italic letters, so they are smaller and raised to the top of the lowercase. */}
                          <span className="hero__nickname-text"><span className="me-[0.02em] align-[0.4em] font-mono text-[0.6em]">"</span>lvsk<span className="ms-[0.12em] -me-[0.1em] align-[0.4em] font-mono text-[0.6em]">"</span></span>
                          <span className={`hero__nickname-noise ${skeletonOverlay} text-[10px] motion-reduce:hidden`} aria-hidden="true" />
                        </span>
                      </span>
                    </span>
                    Claudino
                  </span>
                  <span className={`${heroSkeleton} text-[12px]`} aria-hidden="true" hidden />
                </span>
              </h1>
              <p className="m-0 mt-[clamp(8px,0.8vw,12px)]">
                <span className="sr-only">{heroRoles.join(', ')}.</span>
                <span className="hero__role inline-grid place-items-center text-center font-mono text-[clamp(16px,min(5.7vw,4svh),32px)]/[1.35] text-scene-muted">
                  <span className={`${heroLine} [grid-area:1/1]`}>
                    <span className="hero__text text-clearance block" data-hero-role aria-hidden="true">{heroRoles[0]}</span>
                    <span className={`${heroSkeleton} text-[10px]`} aria-hidden="true" hidden />
                  </span>
                </span>
              </p>
            </div>
          </div>
          <button type="button" className={`${sceneButton} peer-[&[hidden]]:invisible`}>
            Ascend <ScrollArrow />
          </button>
        </section>

        <section className="space-view group/orbit pointer-events-none fixed inset-0 z-3 overflow-hidden opacity-0 outline-none
          [&.is-orbiting]:pointer-events-auto [&.is-orbiting]:touch-none [&.is-dragging]:cursor-grabbing [&.is-dragging]:select-none" tabIndex={-1} aria-labelledby="space-title" inert>
          <h2 id="space-title" className="sr-only">Experience</h2>
          <button type="button" className="orbit-sun invisible absolute min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full border-0 bg-transparent p-0
            group-[.is-orbiting]/orbit:visible focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-scene-ink motion-reduce:hidden" aria-label="Pulse the sun" />
          <ol className="orbit-list m-0 list-none p-0" aria-label="Companies, use the arrow keys to turn">
            {work.map((item, i) => (
              <li key={item.name} className="orbit-item invisible absolute top-0 left-0 size-0">
                <button type="button" className="group/item absolute top-0 left-0 grid -translate-x-1/2 -translate-y-[6px] cursor-pointer justify-items-center gap-[10px]
                  border-0 bg-transparent p-1 font-mono text-[11px]/none tracking-[0.08em] whitespace-nowrap text-scene-muted uppercase
                  hover:text-scene-ink focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-scene-ink aria-[current=true]:text-scene-ink" tabIndex={i === 0 ? 0 : -1} aria-current={i === 0}>
                  <span className="orbit-item__dot block size-[5px] rounded-full bg-current shadow-[0_0_0_2px_rgb(var(--scene-rgb))] [transition:transform_300ms_var(--ease-scene)]
                    group-aria-[current=true]/item:scale-[2.25] group-aria-[current=true]/item:bg-transparent group-aria-[current=true]/item:outline-1 group-aria-[current=true]/item:-outline-offset-1 group-aria-[current=true]/item:outline-current" aria-hidden="true" />
                  <span className="orbit-item__label block bg-scene px-[5px] py-[3px]">
                    <span aria-hidden="true">{String(i + 1).padStart(2, '0')} </span>{item.name}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <article className="orbit-focus pointer-events-none absolute inset-0" aria-labelledby="orbit-title">
            <div className="orbit-details">
              <svg className="orbit-chart absolute inset-0 size-full overflow-visible text-scene-ink" aria-hidden="true" />
              <dl className="orbit-notes m-0">
                {noteFields.map(([key, term]) => (
                  <div key={key} className="orbit-note invisible absolute top-0 left-0 max-w-[34ch]" data-note={key}>
                    <dt className="sr-only">{term}</dt>
                    <dd className={key === 'summary'
                      ? 'm-0 font-mono text-[clamp(22px,1.885vw,27.3px)]/[1.3] text-balance text-scene-ink'
                      : key === 'role'
                        ? 'm-0 font-mono text-[clamp(16.9px,1.3vw,19.5px)]/[1.4] tracking-[0.08em] text-scene-ink uppercase'
                        : 'm-0 font-mono text-[clamp(15.6px,1.17vw,16.9px)]/[1.4] tracking-[0.08em] text-scene-soft uppercase'}>
                      {key === 'link'
                        ? <a className="scene-link pointer-events-auto text-scene-ink" href="#" target="_blank" rel="noopener" />
                        : null}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="orbit-title absolute inset-x-0 top-0 flex items-end justify-center px-page">
              <h3 id="orbit-title" className="m-0 text-center font-title text-[clamp(40px,min(11vw,12svh),124px)]/[0.98] font-normal text-balance text-scene-ink translate-y-[calc(0.22em-24px)]">
                <span className="orbit-title__text inline-block" />
              </h3>
            </div>
          </article>
          <p className="orbit-status sr-only" aria-live="polite" />
          <nav aria-label="Scene navigation" className="absolute inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] flex justify-center gap-4">
            <button type="button" className={`${sceneAction} back-to-meadow bg-transparent`}>
              Back to the meadow <ScrollArrow up />
            </button>
            <button type="button" className={`${sceneAction} to-about bg-transparent`}>
              About me <ScrollArrow />
            </button>
          </nav>
        </section>
        <AboutSection />
        <ContactSection onSentChange={(sent) => scene.current?.setContactSent(sent)} />
      </main>
      <div className="pointer-events-none fixed top-[max(8px,env(safe-area-inset-top))] right-[max(8px,env(safe-area-inset-right))] z-4 flex flex-row-reverse items-center gap-2">
        <button type="button" className="sound-button group/sound scene-button pointer-events-auto flex min-h-11 w-fit cursor-pointer items-center gap-2 border-0 bg-transparent px-3 font-mono text-xs
          text-scene-muted hover:text-scene-ink aria-pressed:text-scene-ink focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-scene-ink [&[hidden]]:hidden" aria-label="Sound" aria-pressed="false" hidden>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" aria-hidden="true">
            <path d="M1.5 4.5h2l3-2.5v8l-3-2.5h-2z" />
            <path className="group-aria-pressed/sound:hidden" d="M8.5 4.5l3 3M11.5 4.5l-3 3" />
            <path className="hidden group-aria-pressed/sound:inline" d="M8.5 4.2a2.5 2.5 0 0 1 0 3.6M10 2.8a4.5 4.5 0 0 1 0 6.4" />
          </svg>
          <span className="group-aria-pressed/sound:hidden" aria-hidden="true">Sound off</span>
          <span className="hidden group-aria-pressed/sound:inline" aria-hidden="true">Sound on</span>
        </button>
        <button type="button" className={`${sceneAction} tilt-button bg-scene ring-1 ring-scene-ink/35 ring-inset [&[hidden]]:hidden`} hidden>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" aria-hidden="true">
            <rect x="3.5" y="1.5" width="5" height="9" rx="1" transform="rotate(25 6 6)" />
          </svg>
          Enable tilt
        </button>
      </div>
    </div>
  )
}
