#!/usr/bin/env node
/**
 * Downloads the MediaPipe pose landmarker (lite) model and copies the tasks-vision wasm
 * runtime into apps/web/public so the browser can load them from our own origin
 * (no third-party requests during measurement).
 *
 * Model URL from the MediaPipe Pose Landmarker docs ("Models" section):
 * https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker
 *
 * Failure is non-fatal: manual measurement entry still works without the model.
 */
import { createWriteStream } from 'node:fs';
import { copyFile, mkdir, readdir, rename, stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'apps/web/public');
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task';
const MODEL_PATH = path.join(PUBLIC, 'models/pose_landmarker_lite.task');
const WASM_SRC = path.join(ROOT, 'node_modules/@mediapipe/tasks-vision/wasm');
const WASM_DEST = path.join(PUBLIC, 'mediapipe');
const MIN_MODEL_BYTES = 1_000_000;
const TIMEOUT_MS = 60_000;

const log = (msg) => process.stdout.write(`[fetch-models] ${msg}\n`);

async function exists(p, minBytes = 1) {
  try {
    return (await stat(p)).size >= minBytes;
  } catch {
    return false;
  }
}

async function fetchModel() {
  if (await exists(MODEL_PATH, MIN_MODEL_BYTES)) {
    log(`model present (${(await stat(MODEL_PATH)).size} bytes)`);
    return;
  }
  await mkdir(path.dirname(MODEL_PATH), { recursive: true });
  log(`downloading ${MODEL_URL}`);
  const res = await fetch(MODEL_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
  const tmp = `${MODEL_PATH}.part`;
  await pipeline(Readable.fromWeb(res.body), createWriteStream(tmp));
  const { size } = await stat(tmp);
  if (size < MIN_MODEL_BYTES) throw new Error(`model too small (${size} bytes)`);
  await rename(tmp, MODEL_PATH);
  log(`model saved (${size} bytes)`);
}

async function copyWasm() {
  await mkdir(WASM_DEST, { recursive: true });
  const files = (await readdir(WASM_SRC)).filter((f) => f.startsWith('vision_wasm'));
  for (const f of files) await copyFile(path.join(WASM_SRC, f), path.join(WASM_DEST, f));
  log(`copied ${files.length} wasm runtime files`);
}

try {
  await copyWasm();
} catch (err) {
  log(`WARNING: could not copy wasm runtime: ${err.message}`);
}
try {
  await fetchModel();
} catch (err) {
  log(
    `WARNING: model download failed (${err.message}). Camera measuring is unavailable; manual entry still works.`,
  );
}
