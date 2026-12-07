import { generateViralClipsForProject } from "@/lib/pipeline/ai";
import { mutateDb, getDb } from "@/lib/store";
import { uid } from "@/lib/utils";
import type { ClipRecord, ProjectStatus } from "@/types";

const globalForQueue = globalThis as unknown as {
  __ssembleActiveJobs?: Set<string>;
};

function getActiveJobs(): Set<string> {
  if (!globalForQueue.__ssembleActiveJobs) {
    globalForQueue.__ssembleActiveJobs = new Set();
  }
  return globalForQueue.__ssembleActiveJobs;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function updateProjectStage(
  projectId: string,
  status: ProjectStatus,
  progress: number,
  statusMessage: string
) {
  mutateDb((db) => {
    const project = db.projects.find((p) => p.id === projectId);
    if (!project) return;
    project.status = status;
    project.progress = progress;
    project.statusMessage = statusMessage;
    project.updatedAt = new Date().toISOString();
  });
}

/**
 * Non-blocking async background processing queue.
 * Returns immediately so HTTP POST /api/projects stays under ~100ms while
 * clients poll GET /api/projects/[id]/status for live stage progression:
 * QUEUED -> TRANSCRIBING -> FINDING_VIRAL_MOMENTS -> RENDERING -> READY
 */
export function enqueueProjectProcessing(projectId: string): void {
  const active = getActiveJobs();
  if (active.has(projectId)) return;
  active.add(projectId);

  // Fire-and-forget async worker loop (BullMQ drop-in compatible)
  void (async () => {
    try {
      const initialProject = getDb().projects.find((p) => p.id === projectId);
      if (!initialProject) return;

      // Stage 1: Queued
      updateProjectStage(projectId, "QUEUED", 8, "Ingesting media stream & extracting audio track...");
      await sleep(1100);

      // Stage 2: Transcribing
      updateProjectStage(
        projectId,
        "TRANSCRIBING",
        32,
        "Running Whisper word-level timestamp transcription..."
      );
      await sleep(1600);

      // Stage 3: Finding Viral Moments
      updateProjectStage(
        projectId,
        "FINDING_VIRAL_MOMENTS",
        62,
        "AI scoring hooks, retention peaks & emotional highs..."
      );

      const candidates = await generateViralClipsForProject({
        title: initialProject.title,
        sourceUrl: initialProject.sourceUrl,
        durationSeconds: initialProject.durationSeconds || 720,
        sourceLanguage: initialProject.sourceLanguage,
      });

      await sleep(1400);

      // Stage 4: Rendering
      updateProjectStage(
        projectId,
        "RENDERING",
        86,
        `Reframing ${initialProject.aspectRatio} active speaker & syncing animated captions...`
      );
      await sleep(1300);

      // Persist generated clips & mark READY
      mutateDb((db) => {
        const project = db.projects.find((p) => p.id === projectId);
        if (!project) return;

        const nowIso = new Date().toISOString();
        const newClips: ClipRecord[] = candidates.map((c, idx) => ({
          id: uid("clip"),
          projectId: project.id,
          title: c.title,
          viralityScore: c.viralityScore,
          viralityReason: c.viralityReason,
          startSeconds: c.startSeconds,
          endSeconds: c.endSeconds,
          durationSeconds: Number((c.endSeconds - c.startSeconds).toFixed(1)),
          videoUrl: project.videoUrl || "/media/demo-podcast.mp4",
          exportedUrl: null,
          thumbnailUrl: project.thumbnailUrl || "/media/thumb-podcast.svg",
          transcriptWords: c.transcriptWords,
          captionLanguage: project.captionLanguage || "en",
          translatedWords: {},
          captionTemplate: project.presetStyle || "BOLD",
          wordByWordHighlight: true,
          hookTitle: c.hookTitle,
          hookCta: c.hookCta,
          showHookBanner: true,
          hookPosition: "top",
          aiFaceTracking: true,
          splitScreenEnabled: idx === 1,
          splitScreenGameplay: idx === 1 ? "subway-parkour" : "drift-racing",
          autoZoomTransitions: true,
          bRollOverlay: false,
          bgMusicTrack: idx % 2 === 0 ? "upbeat-tech" : "lofi-focus",
          bgMusicVolume: 0.22,
          autoDucking: true,
          brandKitEnabled: true,
          brandKitId: db.brandKit.id,
          createdAt: nowIso,
          updatedAt: nowIso,
        }));

        // Remove any previous clips for this project before inserting
        db.clips = db.clips.filter((cl) => cl.projectId !== project.id);
        db.clips.push(...newClips);

        project.status = "READY";
        project.progress = 100;
        project.statusMessage = `${newClips.length} viral clips ready to edit & schedule`;
        project.updatedAt = nowIso;
      });
    } catch (err) {
      mutateDb((db) => {
        const project = db.projects.find((p) => p.id === projectId);
        if (!project) return;
        project.status = "FAILED";
        project.statusMessage = "Processing failed";
        project.errorMessage = err instanceof Error ? err.message : "Unknown pipeline error";
        project.updatedAt = new Date().toISOString();
      });
    } finally {
      active.delete(projectId);
    }
  })();
}
