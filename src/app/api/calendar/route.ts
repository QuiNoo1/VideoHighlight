import { NextResponse } from "next/server";
import { getDb, mutateDb } from "@/lib/store";
import { uid } from "@/lib/utils";
import type { ScheduledPostRecord, SocialPlatform } from "@/types";

export async function GET() {
  const db = getDb();
  const clipMap = new Map(db.clips.map((c) => [c.id, c]));
  const projectMap = new Map(db.projects.map((p) => [p.id, p]));

  const posts = db.scheduledPosts
    .map((post) => {
      const clip = clipMap.get(post.clipId);
      const project = clip ? projectMap.get(clip.projectId) : undefined;
      return {
        ...post,
        clipTitle: clip?.title || "Viral Clip",
        projectTitle: project?.title || "Video Project",
        clipThumbnail: clip?.thumbnailUrl || "/media/thumb-podcast.svg",
      };
    })
    .sort((a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime());

  const availableClips = db.clips
    .map((clip) => ({
      id: clip.id,
      projectId: clip.projectId,
      title: clip.title,
      hookTitle: clip.hookTitle,
      viralityScore: clip.viralityScore,
      durationSeconds: clip.durationSeconds,
      thumbnailUrl: clip.thumbnailUrl,
      projectTitle: projectMap.get(clip.projectId)?.title || "Project",
    }))
    .sort((a, b) => b.viralityScore - a.viralityScore);

  return NextResponse.json({
    posts,
    availableClips,
    socialAccounts: db.socialAccounts,
    user: db.user,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      clipId,
      platforms,
      platform,
      scheduledFor,
      caption,
      hashtags,
    } = body as {
      clipId: string;
      platforms?: SocialPlatform[];
      platform?: SocialPlatform;
      scheduledFor: string;
      caption: string;
      hashtags?: string[];
    };

    const targetPlatforms: SocialPlatform[] =
      Array.isArray(platforms) && platforms.length > 0
        ? platforms
        : platform
          ? [platform]
          : [];

    if (!clipId || targetPlatforms.length === 0 || !scheduledFor) {
      return NextResponse.json(
        { error: "clipId, at least one platform, and scheduledFor are required." },
        { status: 400 }
      );
    }

    const db = getDb();
    const clip = db.clips.find((c) => c.id === clipId);
    if (!clip) {
      return NextResponse.json({ error: "Selected clip not found." }, { status: 404 });
    }

    const cleanTags = Array.isArray(hashtags)
      ? hashtags.map((t) => t.replace(/^#/, "").trim()).filter(Boolean)
      : [];

    const nowIso = new Date().toISOString();
    const created: ScheduledPostRecord[] = mutateDb((state) => {
      const items: ScheduledPostRecord[] = targetPlatforms.map((plat) => ({
        id: uid("post"),
        userId: state.user.id,
        clipId,
        platform: plat,
        scheduledFor: new Date(scheduledFor).toISOString(),
        caption: caption?.trim() || clip.hookTitle,
        hashtags: cleanTags,
        status: "SCHEDULED",
        publishedUrl: null,
        createdAt: nowIso,
      }));
      state.scheduledPosts.push(...items);
      return items;
    });

    return NextResponse.json({ posts: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to schedule post" },
      { status: 500 }
    );
  }
}
