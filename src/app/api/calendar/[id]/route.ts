import { NextResponse } from "next/server";
import { mutateDb } from "@/lib/store";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json();

  const updated = mutateDb((db) => {
    const post = db.scheduledPosts.find((p) => p.id === id);
    if (!post) return null;

    if (body.scheduledFor) post.scheduledFor = new Date(body.scheduledFor).toISOString();
    if (typeof body.caption === "string") post.caption = body.caption;
    if (Array.isArray(body.hashtags)) post.hashtags = body.hashtags;
    if (body.status) {
      post.status = body.status;
      if (body.status === "PUBLISHED") {
        post.publishedUrl = `https://ssemble.studio/share/${post.id}`;
      }
    }
    return post;
  });

  if (!updated) {
    return NextResponse.json({ error: "Scheduled post not found" }, { status: 404 });
  }

  return NextResponse.json({ post: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const removed = mutateDb((db) => {
    const before = db.scheduledPosts.length;
    db.scheduledPosts = db.scheduledPosts.filter((p) => p.id !== id);
    return db.scheduledPosts.length < before;
  });

  if (!removed) {
    return NextResponse.json({ error: "Scheduled post not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
