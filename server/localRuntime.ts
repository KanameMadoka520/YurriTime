import path from "node:path";
import { ENV } from "./_core/env";
import { getLocalServerDataFilePath } from "./localDb";
import { getUploadsPublicRoot } from "./storage";
import {
  systemLocalRuntimeInfoSchema,
  type SystemLocalRuntimeInfo,
} from "../shared/system";

export function buildSystemLocalRuntimeInfo(): SystemLocalRuntimeInfo {
  const uploads = getUploadsPublicRoot();
  const localServerMode = ENV.useLocalServerData;
  const dataFile = localServerMode ? getLocalServerDataFilePath() : null;
  const backupDir = dataFile ? path.resolve(path.dirname(dataFile), "backups") : null;
  const uploadsDir = uploads.driver === "local" ? uploads.localDir ?? null : null;
  const notes: string[] = [];

  if (localServerMode) {
    notes.push("当前使用本地 server 模式，结构化数据会直接写入本机文件。");
  } else {
    notes.push("当前使用 MySQL / 服务端模式，结构化数据不会写入本地 JSON 文件。");
  }

  if (uploads.driver === "local" && uploadsDir) {
    notes.push("附件上传会直接写入本地目录，建议把该目录纳入你的同步或备份范围。");
  } else if (uploads.driver === "forge" || uploads.driver === "s3") {
    notes.push(
      `当前附件存储驱动为 ${uploads.driver}，附件不会写入本地 uploads 目录。`
    );
  }

  if (backupDir) {
    notes.push("本地整库快照默认写入 backups 目录。");
  }

  return systemLocalRuntimeInfoSchema.parse({
    localServerMode,
    storageDriver: uploads.driver,
    dataFile,
    backupDir,
    uploadsDir,
    notes,
  });
}
