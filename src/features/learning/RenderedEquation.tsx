import { useLayoutEffect, useRef } from 'react';
import temml from 'temml';

export default function RenderedEquation({ value, display }: { value: string; display: boolean }) {
  const equation = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const element = equation.current;
    if (!element) return;
    element.removeAttribute('aria-label');
    if (value.length > 2000) {
      element.replaceChildren(value);
      element.setAttribute('aria-label', 'Equation could not be rendered');
    } else {
      try {
        temml.render(value, element, {
          displayMode: display, trust: false, annotate: false,
          throwOnError: true, strict: true, maxExpand: 200, maxSize: [10, 100],
        });
      } catch (error) {
        if (!(error instanceof temml.ParseError)) throw error;
        element.replaceChildren(value);
        element.setAttribute('aria-label', 'Equation could not be rendered');
      }
    }

    // Long expressions must be scrollable by keyboard without tab stops on every inline number.
    const update = () => {
      if (element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight) {
        element.tabIndex = 0;
      } else {
        element.removeAttribute('tabindex');
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [value, display]);

  return <span ref={equation} className={display ? 'block min-w-0 max-w-full overflow-x-auto py-1' : 'inline-block max-w-full overflow-x-auto align-middle'} />;
}
