import type { Child } from "hono/jsx";

/** `script`: a file in public/ the page loads, deferred. Only the home screen has one. */
type Props = { title?: string; script?: string; children: Child };

export function Layout({ title, script, children }: Props) {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="color-scheme" content="light dark" />
        <meta name="theme-color" content="#f6f5f1" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#161816" media="(prefers-color-scheme: dark)" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Life" />
        <title>{title === undefined ? "Game of Life" : `${title} · Game of Life`}</title>
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="icon" type="image/png" href="/icon-192.png" />
        <link rel="stylesheet" href="/app.css" />
        {script === undefined ? null : <script src={script} defer />}
      </head>
      <body>
        <main>{children}</main>
      </body>
    </html>
  );
}
