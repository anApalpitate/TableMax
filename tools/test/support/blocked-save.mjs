import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';

// Isolated source-table only. The app must keep the user's choice and must not
// publish an effect, a new revision or another player's secrets on rejection.
export async function withBlockedSave(env, scene, exercise) {
  const db = new DatabaseSync(join(env.work, scene, 'room.sqlite'));
  try {
    db.exec(
      "CREATE TRIGGER reject_save BEFORE UPDATE OF data ON saves BEGIN SELECT RAISE(ABORT,'test write refused'); END",
    );
    try {
      await exercise();
    } finally {
      db.exec('DROP TRIGGER reject_save');
    }
  } finally {
    db.close();
  }
}
