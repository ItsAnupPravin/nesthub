"use client";

import { useCallback, useEffect, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { useHouseholdStream } from "@/lib/useHouseholdStream";

interface PhotoItem {
  id: string;
  title: string;
  mimeType: string;
  sizeBytes: number;
  showInAmbient: boolean;
  createdAt: string;
}

export default function PhotosPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [household, setHousehold] = useState<{ name: string; timezone: string }>({
    name: "NestHub",
    timezone: "Europe/Stockholm",
  });
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadPhotos = useCallback(async () => {
    const meRes = await fetch("/api/v1/auth/me");
    if (!meRes.ok) {
      const err = await meRes.json().catch(() => ({ needsSetup: false }));
      setAuthenticated(false);
      setNeedsSetup(Boolean(err.needsSetup));
      return;
    }
    const meData = await meRes.json();
    setAuthenticated(true);
    setHousehold({
      name: meData.auth.householdName,
      timezone: meData.auth.householdTimezone,
    });

    const res = await fetch("/api/v1/photos");
    if (res.ok) {
      const data = await res.json();
      setPhotos(data.photos ?? []);
    }
  }, []);

  useEffect(() => {
    loadPhotos();
  }, [loadPhotos]);

  const sseConnected = useHouseholdStream(Boolean(authenticated), loadPhotos);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setError(null);
    setUploading(true);

    try {
      const form = new FormData();
      form.append("file", file);
      if (title.trim()) form.append("title", title.trim());
      form.append("showInAmbient", "true");

      const res = await fetch("/api/v1/photos", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Upload failed");
        return;
      }

      setTitle("");
      setFile(null);
      loadPhotos();
    } finally {
      setUploading(false);
    }
  }

  async function deletePhoto(id: string) {
    await fetch(`/api/v1/photos/${id}`, { method: "DELETE" });
    loadPhotos();
  }

  if (authenticated === null) {
    return (
      <div className="min-h-screen bg-nest-bg grid place-items-center text-nest-muted">
        Loading Memories...
      </div>
    );
  }

  if (!authenticated) {
    return <AuthGate needsSetup={needsSetup} onAuthenticated={loadPhotos} />;
  }

  return (
    <AppShell
      householdName={household.name}
      timezone={household.timezone}
      sseConnected={sseConnected}
    >
      <div className="space-y-6">
        <form
          onSubmit={handleUpload}
          className="bg-nest-surface border border-nest-line rounded-[18px] p-5 flex flex-wrap items-center gap-3"
        >
          <input
            type="text"
            placeholder="Photo caption (optional)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="flex-1 min-w-[200px] min-h-[44px] px-3.5 rounded-xl bg-nest-paper border border-nest-line"
          />
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="text-sm text-nest-muted"
          />
          <button
            type="submit"
            disabled={uploading || !file}
            className="min-h-[44px] px-4 rounded-xl bg-nest-accent text-white font-semibold flex items-center gap-2 disabled:opacity-50"
          >
            <ImagePlus className="w-4 h-4" />
            <span>{uploading ? "Uploading..." : "Add to album"}</span>
          </button>
          {error ? (
            <div className="w-full p-2.5 rounded-xl bg-nest-rose text-xs font-medium">
              {error}
            </div>
          ) : null}
        </form>

        <section>
          <h1 className="text-2xl font-serif font-medium tracking-tight mb-4">
            Household Memories ({photos.length})
          </h1>
          {photos.length === 0 ? (
            <div className="bg-nest-surface border border-nest-line rounded-[18px] p-8 text-center text-sm text-nest-muted">
              No photos uploaded yet. Upload JPEG, PNG, or WebP photos to show them on the Ambient Home frame.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {photos.map((photo) => (
                <article
                  key={photo.id}
                  className="bg-nest-surface border border-nest-line rounded-[18px] overflow-hidden"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/v1/photos/${photo.id}/file`}
                    alt={photo.title}
                    className="w-full h-52 object-cover"
                  />
                  <div className="p-4 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{photo.title}</div>
                      <div className="text-xs text-nest-muted">
                        {Math.round(photo.sizeBytes / 1024)} KB ·{" "}
                        {photo.showInAmbient ? "In Ambient Frame" : "Album only"}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deletePhoto(photo.id)}
                      className="min-h-[40px] min-w-[40px] rounded-xl border border-nest-line hover:bg-nest-rose grid place-items-center"
                      aria-label={`Delete ${photo.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
