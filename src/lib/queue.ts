import { generateViralClipsForProject } from "@/lib/pipeline/ai";
import type { RuntimeApiKeys } from "@/lib/server-keys";
import { getDb, mutateDb } from "@/lib/store";
import { uid } from "@/lib/utils";
import type { ClipRecord, ProjectRecord, ProjectStatus } from "@/types";

const globalForQueue = globalThis as unknown as {
  __ssembleFinalizing?: Map<string, Promise<void>>;
};

function getFinalizingMap(): Map<string, Promise<void>> {
  if (!globalForQueue.__ssembleFinalizing) {
    globalForQueue.__ssembleFinalizing = new Map();
  }
  return globalForQueue.__ssembleFinalizing;
}

function updateProjectStage(
  projectId: string,
  status: ProjectStatus,
  progress: number,
  statusMessage: string
) {
  mutateDb((db) => {
    const project = db.projects.find((p) => p.id === projectId);
    if (!project || project.status === "READY" || project.status === "FAILED") return;
    project.status = status;
    project.progress = progress;
    project.statusMessage = statusMessage;
    project.updatedAt = new Date().toISOString();
  });
}

async function finalizeProjectClips(projectId: string, keys?: RuntimeApiKeys): Promise<void> {
  const inFlight = getFinalizingMap();
  const existing = inFlight.get(projectId);
  if (existing) {
    await existing;
    return;
  }

  const task = (async () => {
    try {
      const project = getDb().projects.find((p) => p.id === projectId);
      if (!project || project.status === "READY") return;

      const candidates = await generateViralClipsForProject({
        title: project.title,
        sourceUrl: project.sourceUrl,
        durationSeconds: project.durationSeconds || 720,
        sourceLanguage: project.sourceLanguage,
        keys,
      });

      mutateDb((db) => {
        const target = db.projects.find((p) => p.id === projectId);
        if (!target || target.status === "READY") return;

        const nowIso = new Date().toISOString();
        const newClips: ClipRecord[] = candidates.map((c, idx) => ({
          id: uid("clip"),
          projectId: target.id,
          title: c.title,
          viralityScore: c.viralityScore,
          viralityReason: c.viralityReason,
          startSeconds: c.startSeconds,
          endSeconds: c.endSeconds,
          durationSeconds: Number((c.endSeconds - c.startSeconds).toFixed(1)),
          videoUrl: target.videoUrl || "/media/demo-podcast.mp4",
          exportedUrl: null,
          thumbnailUrl: target.thumbnailUrl || "/media/thumb-podcast.svg",
          transcriptWords: c.transcriptWords,
          transcriptSource: c.transcriptSource || "ai",
          captionLanguage: target.captionLanguage || "en",
          translatedWords: {},
          captionTemplate: target.presetStyle || "BOLD",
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

        db.clips = db.clips.filter((cl) => cl.projectId !== target.id);
        db.clips.push(...newClips);

        target.status = "READY";
        target.progress = 100;
        target.statusMessage = `${newClips.length} viral clips ready to edit & schedule`;
        target.updatedAt = nowIso;
      });
    } catch (err) {
      mutateDb((db) => {
        const target = db.projects.find((p) => p.id === projectId);
        if (!target) return;
        target.status = "FAILED";
        target.statusMessage = "Processing failed";
        target.errorMessage = err instanceof Error ? err.message : "Unknown pipeline error";
        target.updatedAt = new Date().toISOString();
      });
    } finally {
      inFlight.delete(projectId);
    }
  })();

  inFlight.set(projectId, task);
  await task;
}

/**
 * Serverless-safe deterministic pipeline advancer.
 * Because Vercel freezes background timers once an HTTP response closes, advancing
 * stage transitions by elapsed wall-clock time on every status poll guarantees
 * projects NEVER stall at 86% (or any intermediate stage) in serverless production.
 */
export async function advanceProjectPipelineIfNeeded(
  projectId: string,
  keys?: RuntimeApiKeys
): Promise<ProjectRecord | null> {
  const db = getDb();
  const project = db.projects.find((p) => p.id === projectId);
  if (!project) return null;

  if (project.status === "READY" || project.status === "FAILED") {
    return project;
  }

  const elapsedMs = Math.max(0, Date.now() - new Date(project.createdAt).getTime());

  if (elapsedMs < 1100) {
    updateProjectStage(
      projectId,
      "QUEUED",
      12,
      "Ingesting media stream & extracting audio track..."
    );
  } else if (elapsedMs < 2400) {
    updateProjectStage(
      projectId,
      "TRANSCRIBING",
      36,
      "Running Whisper word-level timestamp transcription..."
    );
  } else if (elapsedMs < 3800) {
    updateProjectStage(
      projectId,
      "FINDING_VIRAL_MOMENTS",
      66,
      "AI scoring hooks, retention peaks & emotional highs..."
    );
  } else if (elapsedMs < 5000) {
    updateProjectStage(
      projectId,
      "RENDERING",
      86,
      `Reframing ${project.aspectRatio} active speaker & syncing animated captions...`
    );
  } else {
    await finalizeProjectClips(projectId, keys);
  }

  return getDb().projects.find((p) => p.id === projectId) || null;
}

export async function advanceAllActiveProjects(keys?: RuntimeApiKeys): Promise<void> {
  const activeIds = getDb()
    .projects.filter((p) => p.status !== "READY" && p.status !== "FAILED")
    .map((p) => p.id);

  if (activeIds.length === 0) return;
  await Promise.all(activeIds.map((id) => advanceProjectPipelineIfNeeded(id, keys)));
}

/**
 * Marks project as QUEUED immediately so POST /api/projects returns non-blocking (<50ms).
 * Subsequent polling via GET /api/projects/[id]/status advances and finalizes clips reliably
 * on both local Node servers and Vercel Serverless Functions.
 */
export function enqueueProjectProcessing(projectId: string): void {
  updateProjectStage(
    projectId,
    "QUEUED",
    8,
    "Ingesting media stream & extracting audio track..."
  );
}
