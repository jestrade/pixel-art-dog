import './site.css'

/** The pages of the site, in the order the navigation lists them. */
export type PageId = 'home' | '2d' | '3d'

const PAGES: ReadonlyArray<{ id: PageId; label: string; href: string }> = [
  { id: '2d', label: '2D', href: './index-2d.html' },
  { id: '3d', label: '3D', href: './index-3d.html' },
]

/**
 * Put the shared navigation bar at the top of the page: the brand (links home) and a 2D / 3D switch,
 * with the current page marked. Plain DOM, so the React 2D page and the Three.js 3D page share it.
 */
export function mountSiteNav(current: PageId): HTMLElement {
  const header = document.createElement('header')
  header.className = 'site-nav'

  const brand = document.createElement('a')
  brand.className = 'site-brand'
  brand.href = './'
  brand.innerHTML = '<span class="site-logo" aria-hidden="true">M</span><span>My Pet World</span>'
  if (current === 'home') brand.setAttribute('aria-current', 'page')

  const nav = document.createElement('nav')
  nav.className = 'site-switch'
  nav.setAttribute('aria-label', 'Game version')
  for (const page of PAGES) {
    const link = document.createElement('a')
    link.href = page.href
    link.textContent = page.label
    if (page.id === current) link.setAttribute('aria-current', 'page')
    nav.appendChild(link)
  }

  header.append(brand, nav)
  document.body.classList.add('site-body')
  document.body.prepend(header)
  return header
}
