import { useLayoutEffect, useRef, type ReactNode } from 'react';

const EDGE = 16;

/**
 * The column beside the document. Its boxes follow the reader down the page and `foot` stays at the bottom of the screen.
 * The boxes get the room that is left between the two, so the foot never covers them (--room, used in styles.css).
 */
export function SideColumn({ children, foot }: { children: ReactNode; foot?: ReactNode }) {
  const column = useRef<HTMLElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const has = !!foot;
  useLayoutEffect(() => {
    const measure = () => {
      const box = column.current!.getBoundingClientRect();
      const top = Math.max(EDGE, box.top);
      // at the end of the page the foot moves up with the column
      // never under the button in the corner of the page
      const fab = document.querySelector('.page > .ndfab')?.getBoundingClientRect();
      const end = Math.min(fab ? fab.top - 10 : innerHeight - EDGE, box.bottom);
      const taken = bottom.current ? bottom.current.offsetHeight + EDGE : 0;
      column.current!.style.setProperty('--room', `${Math.max(260, end - top - taken)}px`);
    };
    measure();
    // boxes above the column can change height too, so the whole page is watched
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    if (bottom.current) ro.observe(bottom.current);
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [has]);
  return (
    <aside className="dtside" ref={column}>
      <div className="dtstick">{children}</div>
      {has && (
        <div className="dtfoot" ref={bottom}>
          {foot}
        </div>
      )}
    </aside>
  );
}
