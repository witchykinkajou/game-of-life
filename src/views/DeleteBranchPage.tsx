import type { Branch } from "../db/branches";
import { HomeLink } from "./HomeLink";
import { Layout } from "./Layout";

// Asks before a branch goes, or says why it can't (game-rules.md § Editing a
// branch). `refusal` is the reason from src/game/branches.ts.

export function DeleteBranchPage({ branch, refusal }: { branch: Branch; refusal: string | null }) {
  const back = `/branches/${String(branch.id)}`;
  const levels = branch.levels.length === 1 ? "its level" : `its ${String(branch.levels.length)} levels`;
  return (
    <Layout title="Delete branch?">
      <HomeLink />
      <h1>Delete branch?</h1>
      <p class="subtitle">{branch.area.name}</p>
      <p>
        <strong>{branch.name}</strong>
      </p>
      {refusal === null ? (
        <>
          <p>{`This deletes the branch and ${levels}. It can't be undone. Your check-ins stay.`}</p>
          <div class="page-actions">
            <form method="post" action={`/branches/${String(branch.id)}/delete`}>
              <button class="button" type="submit">
                Delete branch
              </button>
            </form>
            <a class="button secondary" href={back}>
              Keep it
            </a>
          </div>
        </>
      ) : (
        <>
          <p class="notice" role="status">
            {refusal}
          </p>
          <div class="page-actions">
            <a class="button secondary" href={back}>
              Back to the branch
            </a>
          </div>
        </>
      )}
    </Layout>
  );
}
