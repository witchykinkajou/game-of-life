// Every page but the home screen links home: the app has no back button (ui.md § Forms).
export function HomeLink() {
  return (
    <nav class="top">
      <a class="home-link" href="/">
        Home
      </a>
    </nav>
  );
}
