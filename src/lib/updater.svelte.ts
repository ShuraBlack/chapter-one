import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { player } from "./player.svelte";

/** Release feed: latest.json of the newest GitHub release (see tauri.conf.json > plugins > updater). */
export const updater = $state({
  status: "idle" as "idle" | "checking" | "none" | "available" | "installing" | "error",
  version: "",
  progress: 0, // 0..1 while downloading
  error: "",
});
let pending: Update | null = null;

export async function checkForUpdate() {
  updater.status = "checking";
  try {
    pending = await check();
    updater.version = pending?.version ?? "";
    updater.status = pending ? "available" : "none";
  } catch (e) {
    updater.error = String(e);
    updater.status = "error";
  }
  return pending;
}

export async function installUpdate() {
  if (!pending) return;
  updater.status = "installing";
  updater.progress = 0;
  try {
    // The Windows installer closes the app, so keep the listening position first.
    await player.save();
    let total = 0;
    let done = 0;
    await pending.downloadAndInstall((e) => {
      if (e.event === "Started") total = e.data.contentLength ?? 0;
      else if (e.event === "Progress" && total) updater.progress = (done += e.data.chunkLength) / total;
    });
    await relaunch();
  } catch (e) {
    updater.error = String(e);
    updater.status = "error";
  }
}
