import { Layout } from "./Layout";

// One plain sentence and a way home: the home-screen app has no back button.
export function NotFoundPage() {
  return (
    <Layout title="Not found">
      <p>That page doesn't exist.</p>
      <a class="button" href="/">
        Home
      </a>
    </Layout>
  );
}
