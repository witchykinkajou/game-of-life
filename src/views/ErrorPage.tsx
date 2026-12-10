import { Layout } from "./Layout";

// ui.md § States: one plain sentence, and a way to retry. The home-screen app
// has no reload button, so the retry is a link.
export function ErrorPage({ retryHref }: { retryHref: string }) {
  return (
    <Layout title="Something went wrong">
      <p>Something went wrong.</p>
      <a class="button" href={retryHref}>
        Try again
      </a>
    </Layout>
  );
}
