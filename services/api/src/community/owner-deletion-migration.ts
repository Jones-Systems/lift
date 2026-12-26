// A reaction belongs to its writer. Its opaque post ID remains in that writer's
// history after the post is erased, but a new reaction still needs a real post.
// Replace the SQL12 index as well as advancing user_version so even servers
// that only check for missing objects refuse the new restore semantics.
export const communityOwnerDeletionSql = `
 ALTER TABLE community_reactions RENAME TO community_reactions_v1;
 CREATE TABLE community_reactions (
  post_id TEXT NOT NULL, account_id TEXT NOT NULL, membership_generation INTEGER NOT NULL,
  reaction TEXT NOT NULL CHECK(reaction IN('cheer','thanks','with_you')), active INTEGER NOT NULL CHECK(active IN(0,1)), revision INTEGER NOT NULL CHECK(revision>=1),
  updated_at TEXT NOT NULL, PRIMARY KEY(post_id,account_id,reaction)
 );
 CREATE TRIGGER community_reaction_target BEFORE INSERT ON community_reactions
  WHEN NOT EXISTS (SELECT 1 FROM community_posts WHERE id=NEW.post_id)
  BEGIN SELECT RAISE(ABORT,'community_reaction_post_missing'); END;
 CREATE TRIGGER community_reaction_target_immutable BEFORE UPDATE OF post_id ON community_reactions
  WHEN NEW.post_id<>OLD.post_id
  BEGIN SELECT RAISE(ABORT,'community_reaction_post_immutable'); END;
 INSERT INTO community_reactions SELECT * FROM community_reactions_v1;
 DROP TABLE community_reactions_v1;
 CREATE INDEX community_reaction_history ON community_reactions(account_id,updated_at);
 PRAGMA user_version = 2;
`;
