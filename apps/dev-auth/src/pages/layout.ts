import { getIcon, registerAllIcons } from '@andersseen/icon';
import { ASSET_VERSIONS } from './asset-versions';

/**
 * Base layout for every auth page.
 *
 * Nothing here comes from another site: the layout and motion packages are
 * copied into this Worker's own static assets (scripts/copy-assets.mjs) and the
 * icons are written into the page. Fields and buttons are plain HTML, so signing
 * in needs no stylesheet, component or animation to have loaded.
 */

registerAllIcons();

const LAYOUT_CSS = `/assets/layout-${ASSET_VERSIONS.layout}/layout.min.css`;
const MOTION = `/assets/motion-${ASSET_VERSIONS.motion}`;

/** Turns each `<and-icon name="…" size="…">` of a template into an inline SVG. */
function renderIcons(html: string): string {
  return html.replace(
    /<and-icon name="([\w-]+)" size="(\d+)"(?: color="([^"]+)")?><\/and-icon>/g,
    (_match, name: string, size: string, color = 'currentColor') =>
      `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${getIcon(name) ?? ''}</svg>`,
  );
}

export interface LayoutOptions {
  title: string;
  body: string;
  scripts?: string;
}

export function renderLayout(options: LayoutOptions): string {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(options.title)} — DevFlare Auth</title>

    <link rel="stylesheet" href="${LAYOUT_CSS}" />
    <link rel="stylesheet" href="${MOTION}/style.css" />
    <script>
      // Shared by the page scripts below, and defined before any of them.
      window.authPage = {
        // Errors stay on the page until the next attempt; role="alert" on the
        // element has a screen reader announce them.
        showMessage(text, kind) {
          const message = document.getElementById('message');
          message.textContent = text;
          message.dataset.kind = kind || '';
        },
        setBusy(button, busy) {
          button.disabled = busy;
          button.setAttribute('aria-busy', String(busy));
        },
      };
    </script>
    <script type="module">
      import { initMotion } from '${MOTION}/index.js';
      initMotion();
    </script>

    <style>
      :root {
        --primary: 243 75% 59%;
        --primary-foreground: 0 0% 100%;
        --background: 226 30% 98%;
        --foreground: 224 71% 4%;
        --card: 0 0% 100%;
        --card-foreground: 224 71% 4%;
        --border: 220 13% 91%;
        --input: 220 13% 91%;
        --ring: 243 75% 59%;
        --radius: 0.5rem;
        --muted: 220 14% 96%;
        --muted-foreground: 220 9% 46%;
        --destructive: 0 84% 60%;
        --destructive-foreground: 0 0% 100%;
        --success: 142 71% 45%;
        --success-foreground: 0 0% 100%;
        /* Dark enough to read as text on the card. */
        --error-text: 0 72% 42%;
        --success-text: 142 72% 27%;
      }

      @media (prefers-color-scheme: dark) {
        :root {
          --primary: 234 89% 74%;
          --primary-foreground: 229 50% 6%;
          --background: 229 50% 6%;
          --foreground: 226 100% 97%;
          --card: 229 50% 8%;
          --card-foreground: 226 100% 97%;
          --border: 229 30% 15%;
          --input: 229 30% 15%;
          --ring: 234 89% 74%;
          --muted: 229 30% 12%;
          --muted-foreground: 220 9% 60%;
          --error-text: 0 90% 74%;
          --success-text: 142 60% 62%;
        }
      }

      body {
        margin: 0;
        min-height: 100vh;
        background: hsl(var(--background));
        color: hsl(var(--foreground));
        font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
      }

      h1,
      h2,
      p {
        margin: 0;
      }
      [and-text~='color:muted'] {
        color: hsl(var(--muted-foreground));
      }

      a {
        color: hsl(var(--primary));
        text-decoration: none;
      }
      a:hover {
        text-decoration: underline;
      }

      .card {
        box-sizing: border-box;
        width: 100%;
        max-width: 400px;
        padding: 1.5rem;
        background: hsl(var(--card));
        color: hsl(var(--card-foreground));
        border: 1px solid hsl(var(--border));
        border-radius: calc(var(--radius) + 4px);
        box-shadow: 0 10px 25px -12px rgb(0 0 0 / 0.25);
      }
      .card .card,
      .step-panel .card {
        max-width: none;
      }

      .icon {
        flex-shrink: 0;
      }

      .field {
        box-sizing: border-box;
        flex: 1;
        min-width: 0;
        width: 100%;
        height: 2.5rem;
        padding: 0 0.75rem;
        font: inherit;
        color: inherit;
        background: hsl(var(--background));
        border: 1px solid hsl(var(--muted-foreground));
        border-radius: var(--radius);
      }

      .btn {
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        min-height: 2.5rem;
        padding: 0 1rem;
        font: inherit;
        font-weight: 500;
        color: hsl(var(--primary-foreground));
        background: hsl(var(--primary));
        border: 1px solid transparent;
        border-radius: var(--radius);
        cursor: pointer;
      }
      .btn:hover {
        filter: brightness(0.94);
        text-decoration: none;
      }
      .btn:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }
      .btn-outline {
        color: inherit;
        background: transparent;
        border-color: hsl(var(--border));
      }
      .btn-outline:hover {
        background: hsl(var(--muted));
      }
      .btn-full {
        width: 100%;
      }

      .field:focus-visible,
      .btn:focus-visible,
      a:focus-visible {
        outline: 2px solid hsl(var(--ring));
        outline-offset: 2px;
      }

      .message {
        padding: 0.625rem 0.75rem;
        font-size: 0.875rem;
        border: 1px solid currentColor;
        border-radius: var(--radius);
        overflow-wrap: anywhere;
      }
      .message:empty {
        display: none;
      }
      .message[data-kind='error'] {
        color: hsl(var(--error-text));
      }
      .message[data-kind='success'] {
        color: hsl(var(--success-text));
      }
    </style>
  </head>
  <body and-layout="vertical justify:center align:center gap:lg p:lg">
    ${renderIcons(options.body)}
    ${options.scripts ?? ''}
  </body>
</html>`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
