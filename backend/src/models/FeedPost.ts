import db from "../config/database.js";

export interface FeedPost {
  id: string;
  userId: string;
  projectId: string;
  song: string;
  artist: string;
  format: string;
  likes: number;
  comments: Comment[];
  shares: number;
  views: number;
  caption: string;
  tags: string[];
  gradient: string;
  lyricsPreview: string[];
  duration: string;
  createdAt: string;
}

export interface Comment {
  id: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
}

interface PostRow {
  id: string;
  user_id: string;
  project_id: string;
  song: string;
  artist: string;
  format: string;
  likes: number;
  shares: number;
  views: number;
  caption: string;
  tags: string;
  gradient: string;
  lyrics_preview: string;
  duration: string;
  created_at: string;
}

interface CommentRow {
  id: string;
  post_id: string;
  user_id: string;
  user_name: string;
  text: string;
  created_at: string;
}

const mapComment = (row: CommentRow): Comment => ({
  id: row.id,
  userId: row.user_id,
  userName: row.user_name,
  text: row.text,
  createdAt: row.created_at,
});

const getCommentsForPost = (postId: string): Comment[] => {
  const rows = db.prepare("SELECT * FROM comments WHERE post_id = ? ORDER BY created_at ASC").all(postId) as CommentRow[];
  return rows.map(mapComment);
};

const rowToFeedPost = (row: PostRow, comments?: Comment[]): FeedPost => ({
  id: row.id,
  userId: row.user_id,
  projectId: row.project_id,
  song: row.song,
  artist: row.artist,
  format: row.format,
  likes: row.likes,
  comments: comments ?? getCommentsForPost(row.id),
  shares: row.shares,
  views: row.views,
  caption: row.caption,
  tags: JSON.parse(row.tags),
  gradient: row.gradient,
  lyricsPreview: JSON.parse(row.lyrics_preview),
  duration: row.duration,
  createdAt: row.created_at,
});

export const getAllFeedPosts = (): FeedPost[] => {
  const rows = db.prepare("SELECT * FROM feed_posts ORDER BY created_at DESC").all() as PostRow[];
  if (rows.length === 0) return [];

  const commentRows = db.prepare("SELECT * FROM comments ORDER BY created_at ASC").all() as CommentRow[];
  const byPost = new Map<string, Comment[]>();
  for (const row of commentRows) {
    const comment = mapComment(row);
    const list = byPost.get(row.post_id);
    if (list) list.push(comment);
    else byPost.set(row.post_id, [comment]);
  }

  return rows.map((row) => rowToFeedPost(row, byPost.get(row.id) ?? []));
};

export const findFeedPostById = (id: string): FeedPost | undefined => {
  const row = db.prepare("SELECT * FROM feed_posts WHERE id = ?").get(id) as PostRow | undefined;
  return row ? rowToFeedPost(row) : undefined;
};

const readLikes = (postId: string): number | undefined => {
  const row = db.prepare("SELECT likes FROM feed_posts WHERE id = ?").get(postId) as { likes: number } | undefined;
  return row?.likes;
};

export const incrementLikes = (postId: string, userId: string): number | undefined => {
  if (readLikes(postId) === undefined) return undefined;
  const alreadyLiked = db.prepare("SELECT 1 FROM likes WHERE user_id = ? AND post_id = ?").get(userId, postId);
  if (!alreadyLiked) {
    const write = db.transaction(() => {
      db.prepare("INSERT INTO likes (user_id, post_id) VALUES (?, ?)").run(userId, postId);
      db.prepare("UPDATE feed_posts SET likes = likes + 1 WHERE id = ?").run(postId);
    });
    write();
  }
  return readLikes(postId);
};

export const decrementLikes = (postId: string, userId: string): number | undefined => {
  if (readLikes(postId) === undefined) return undefined;
  const alreadyLiked = db.prepare("SELECT 1 FROM likes WHERE user_id = ? AND post_id = ?").get(userId, postId);
  if (alreadyLiked) {
    const write = db.transaction(() => {
      db.prepare("DELETE FROM likes WHERE user_id = ? AND post_id = ?").run(userId, postId);
      db.prepare("UPDATE feed_posts SET likes = MAX(0, likes - 1) WHERE id = ?").run(postId);
    });
    write();
  }
  return readLikes(postId);
};

export const incrementShares = (id: string): number => {
  db.prepare("UPDATE feed_posts SET shares = shares + 1 WHERE id = ?").run(id);
  const row = db.prepare("SELECT shares FROM feed_posts WHERE id = ?").get(id) as { shares: number } | undefined;
  return row?.shares ?? 0;
};

export const insertComment = (postId: string, comment: { id: string; userId: string; userName: string; text: string }): Comment => {
  db.prepare(
    "INSERT INTO comments (id, post_id, user_id, user_name, text) VALUES (?, ?, ?, ?, ?)"
  ).run(comment.id, postId, comment.userId, comment.userName, comment.text);
  const row = db.prepare("SELECT * FROM comments WHERE id = ?").get(comment.id) as CommentRow;
  return { id: row.id, userId: row.user_id, userName: row.user_name, text: row.text, createdAt: row.created_at };
};
