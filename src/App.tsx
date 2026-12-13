import { Component, lazy, Suspense, useRef, useState } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { media } from './media'
import LiveAudio from './LiveAudio'

const ModelConfigurator = lazy(() => import('./ModelConfigurator'))

class ViewerBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unable to initialize the 3D viewer', error, info)
  }

  render() {
    if (this.state.failed) {
      return (
        <p role="alert" className="m-4 rounded-md border border-red-500/40 bg-red-950/60 p-4 text-sm text-red-100">
          The 3D viewer could not start. Check your connection and reload the page.
        </p>
      )
    }
    return this.props.children
  }
}

const container = 'mx-auto w-full max-w-6xl px-5 sm:px-8'
const eyebrow = 'text-sm font-medium text-accent-text'
const h2 = 'text-4xl font-semibold tracking-tight text-balance sm:text-5xl'
const btnPrimary =
  'inline-flex min-h-11 items-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-bg transition-colors hover:bg-accent-hover'
const btnGhost =
  'inline-flex min-h-11 items-center gap-2 rounded-md border border-line-strong px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-panel-hover'
const link = 'underline decoration-line-strong underline-offset-4 transition-colors hover:text-accent-text hover:decoration-accent'

function App() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const [videoStarted, setVideoStarted] = useState(false)
  const [videoError, setVideoError] = useState<string | null>(null)
  const [exploring, setExploring] = useState(false)

  async function toggleVideo() {
    const video = videoRef.current
    if (!video) return
    if (!video.paused) {
      video.pause()
      return
    }
    setVideoError(null)
    setVideoStarted(true)
    try {
      await video.play()
    } catch (error) {
      console.error('Unable to play the sample film', error)
      setVideoError('The film could not play. Try again or use the video controls.')
    }
  }

  return (
    <>
      <a
        className="fixed -top-24 left-4 z-50 rounded-md bg-accent px-4 py-3 text-sm font-semibold text-bg focus:top-4"
        href="#main"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur">
        <div className={`${container} flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-3.5`}>
          <a href="#main" aria-label="Mountain Bike Guy home" className="flex items-baseline gap-3">
            <span className="text-base font-semibold tracking-tight">Mountain Bike Guy</span>
            <span className="hidden text-xs text-muted sm:inline">Film + Photography</span>
          </a>
          <nav aria-label="Main navigation" className="flex gap-6 text-sm text-muted">
            {[
              ['#film', 'Film'],
              ['#studio', '3D studio'],
              ['#photography', 'Photography'],
              ['#audio', 'Sound'],
            ].map(([href, label]) => (
              <a key={href} href={href} className="transition-colors hover:text-fg">{label}</a>
            ))}
          </nav>
          <a className="hidden text-sm text-muted transition-colors hover:text-fg lg:block" href="https://www.victorlucas.com/home/">
            Original portfolio <span aria-hidden="true">↗</span>
          </a>
        </div>
      </header>

      <main id="main">
        <section aria-labelledby="intro-title" className="relative isolate overflow-hidden border-b border-line">
          <svg
            viewBox="0 0 1440 320"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 -z-10 h-56 w-full"
          >
            <path
              d="M0 260l120-90 90 50 150-150 110 120 90-60 160 110 140-130 130 90 120-70 140 110 90-40V320H0z"
              fill="var(--olive-2)"
              stroke="var(--olive-6)"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <div className={`${container} pb-48 pt-24 sm:pt-32`}>
            <p className={eyebrow}>On the trail. Behind the lens.</p>
            <h1
              id="intro-title"
              className="mt-5 max-w-4xl text-[clamp(3rem,8vw,6.5rem)] font-semibold leading-[0.98] tracking-tighter text-balance"
            >
              Ride hard. <span className="text-muted">Shoot what you find.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted">
              Cycling, movement, and the stories in between. A new space for film, photography, and exploration.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <a href="#film" className={btnPrimary}>Watch the film <span aria-hidden="true">↓</span></a>
              <a href="#studio" className={btnGhost}>Try the 3D studio</a>
            </div>
          </div>
        </section>

        <section id="film" aria-labelledby="film-title" className={`${container} py-24`}>
          <p className={eyebrow}>01 · Film</p>
          <h2 id="film-title" className={`${h2} mt-3`}>Motion, first.</h2>
          <div className="relative mt-10 aspect-4/3 overflow-hidden rounded-lg border border-line bg-panel sm:aspect-video">
            <video
              ref={videoRef}
              src={media.film}
              poster={media.filmPoster}
              preload="none"
              muted
              playsInline
              loop
              controls={videoStarted}
              className="size-full object-cover"
              aria-label="Big Buck Bunny trailer, an open-licensed placeholder film"
              onPlaying={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onError={() => {
                console.error('Sample film failed to load', videoRef.current?.error)
                setVideoError('The sample film is unavailable. Please reload to try again.')
              }}
            />
            {!videoStarted && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-linear-to-t from-bg/85 via-bg/30 to-transparent text-center">
                <p className="mb-5 text-3xl font-semibold tracking-tight sm:text-5xl">Stories in motion.</p>
                <button className={btnPrimary} onClick={() => void toggleVideo()}>
                  <span aria-hidden="true">▶</span> Play sample film
                </button>
              </div>
            )}
            <span className="pointer-events-none absolute left-3 top-3 rounded bg-bg/80 px-2 py-1 text-xs text-muted">
              Open film · placeholder
            </span>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm text-muted">
            <p className="mr-auto">Big Buck Bunny trailer · Blender Foundation · CC BY 3.0</p>
            {videoStarted && (
              <button className={`${link} min-h-11`} onClick={() => void toggleVideo()}>
                {playing ? 'Pause film' : 'Play film'}
              </button>
            )}
            <a className={link} href="https://peach.blender.org/about/">Film credits <span aria-hidden="true">↗</span></a>
          </div>
          {videoError && (
            <p className="mt-4 rounded-md border border-red-500/40 bg-red-950/60 p-4 text-sm text-red-100" role="alert">
              {videoError}
            </p>
          )}
        </section>

        <section id="studio" aria-labelledby="studio-title" className="border-y border-line bg-surface py-24">
          <div className={`${container} grid items-center gap-10 lg:grid-cols-5 lg:gap-14`}>
            <div className="lg:col-span-2">
              <p className={eyebrow}>02 · Interactive studio</p>
              <h2 id="studio-title" className={`${h2} mt-3`}>Not just a spectator.</h2>
              <p className="mt-6 text-lg">Turn it around. Find your angle. Make it yours.</p>
              <p className="mt-3 text-muted">
                Explore a model in real time, then play with colour and finish. This open-source toy car stands in
                for a future Blender model.
              </p>
              <p className="mt-6 border-t border-line pt-4 text-sm text-muted">
                3D loads only when you choose to explore.
              </p>
            </div>
            <div className="min-w-0 overflow-hidden rounded-lg border border-line bg-fg text-bg lg:col-span-3">
              {exploring ? (
                <>
                  <div className="flex items-center justify-between border-b border-bg/15 px-5 py-1">
                    <span className="text-sm font-medium">Live · toy car sample</span>
                    <button
                      className="min-h-11 text-sm underline decoration-bg/40 underline-offset-4 hover:decoration-accent"
                      onClick={() => setExploring(false)}
                    >
                      Close 3D
                    </button>
                  </div>
                  <ViewerBoundary>
                    <Suspense fallback={<p className="p-5 text-sm" role="status">Starting the 3D studio…</p>}>
                      <ModelConfigurator />
                    </Suspense>
                  </ViewerBoundary>
                </>
              ) : (
                <div className="relative flex min-h-80 items-center justify-center pb-20">
                  <img
                    src={media.modelPoster}
                    alt="Open-source toy car model preview"
                    loading="lazy"
                    width="900"
                    height="497"
                    className="block h-auto w-full mix-blend-multiply"
                  />
                  <span className="pointer-events-none absolute left-3 top-3 rounded bg-bg px-2 py-1 text-xs text-fg">
                    CC0 model · placeholder
                  </span>
                  <button className={`${btnPrimary} absolute bottom-5`} onClick={() => setExploring(true)}>
                    Explore in 3D <span aria-hidden="true">↗</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        <section id="photography" aria-labelledby="photography-title" className={`${container} py-24`}>
          <p className={eyebrow}>03 · Photography</p>
          <h2 id="photography-title" className={`${h2} mt-3 max-w-3xl`}>Some moments deserve to stand still.</h2>
          <p className="mt-6 max-w-xl text-lg text-muted">
            From race day to the quiet moments in between. Explore MBG’s cycling photography on his original
            portfolio.
          </p>
          <a className={`${btnGhost} mt-8`} href="https://www.victorlucas.com/gallery/">
            View MBG’s photography <span aria-hidden="true">↗</span>
          </a>
        </section>

        <LiveAudio />
      </main>

      <footer className="border-t border-line">
        <div className={`${container} flex flex-col gap-4 py-8 text-sm text-muted sm:flex-row sm:justify-between`}>
          <a className="font-semibold text-fg" href="#main">Mountain Bike Guy</a>
          <p>Studio preview. Sample media is not MBG’s work.</p>
          <details className="max-w-lg">
            <summary className="min-h-11 py-2">Sample asset credits</summary>
            <p className="mb-2">
              Film and poster: (c) copyright 2008, Blender Foundation /{' '}
              <a className={link} href="https://www.bigbuckbunny.org/">www.bigbuckbunny.org</a>.{' '}
              <a className={link} href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>.
              Poster resized and compressed.
            </p>
            <p>
              Toy Car: Guido Odendahl (model), Eric Chadwick (materials and scene), 2020.{' '}
              <a className={link} href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ToyCar">Khronos sample</a>.{' '}
              <a className={link} href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>.
              Preview resized and compressed; materials can be edited interactively.
            </p>
          </details>
        </div>
      </footer>
    </>
  )
}

export default App
