import { useEffect, useRef } from 'react';

interface IsolatedHtmlPageProps {
  html: string;
  isolateStyles?: boolean;
}

const SHADOW_BASE_STYLES = `
  :host {
    display: block;
    width: 100%;
    height: 100%;
    color: #0f172a;
    background: #ffffff;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    line-height: 1.6;
    overflow: auto;
    box-sizing: border-box;
  }
  *, *::before, *::after {
    box-sizing: inherit;
  }
  .gd-shadow-body {
    padding: 2rem 2.5rem;
    max-width: 100%;
  }
  img {
    max-width: 100%;
    height: auto;
  }
`;

export function IsolatedHtmlPage({
  html,
  isolateStyles = false,
}: IsolatedHtmlPageProps) {
  const shadowHostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isolateStyles || !shadowHostRef.current) return;

    const host = shadowHostRef.current;
    const shadowRoot =
      host.shadowRoot ?? host.attachShadow({ mode: 'open' });

    shadowRoot.innerHTML = '';

    const baseStyle = document.createElement('style');
    baseStyle.textContent = SHADOW_BASE_STYLES;
    shadowRoot.appendChild(baseStyle);

    const wrapper = document.createElement('div');
    wrapper.className = 'gd-shadow-body';
    wrapper.innerHTML = html;
    shadowRoot.appendChild(wrapper);
  }, [html, isolateStyles]);

  if (isolateStyles) {
    return <div ref={shadowHostRef} className="gd-html-shadow-host" />;
  }

  return (
    <div
      className="gd-markdown-slide"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
