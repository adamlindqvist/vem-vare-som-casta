import type { ReactNode } from 'react'

/** Shared not-found page: a confused human lost in Alliance land. */
export function Lost({ children }: { children: ReactNode }) {
  return (
    <main className="page lost">
      <img
        className="lost__image"
        src={`${import.meta.env.BASE_URL}img/skogsturken.webp`}
        alt="Säg vem det fucking va"
        width={720}
        height={720}
      />
      <div className="lost__text prose">
        <h1>Vem vare som fucking casta?</h1>
        {children}
      </div>
    </main>
  )
}
