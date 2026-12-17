// Every page but the home screen links home: the app has no back button (ui.md § Forms).
// An area page also links back to the tree it was opened from.
export function HomeLink({ tree = false }: { tree?: boolean }) {
  return (
    <nav class="top">
      <a class="home-link" href="/">
        Home
      </a>
      {tree ? (
        <a class="top-link" href="/tree">
          Tree
        </a>
      ) : null}
    </nav>
  );
}
