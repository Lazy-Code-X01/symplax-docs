/**
 * One of the pen drawings in images/drawings, in the ink that suits the page: dark lines on the light page,
 * light lines on the dark one. Draw new ones with `node scripts/drawings.mjs`.
 */
export const Drawing = ({ name, alt = '', width = 240, center = false }) => (
  <div className={`not-prose my-6 flex ${center ? 'justify-center' : 'justify-start'}`}>
    <img src={`/images/drawings/${name}-light.svg`} alt={alt} width={width} className="block dark:hidden" noZoom />
    <img src={`/images/drawings/${name}-dark.svg`} alt={alt} width={width} className="hidden dark:block" noZoom />
  </div>
);

/** A card with a drawing across its top, for the first steps on the home page. */
export const DrawingCard = ({ name, title, href, children }) => (
  <a
    href={href}
    className="not-prose group flex flex-col overflow-hidden rounded-2xl border border-zinc-950/10 transition-colors hover:border-zinc-950/30 dark:border-white/10 dark:hover:border-white/30"
  >
    <div className="flex justify-center border-b border-zinc-950/5 bg-zinc-50 px-4 pt-4 dark:border-white/5 dark:bg-white/[0.03]">
      <img src={`/images/drawings/${name}-light.svg`} alt="" width={220} className="block dark:hidden" noZoom />
      <img src={`/images/drawings/${name}-dark.svg`} alt="" width={220} className="hidden dark:block" noZoom />
    </div>
    <div className="flex-1 p-5">
      <p className="font-semibold text-zinc-950 dark:text-white">{title}</p>
      <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{children}</p>
    </div>
  </a>
);
