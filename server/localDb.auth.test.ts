import fs from "node:fs";
import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { COOKIE_NAME } from "../shared/const";
import type { TrpcContext } from "./_core/context";

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "yurri-local-auth-"));
process.env.LOCAL_SERVER_DATA_FILE = path.join(
  tempDir,
  "local-server-data.json"
);
process.env.LOCAL_UPLOAD_DIR = path.join(tempDir, "uploads");

const localDbPromise = import("./localDb");
const appRouterPromise = import("./routers").then(module => module.appRouter);

function createProtectedContext(
  user: NonNullable<TrpcContext["user"]>
): TrpcContext {
  return {
    user,
    req: {
      protocol: "http",
      headers: {},
    } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

function writeUpload(fileKey: string, content: string) {
  const absolutePath = path.join(process.env.LOCAL_UPLOAD_DIR!, fileKey);
  fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
  fs.writeFileSync(absolutePath, content);
  return absolutePath;
}

function sha256Text(content: string) {
  return createHash("sha256").update(Buffer.from(content)).digest("hex");
}

describe("local multi-user auth", () => {
  afterAll(() => {
    delete process.env.LOCAL_SERVER_DATA_FILE;
    delete process.env.LOCAL_UPLOAD_DIR;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it(
    "registers the first local account as admin and authenticates via cookie",
    async () => {
      const localDb = await localDbPromise;
      const { token, user } = await localDb.registerLocalAuthUser({
        username: "alice",
        name: "Alice",
        password: "secret123",
      });

      expect(user.role).toBe("admin");

      const authed = await localDb.authenticateLocalRequest({
        headers: {
          cookie: `${COOKIE_NAME}=${token}`,
        },
      } as any);

      expect(authed?.openId).toBe(user.openId);

      await localDb.logoutLocalRequest({
        headers: {
          cookie: `${COOKIE_NAME}=${token}`,
        },
      } as any);

      const afterLogout = await localDb.authenticateLocalRequest({
        headers: {
          cookie: `${COOKIE_NAME}=${token}`,
        },
      } as any);

      expect(afterLogout).toBeNull();
    },
    120000
  );

  it("supports registering a second independent local account", async () => {
    const localDb = await localDbPromise;

    await localDb.registerLocalAuthUser({
      username: "bob",
      name: "Bob",
      password: "secret456",
    });

    const users = await localDb.listLocalAuthUsers();

    expect(users.map(user => user.username)).toEqual(["alice", "bob"]);
    expect(users.find(user => user.username === "bob")?.role).toBe("user");
  });

  it("stores custom records per user", async () => {
    const localDb = await localDbPromise;
    const alice = await localDb.getUserByOpenId("local:alice");
    const bob = await localDb.getUserByOpenId("local:bob");

    expect(alice).toBeTruthy();
    expect(bob).toBeTruthy();

    await localDb.addCustomRecord({
      userId: alice!.id,
      date: "2026-04-07",
      recordType: "weight",
      title: "Morning weight",
      value: 62.5,
      unit: "kg",
      tags: JSON.stringify(["health"]),
      notes: "before breakfast",
    });

    const aliceRecords = await localDb.getCustomRecords(alice!.id);
    const bobRecords = await localDb.getCustomRecords(bob!.id);

    expect(aliceRecords).toHaveLength(1);
    expect(bobRecords).toHaveLength(0);
    expect(aliceRecords[0]?.recordType).toBe("weight");
  });

  it("updates contest and sleep records for the owning user", async () => {
    const localDb = await localDbPromise;
    const alice = await localDb.getUserByOpenId("local:alice");

    expect(alice).toBeTruthy();

    const contest = await localDb.addContest({
      userId: alice!.id,
      date: "2026-04-08",
      platform: "codeforces",
      type: "Div.2",
      solved: 2,
      ratingBefore: 1200,
      ratingAfter: 1210,
      ratingChange: 10,
      notes: "initial",
    });

    await localDb.updateContest(contest.id, alice!.id, {
      solved: 4,
      notes: "updated",
    });

    const updatedContest = (await localDb.getContests(alice!.id)).find(
      item => item.id === contest.id
    );

    expect(updatedContest?.solved).toBe(4);
    expect(updatedContest?.notes).toBe("updated");

    const sleep = await localDb.addSleepRecord({
      userId: alice!.id,
      date: "2026-04-08",
      bedTime: "23:30",
      wakeTime: "07:00",
      napMinutes: 0,
      quality: 3,
    });

    await localDb.updateSleepRecord(sleep.id, alice!.id, {
      quality: 5,
      napMinutes: 20,
    });

    const updatedSleep = (await localDb.getSleepRecords(alice!.id)).find(
      item => item.id === sleep.id
    );

    expect(updatedSleep?.quality).toBe(5);
    expect(updatedSleep?.napMinutes).toBe(20);
  });

  it("exports, imports, and restores local backup snapshots", async () => {
    const localDb = await localDbPromise;
    const alice = await localDb.getUserByOpenId("local:alice");
    const bob = await localDb.getUserByOpenId("local:bob");

    expect(alice).toBeTruthy();
    expect(bob).toBeTruthy();

    const aliceFileKey = `${alice!.id}-files/alice-note.txt`;
    writeUpload(aliceFileKey, "alice attachment v1");
    await localDb.addUserFile({
      userId: alice!.id,
      filename: "alice-note.txt",
      fileKey: aliceFileKey,
      url: `/uploads/${aliceFileKey}`,
      mimeType: "text/plain",
      size: 19,
      category: "note",
      notes: "alice attachment",
    });

    const exported = await localDb.exportUserData(alice!.id);
    expect(exported.version).toBe(2);
    expect(
      "attachments" in exported && exported.attachments.files
    ).toHaveLength(1);
    expect(
      "attachments" in exported && exported.attachments.files[0]?.contentBase64
    ).toBe(Buffer.from("alice attachment v1").toString("base64"));
    await localDb.importUserData(bob!.id, exported, "merge");

    const bobContests = await localDb.getContests(bob!.id);
    expect(bobContests.length).toBeGreaterThan(0);
    const bobFiles = await localDb.getUserFiles(bob!.id);
    expect(bobFiles).toHaveLength(1);
    expect(bobFiles[0]?.fileKey).not.toBe(aliceFileKey);
    expect(
      await localDb.getUserFileByKey(bobFiles[0]!.fileKey, bob!.id)
    ).toMatchObject({
      userId: bob!.id,
      fileKey: bobFiles[0]!.fileKey,
    });
    expect(
      await localDb.getUserFileByKey(bobFiles[0]!.fileKey, alice!.id)
    ).toBeNull();
    expect(
      await localDb.getUserFileByKey("missing-files/note.txt", bob!.id)
    ).toBeNull();
    expect(
      fs.readFileSync(
        path.join(process.env.LOCAL_UPLOAD_DIR!, bobFiles[0]!.fileKey),
        "utf-8"
      )
    ).toBe("alice attachment v1");

    const diffRecord = await localDb.addCustomRecord({
      userId: alice!.id,
      date: "2026-04-08",
      recordType: "diff-test",
      title: "Snapshot diff baseline",
      value: 1,
      unit: "point",
      tags: JSON.stringify(["diff"]),
      notes: "before backup",
    });
    const restoreOnlyRecord = await localDb.addCustomRecord({
      userId: alice!.id,
      date: "2026-04-08",
      recordType: "diff-test",
      title: "Snapshot restore-only baseline",
      value: 2,
      unit: "point",
      tags: JSON.stringify(["diff"]),
      notes: "exists only in backup after deletion",
    });
    const beforeBackupCount = (await localDb.getCustomRecords(alice!.id))
      .length;
    const backup = await localDb.createLocalBackup("test");
    const inspection = await localDb.inspectLocalBackup(backup.filename);
    const portablePayload = await localDb.exportLocalBackupPayload(
      backup.filename
    );
    const portableCopy = await localDb.importLocalBackupPayload(
      portablePayload,
      "portable copy"
    );
    const labeledBackup = await localDb.createLocalBackup(
      "Before Import / AI?"
    );
    const unicodeBackup = await localDb.createLocalBackup("导入前 / AI");

    expect(backup.filename.endsWith(".json")).toBe(true);
    expect(portableCopy.filename.endsWith("-portable-copy.json")).toBe(true);
    expect(labeledBackup.filename.endsWith("-before-import-ai.json")).toBe(
      true
    );
    expect(unicodeBackup.filename.endsWith("-导入前-ai.json")).toBe(true);
    expect((await localDb.listLocalBackups()).length).toBeGreaterThan(0);
    expect(inspection).toEqual(
      expect.objectContaining({
        filename: backup.filename,
        archiveType: "archive",
        storeVersion: expect.any(Number),
        counts: expect.objectContaining({
          users: 2,
          userFiles: 2,
          totalStructuredRecords: expect.any(Number),
        }),
        currentCounts: expect.objectContaining({
          users: 2,
          userFiles: 2,
          totalStructuredRecords: expect.any(Number),
        }),
        countDeltas: expect.objectContaining({
          users: 0,
          userFiles: 0,
          totalStructuredRecords: 0,
        }),
        recordDiff: expect.objectContaining({
          totals: expect.objectContaining({
            addedInBackup: 0,
            missingFromBackup: 0,
            changed: 0,
          }),
          modules: expect.any(Array),
        }),
        attachments: expect.objectContaining({
          supported: true,
          mode: "embedded",
          totalFiles: 2,
          embeddedFiles: 2,
          missingFiles: 0,
        }),
      })
    );
    expect(await localDb.inspectLocalBackup(portableCopy.filename)).toEqual(
      expect.objectContaining({
        filename: portableCopy.filename,
        archiveType: "archive",
        attachments: expect.objectContaining({
          embeddedFiles: 2,
        }),
      })
    );
    await expect(
      localDb.importLocalBackupPayload(exported, "wrong-package")
    ).rejects.toThrow("Unsupported local backup package format");

    const unsafePayload = JSON.parse(JSON.stringify(portablePayload));
    unsafePayload.store.userFiles[0].fileKey = "../evil.txt";
    unsafePayload.attachments.files[0].fileKey = "../evil.txt";
    await expect(
      localDb.importLocalBackupPayload(unsafePayload, "unsafe-package")
    ).rejects.toThrow("Unsafe backup file key");
    await expect(
      localDb.exportLocalBackupPayload("../local-server-data.json")
    ).rejects.toThrow("Illegal backup filename");
    const backupDir = path.join(tempDir, "backups");
    fs.writeFileSync(path.join(backupDir, "invalid-empty.json"), "{}");
    fs.writeFileSync(
      path.join(backupDir, "invalid-user-export.json"),
      JSON.stringify(exported)
    );
    fs.mkdirSync(path.join(backupDir, "not-a-file.json"), {
      recursive: true,
    });
    await expect(
      localDb.inspectLocalBackup("invalid-empty.json")
    ).rejects.toThrow("Unsupported local backup package format");
    await expect(
      localDb.restoreLocalBackup("invalid-empty.json")
    ).rejects.toThrow("Unsupported local backup package format");
    await expect(
      localDb.inspectLocalBackup("invalid-user-export.json")
    ).rejects.toThrow("Unsupported local backup package format");
    await expect(
      localDb.restoreLocalBackup("invalid-user-export.json")
    ).rejects.toThrow("Unsupported local backup package format");
    await expect(localDb.inspectLocalBackup("not-a-file.json")).rejects.toThrow(
      "Backup path is not a file"
    );
    await expect(localDb.restoreLocalBackup("not-a-file.json")).rejects.toThrow(
      "Backup path is not a file"
    );
    await expect(
      localDb.exportLocalBackupPayload("not-a-file.json")
    ).rejects.toThrow("Backup path is not a file");

    const externalBackupPath = path.join(tempDir, "external-backup.json");
    const symlinkBackupPath = path.join(backupDir, "linked-external.json");
    fs.writeFileSync(externalBackupPath, "{}", "utf-8");
    let symlinkCreated = false;
    try {
      fs.symlinkSync(externalBackupPath, symlinkBackupPath, "file");
      symlinkCreated = true;
    } catch {
      symlinkCreated = false;
    }

    if (symlinkCreated) {
      await expect(
        localDb.inspectLocalBackup("linked-external.json")
      ).rejects.toThrow("Backup path is not a file");
      await expect(
        localDb.restoreLocalBackup("linked-external.json")
      ).rejects.toThrow("Backup path is not a file");
      await expect(
        localDb.exportLocalBackupPayload("linked-external.json")
      ).rejects.toThrow("Backup path is not a file");
      await expect(
        localDb.deleteLocalBackup("linked-external.json")
      ).rejects.toThrow("Backup path is not a file");
      expect(
        (await localDb.listLocalBackups()).some(
          item => item.filename === "linked-external.json"
        )
      ).toBe(false);
      fs.rmSync(symlinkBackupPath, { force: true });
    }
    fs.rmSync(externalBackupPath, { force: true });

    await localDb.deleteLocalBackup(labeledBackup.filename);
    await localDb.deleteLocalBackup(unicodeBackup.filename);
    await localDb.deleteLocalBackup(portableCopy.filename);
    expect(
      (await localDb.listLocalBackups()).some(
        item => item.filename === labeledBackup.filename
      )
    ).toBe(false);
    expect(
      (await localDb.listLocalBackups()).some(
        item => item.filename === unicodeBackup.filename
      )
    ).toBe(false);
    expect(
      fs.existsSync(path.join(process.env.LOCAL_UPLOAD_DIR!, aliceFileKey))
    ).toBe(true);
    await expect(
      localDb.deleteLocalBackup("../local-server-data.json")
    ).rejects.toThrow("Illegal backup filename");

    await localDb.updateCustomRecord(diffRecord.id, alice!.id, {
      title: "Snapshot diff changed current",
      notes: "after backup",
    });
    await localDb.deleteCustomRecord(restoreOnlyRecord.id, alice!.id);
    await localDb.addCustomRecord({
      userId: alice!.id,
      date: "2026-04-09",
      recordType: "reading",
      title: "Extra import test entry",
      value: 30,
      unit: "pages",
      tags: JSON.stringify(["book"]),
      notes: "temporary",
    });
    await localDb.addCustomRecord({
      userId: alice!.id,
      date: "2026-04-09",
      recordType: "reading",
      title: "Second current-only entry",
      value: 5,
      unit: "pages",
      tags: JSON.stringify(["book"]),
      notes: "temporary",
    });

    expect((await localDb.getCustomRecords(alice!.id)).length).toBe(
      beforeBackupCount + 1
    );
    const impactInspection = await localDb.inspectLocalBackup(backup.filename);
    expect(impactInspection.currentCounts.customRecords).toBe(
      impactInspection.counts.customRecords + 1
    );
    expect(impactInspection.countDeltas.customRecords).toBe(-1);
    expect(impactInspection.countDeltas.totalStructuredRecords).toBe(-1);
    expect(impactInspection.recordDiff.totals.addedInBackup).toBe(1);
    expect(impactInspection.recordDiff.totals.missingFromBackup).toBe(2);
    expect(impactInspection.recordDiff.totals.changed).toBe(1);
    const customRecordDiff = impactInspection.recordDiff.modules.find(
      module => module.key === "customRecords"
    );
    expect(customRecordDiff).toEqual(
      expect.objectContaining({
        addedInBackup: 1,
        missingFromBackup: 2,
        changed: 1,
      })
    );
    expect(
      customRecordDiff?.addedExamples.some(example =>
        example.label.includes("Snapshot restore-only baseline")
      )
    ).toBe(true);
    expect(
      customRecordDiff?.missingExamples.some(example =>
        example.label.includes("Extra import test entry")
      )
    ).toBe(true);
    expect(
      customRecordDiff?.changedExamples.some(
        example =>
          example.currentLabel?.includes("Snapshot diff changed current") &&
          example.backupLabel?.includes("Snapshot diff baseline")
      )
    ).toBe(true);

    fs.writeFileSync(
      path.join(process.env.LOCAL_UPLOAD_DIR!, aliceFileKey),
      "mutated"
    );

    await localDb.restoreLocalBackup(backup.filename);

    expect((await localDb.getCustomRecords(alice!.id)).length).toBe(
      beforeBackupCount
    );
    expect(
      fs.readFileSync(
        path.join(process.env.LOCAL_UPLOAD_DIR!, aliceFileKey),
        "utf-8"
      )
    ).toBe("alice attachment v1");
  }, 60000);

  it("rolls back store and uploads when archive attachment restore swap fails", async () => {
    const localDb = await localDbPromise;
    const alice = await localDb.getUserByOpenId("local:alice");

    expect(alice).toBeTruthy();

    const fileKey = `${alice!.id}-files/restore-atomic-note.txt`;
    writeUpload(fileKey, "backup attachment");
    await localDb.addUserFile({
      userId: alice!.id,
      filename: "restore-atomic-note.txt",
      fileKey,
      url: `/uploads/${fileKey}`,
      mimeType: "text/plain",
      size: "backup attachment".length,
      category: "note",
      notes: "restore atomicity baseline",
    });
    const backup = await localDb.createLocalBackup("atomic-restore");
    const currentOnlyRecord = await localDb.addCustomRecord({
      userId: alice!.id,
      date: "2026-04-09",
      recordType: "restore-atomicity",
      title: "Current-only restore rollback record",
      value: null,
      unit: "",
      tags: JSON.stringify(["restore"]),
      notes: "must survive failed restore",
    });
    fs.writeFileSync(
      path.join(process.env.LOCAL_UPLOAD_DIR!, fileKey),
      "current attachment"
    );

    const originalRenameSync = fs.renameSync;
    const renameSpy = vi
      .spyOn(fs, "renameSync")
      .mockImplementation((oldPath, newPath) => {
        if (String(oldPath).includes(".uploads-restore-")) {
          throw new Error("simulated upload swap failure");
        }
        return originalRenameSync(oldPath, newPath);
      });

    try {
      await expect(localDb.restoreLocalBackup(backup.filename)).rejects.toThrow(
        "simulated upload swap failure"
      );
    } finally {
      renameSpy.mockRestore();
    }

    expect(
      (await localDb.getCustomRecords(alice!.id)).some(
        record => record.id === currentOnlyRecord.id
      )
    ).toBe(true);
    expect(
      fs.readFileSync(
        path.join(process.env.LOCAL_UPLOAD_DIR!, fileKey),
        "utf-8"
      )
    ).toBe("current attachment");
  }, 20000);

  it("rejects unsafe file keys in user data imports", async () => {
    const localDb = await localDbPromise;
    const bob = await localDb.getUserByOpenId("local:bob");

    expect(bob).toBeTruthy();

    const basePayload = {
      version: 2,
      exportedAt: "2026-04-09T00:00:00.000Z",
      user: {
        openId: "local:malicious",
        name: "Malicious",
        email: null,
        role: "user",
      },
      data: {
        contests: [],
        problems: [],
        customRecords: [],
        dailyGoals: [],
        scheduleBlocks: [],
        pomodoroSessions: [],
        sleepRecords: [],
        userSettings: [],
        userFiles: [
          {
            filename: "evil.txt",
            fileKey: "safe-files/evil.txt",
            url: "/uploads/safe-files/evil.txt",
            mimeType: "text/plain",
            size: 4,
            category: null,
            notes: null,
            createdAt: "2026-04-09T00:00:00.000Z",
          },
        ],
      },
      attachments: {
        mode: "embedded",
        totalFiles: 1,
        totalBytes: 4,
        files: [
          {
            fileKey: "safe-files/evil.txt",
            filename: "evil.txt",
            size: 4,
            contentBase64: Buffer.from("evil").toString("base64"),
            missing: false,
          },
        ],
      },
      warnings: [],
    };

    const unsafeUserFilePayload = JSON.parse(JSON.stringify(basePayload));
    unsafeUserFilePayload.data.userFiles[0].fileKey = "../evil.txt";
    await expect(
      localDb.importUserData(bob!.id, unsafeUserFilePayload, "merge")
    ).rejects.toThrow("Unsafe backup file key");

    const unsafeAttachmentPayload = JSON.parse(JSON.stringify(basePayload));
    unsafeAttachmentPayload.attachments.files[0].fileKey = "/tmp/evil.txt";
    await expect(
      localDb.importUserData(bob!.id, unsafeAttachmentPayload, "merge")
    ).rejects.toThrow("Unsafe backup file key");

    const duplicateUserFilePayload = JSON.parse(JSON.stringify(basePayload));
    duplicateUserFilePayload.data.userFiles.push({
      ...duplicateUserFilePayload.data.userFiles[0],
      filename: "evil-copy.txt",
    });
    await expect(
      localDb.importUserData(bob!.id, duplicateUserFilePayload, "merge")
    ).rejects.toThrow("Duplicate backup file key");

    const canonicalDuplicateUserFilePayload = JSON.parse(
      JSON.stringify(basePayload)
    );
    canonicalDuplicateUserFilePayload.data.userFiles.push({
      ...canonicalDuplicateUserFilePayload.data.userFiles[0],
      filename: "evil-canonical-copy.txt",
      fileKey: "safe-files/./evil.txt",
    });
    await expect(
      localDb.importUserData(
        bob!.id,
        canonicalDuplicateUserFilePayload,
        "merge"
      )
    ).rejects.toThrow("Duplicate backup file key");

    const duplicateAttachmentPayload = JSON.parse(JSON.stringify(basePayload));
    duplicateAttachmentPayload.attachments.files.push({
      ...duplicateAttachmentPayload.attachments.files[0],
      filename: "evil-copy.txt",
    });
    await expect(
      localDb.importUserData(bob!.id, duplicateAttachmentPayload, "merge")
    ).rejects.toThrow("Duplicate backup file key");

    const canonicalDuplicateAttachmentPayload = JSON.parse(
      JSON.stringify(basePayload)
    );
    canonicalDuplicateAttachmentPayload.attachments.files.push({
      ...canonicalDuplicateAttachmentPayload.attachments.files[0],
      filename: "evil-canonical-copy.txt",
      fileKey: "safe-files//evil.txt",
    });
    await expect(
      localDb.importUserData(
        bob!.id,
        canonicalDuplicateAttachmentPayload,
        "merge"
      )
    ).rejects.toThrow("Duplicate backup file key");

    const invalidBase64Payload = JSON.parse(JSON.stringify(basePayload));
    invalidBase64Payload.attachments.files[0].contentBase64 = "not base64";
    await expect(
      localDb.importUserData(bob!.id, invalidBase64Payload, "merge")
    ).rejects.toThrow("Invalid backup attachment content");

    const nonCanonicalBase64Payload = JSON.parse(JSON.stringify(basePayload));
    nonCanonicalBase64Payload.attachments.files[0].contentBase64 = "AAB=";
    nonCanonicalBase64Payload.attachments.files[0].size = 2;
    await expect(
      localDb.importUserData(bob!.id, nonCanonicalBase64Payload, "merge")
    ).rejects.toThrow("Invalid backup attachment content");

    const invalidMissingFlagPayload = JSON.parse(JSON.stringify(basePayload));
    invalidMissingFlagPayload.attachments.files[0].missing = "false";
    await expect(
      localDb.importUserData(bob!.id, invalidMissingFlagPayload, "merge")
    ).rejects.toThrow("Invalid backup attachment missing flag");

    const invalidSizePayload = JSON.parse(JSON.stringify(basePayload));
    invalidSizePayload.attachments.files[0].size = -1;
    await expect(
      localDb.importUserData(bob!.id, invalidSizePayload, "merge")
    ).rejects.toThrow("Invalid backup attachment size");

    const mismatchedSizePayload = JSON.parse(JSON.stringify(basePayload));
    mismatchedSizePayload.attachments.files[0].size = 999;
    await expect(
      localDb.importUserData(bob!.id, mismatchedSizePayload, "merge")
    ).rejects.toThrow("Invalid backup attachment size");

    const mismatchedShaPayload = JSON.parse(JSON.stringify(basePayload));
    mismatchedShaPayload.attachments.files[0].sha256 = sha256Text("other");
    await expect(
      localDb.importUserData(bob!.id, mismatchedShaPayload, "merge")
    ).rejects.toThrow("Mismatched backup attachment fingerprint");
  }, 20000);

  it("validates user imports before creating a pre-import backup", async () => {
    const localDb = await localDbPromise;
    const appRouter = await appRouterPromise;
    const bob = await localDb.getUserByOpenId("local:bob");

    expect(bob).toBeTruthy();

    const caller = appRouter.createCaller(
      createProtectedContext(bob as NonNullable<TrpcContext["user"]>)
    );
    const beforeBackups = await localDb.listLocalBackups();
    const invalidPayload = {
      version: 2,
      exportedAt: "2026-04-09T00:00:00.000Z",
      user: {
        openId: "local:malicious",
        name: "Malicious",
        email: null,
        role: "user",
      },
      data: {
        contests: [],
        problems: [],
        customRecords: [],
        dailyGoals: [],
        scheduleBlocks: [],
        pomodoroSessions: [],
        sleepRecords: [],
        userSettings: [],
        userFiles: [
          {
            filename: "evil.txt",
            fileKey: "safe-files/evil.txt",
            url: "/uploads/safe-files/evil.txt",
            mimeType: "text/plain",
            size: 4,
            category: null,
            notes: null,
            createdAt: "2026-04-09T00:00:00.000Z",
          },
        ],
      },
      attachments: {
        mode: "embedded",
        totalFiles: 1,
        totalBytes: 4,
        files: [
          {
            fileKey: "../evil.txt",
            filename: "evil.txt",
            size: 4,
            contentBase64: Buffer.from("evil").toString("base64"),
            missing: false,
          },
        ],
      },
      warnings: [],
    };

    await expect(
      caller.dataSafety.importMine({
        payload: invalidPayload,
        mode: "merge",
      })
    ).rejects.toThrow("Unsafe backup file key");

    const afterBackups = await localDb.listLocalBackups();
    expect(afterBackups.map(item => item.filename)).toEqual(
      beforeBackups.map(item => item.filename)
    );
  }, 60000);

  it("reports current-user import impact counts", async () => {
    const localDb = await localDbPromise;
    const appRouter = await appRouterPromise;
    const { user: source } = await localDb.registerLocalAuthUser({
      username: "counts-source",
      name: "Counts Source",
      password: "secret789",
    });
    await localDb.addProblem({
      userId: source.id,
      date: "2026-05-05",
      title: "impact count problem",
      difficulty: 1200,
      status: "AC",
    });
    await localDb.addCustomRecord({
      userId: source.id,
      date: "2026-05-05",
      recordType: "note",
      title: "impact count note",
      value: 1,
      unit: "item",
      tags: null,
      notes: null,
    });
    await localDb.setUserSetting(source.id, "theme", "dark");
    const impactFileKey = `${source.id}-files/impact-count.txt`;
    writeUpload(impactFileKey, "impact count");
    await localDb.addUserFile({
      userId: source.id,
      filename: "impact-count.txt",
      fileKey: impactFileKey,
      url: `/uploads/${impactFileKey}`,
      mimeType: "text/plain",
      size: 12,
      category: "note",
      notes: null,
    });

    const caller = appRouter.createCaller(
      createProtectedContext(source as NonNullable<TrpcContext["user"]>)
    );
    const counts = await caller.dataSafety.currentUserImportCounts();

    expect(counts.problems).toBe(1);
    expect(counts.customRecords).toBe(1);
    expect(counts.userSettings).toBe(1);
    expect(counts.settingKeys).toEqual(["theme"]);
    expect(counts.userFiles).toBe(1);
    expect(counts.totalStructuredRecords).toBe(2);
  }, 20000);

  it("redacts AI provider API keys from user export and never restores imported keys", async () => {
    const localDb = await localDbPromise;
    const { user: source } = await localDb.registerLocalAuthUser({
      username: "ai-export-source",
      name: "AI Export Source",
      password: "secret789",
    });
    const { user: target } = await localDb.registerLocalAuthUser({
      username: "ai-export-target",
      name: "AI Export Target",
      password: "secret789",
    });
    const aiConfig = {
      enabled: true,
      providerType: "openai-responses",
      providerLabel: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "sk-secret-export-key",
      model: "gpt-4.1-mini",
      anthropicVersion: "2023-06-01",
      extraHeadersJson: "",
      systemPrompt: "",
      temperature: 0.2,
    };
    await localDb.setUserSetting(
      source.id,
      "ai-config-v1",
      JSON.stringify(aiConfig)
    );

    const exported = await localDb.exportUserData(source.id);
    const exportedJson = JSON.stringify(exported);
    const exportedAiSetting = exported.data.userSettings.find(
      setting => setting.key === "ai-config-v1"
    );

    expect(exportedJson).not.toContain("sk-secret-export-key");
    expect(exportedAiSetting?.value).toContain(
      "__YURRITIME_REDACTED_SECRET__"
    );
    expect(exportedAiSetting?.value).toContain("gpt-4.1-mini");

    await localDb.importUserData(target.id, exported, "merge");

    const importedAiConfig = JSON.parse(
      (await localDb.getUserSetting(target.id, "ai-config-v1")) ?? "{}"
    );
    expect(importedAiConfig.model).toBe("gpt-4.1-mini");
    expect(importedAiConfig.apiKey).toBe("");

    const legacyPayload = JSON.parse(JSON.stringify(exported));
    legacyPayload.data.userSettings = [
      {
        key: "ai-config-v1",
        value: JSON.stringify({
          ...aiConfig,
          apiKey: "sk-legacy-import-key",
          model: "legacy-model",
        }),
      },
    ];

    await localDb.importUserData(target.id, legacyPayload, "merge");

    const legacyImportedAiConfig = JSON.parse(
      (await localDb.getUserSetting(target.id, "ai-config-v1")) ?? "{}"
    );
    expect(legacyImportedAiConfig.model).toBe("legacy-model");
    expect(legacyImportedAiConfig.apiKey).toBe("");
  }, 20000);

  it("audits local backups with per-file failures", async () => {
    const localDb = await localDbPromise;
    const appRouter = await appRouterPromise;
    const alice = await localDb.getUserByOpenId("local:alice");

    expect(alice).toBeTruthy();

    const backup = await localDb.createLocalBackup("audit-ok");
    const brokenFilename = "9999-01-01T00-00-00-000Z-broken-audit.json";
    const brokenPath = path.join(tempDir, "backups", brokenFilename);
    fs.writeFileSync(brokenPath, "{", "utf-8");

    try {
      const caller = appRouter.createCaller(
        createProtectedContext(alice as NonNullable<TrpcContext["user"]>)
      );
      const report = await caller.dataSafety.auditBackups();
      const okItem = report.items.find(
        item => item.filename === backup.filename
      );
      const failedItem = report.items.find(
        item => item.filename === brokenFilename
      );

      expect(report.total).toBeGreaterThanOrEqual(2);
      expect(report.failedCount).toBeGreaterThanOrEqual(1);
      expect(okItem?.status).not.toBe("failed");
      expect(failedItem).toMatchObject({
        filename: brokenFilename,
        status: "failed",
        statusLabel: "审计失败",
      });
      expect(failedItem?.error).toBeTruthy();
    } finally {
      fs.rmSync(brokenPath, { force: true });
    }
  }, 20000);

  it("lists only completed backup json files", async () => {
    const localDb = await localDbPromise;
    const backup = await localDb.createLocalBackup("atomic-list");
    const backupDir = path.join(tempDir, "backups");

    expect(
      fs.readdirSync(backupDir).filter(filename => filename.endsWith(".tmp"))
    ).toEqual([]);

    fs.writeFileSync(path.join(backupDir, ".dangling.json.tmp"), "{}", "utf-8");
    fs.mkdirSync(path.join(backupDir, "directory.json"), { recursive: true });

    try {
      const backups = await localDb.listLocalBackups();
      const filenames = backups.map(item => item.filename);

      expect(filenames).toContain(backup.filename);
      expect(filenames).not.toContain(".dangling.json.tmp");
      expect(filenames).not.toContain("directory.json");
    } finally {
      fs.rmSync(path.join(backupDir, ".dangling.json.tmp"), { force: true });
      fs.rmSync(path.join(backupDir, "directory.json"), {
        recursive: true,
        force: true,
      });
    }
  }, 15000);

  it("does not overwrite backups created in the same millisecond with the same label", async () => {
    const localDb = await localDbPromise;
    const backupDir = path.join(tempDir, "backups");
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-06T00:00:00.000Z"));

    try {
      const first = await localDb.createLocalBackup("same-label");
      const firstPath = path.join(backupDir, first.filename);
      const firstContent = fs.readFileSync(firstPath, "utf-8");
      const second = await localDb.createLocalBackup("same-label");
      const secondPath = path.join(backupDir, second.filename);

      expect(first.filename).toBe("2026-05-06T00-00-00-000Z-same-label.json");
      expect(second.filename).toBe(
        "2026-05-06T00-00-00-000Z-same-label-2.json"
      );
      expect(first.filename).not.toBe(second.filename);
      expect(fs.existsSync(firstPath)).toBe(true);
      expect(fs.existsSync(secondPath)).toBe(true);
      expect(fs.readFileSync(firstPath, "utf-8")).toBe(firstContent);
    } finally {
      vi.useRealTimers();
    }
  }, 15000);

  it("returns a traceable user import receipt with the pre-import backup", async () => {
    const localDb = await localDbPromise;
    const appRouter = await appRouterPromise;
    const bob = await localDb.getUserByOpenId("local:bob");

    expect(bob).toBeTruthy();

    const { user: source } = await localDb.registerLocalAuthUser({
      username: "receipt-source",
      name: "Receipt Source",
      password: "secret789",
    });
    await localDb.addCustomRecord({
      userId: source.id,
      date: "2026-05-05",
      recordType: "note",
      title: "receipt source note",
      value: null,
      unit: null,
      tags: JSON.stringify(["receipt"]),
      notes: "used by import receipt test",
    });

    const payload = await localDb.exportUserData(source.id);
    const caller = appRouter.createCaller(
      createProtectedContext(bob as NonNullable<TrpcContext["user"]>)
    );
    const beforeBackups = await localDb.listLocalBackups();

    const result = await caller.dataSafety.importMine({
      payload,
      mode: "merge",
    });

    const afterBackups = await localDb.listLocalBackups();
    expect(result.mode).toBe("merge");
    expect(result.importedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(result.preImportBackup.filename).toContain("pre-import");
    expect(result.preImportBackup.size).toBeGreaterThan(0);
    expect(result.imported.customRecords).toBe(1);
    expect(result.warnings).toEqual([]);
    expect(afterBackups.map(item => item.filename)).toContain(
      result.preImportBackup.filename
    );
    expect(afterBackups.length).toBe(beforeBackups.length + 1);
  }, 20000);

  it("inspects attachment binary fingerprint diffs for archive backups", async () => {
    const localDb = await localDbPromise;
    const alice = await localDb.getUserByOpenId("local:alice");

    expect(alice).toBeTruthy();

    const changedKey = `${alice!.id}-files/fingerprint-changed.txt`;
    const backupOnlyKey = `${alice!.id}-files/fingerprint-backup-only.txt`;
    const missingInBackupKey = `${alice!.id}-files/fingerprint-missing-in-backup.txt`;
    const currentOnlyKey = `${alice!.id}-files/fingerprint-current-only.txt`;
    const currentMissingKey = `${alice!.id}-files/fingerprint-current-missing.txt`;

    writeUpload(changedKey, "fingerprint backup v1");
    await localDb.addUserFile({
      userId: alice!.id,
      filename: "fingerprint-changed.txt",
      fileKey: changedKey,
      url: `/uploads/${changedKey}`,
      mimeType: "text/plain",
      size: 21,
      category: "note",
      notes: "content will change after backup",
    });

    writeUpload(backupOnlyKey, "fingerprint backup only");
    const backupOnlyFile = await localDb.addUserFile({
      userId: alice!.id,
      filename: "fingerprint-backup-only.txt",
      fileKey: backupOnlyKey,
      url: `/uploads/${backupOnlyKey}`,
      mimeType: "text/plain",
      size: 23,
      category: "note",
      notes: "metadata will be removed after backup",
    });

    await localDb.addUserFile({
      userId: alice!.id,
      filename: "fingerprint-missing-in-backup.txt",
      fileKey: missingInBackupKey,
      url: `/uploads/${missingInBackupKey}`,
      mimeType: "text/plain",
      size: 19,
      category: "note",
      notes: "binary intentionally missing at backup time",
    });

    const backup = await localDb.createLocalBackup("fingerprint-diff");
    const backupPayload = await localDb.exportLocalBackupPayload(
      backup.filename
    );
    if (!("attachments" in backupPayload)) {
      throw new Error("Expected archive backup payload");
    }
    const changedBackupAttachment = backupPayload.attachments.files.find(
      file => file.fileKey === changedKey
    );
    expect(changedBackupAttachment).toEqual(
      expect.objectContaining({
        sha256: sha256Text("fingerprint backup v1"),
      })
    );

    writeUpload(changedKey, "fingerprint current v2");
    await localDb.deleteUserFile(backupOnlyFile.id, alice!.id);
    writeUpload(missingInBackupKey, "late current binary");
    writeUpload(currentOnlyKey, "current only binary");
    await localDb.addUserFile({
      userId: alice!.id,
      filename: "fingerprint-current-only.txt",
      fileKey: currentOnlyKey,
      url: `/uploads/${currentOnlyKey}`,
      mimeType: "text/plain",
      size: 19,
      category: "note",
      notes: "added after backup",
    });
    await localDb.addUserFile({
      userId: alice!.id,
      filename: "fingerprint-current-missing.txt",
      fileKey: currentMissingKey,
      url: `/uploads/${currentMissingKey}`,
      mimeType: "text/plain",
      size: 21,
      category: "note",
      notes: "current metadata without binary",
    });

    const inspection = await localDb.inspectLocalBackup(backup.filename);

    expect(inspection.attachmentDiff).toEqual(
      expect.objectContaining({
        supported: true,
        totals: expect.objectContaining({
          addedInBackup: 1,
          missingFromBackup: 2,
          changed: 1,
          missingInBackupBundle: 1,
          missingOnCurrentDisk: 1,
        }),
      })
    );
    expect(
      inspection.attachmentDiff.examples.addedInBackup.some(example =>
        example.filename.includes("fingerprint-backup-only")
      )
    ).toBe(true);
    expect(
      inspection.attachmentDiff.examples.missingFromBackup.some(example =>
        example.filename.includes("fingerprint-current-only")
      )
    ).toBe(true);
    expect(
      inspection.attachmentDiff.examples.changed.some(
        example =>
          example.filename.includes("fingerprint-changed") &&
          example.backupSha256 === changedBackupAttachment?.sha256 &&
          typeof example.currentSha256 === "string" &&
          example.backupSha256 !== example.currentSha256
      )
    ).toBe(true);
    expect(
      inspection.attachmentDiff.examples.missingInBackupBundle.some(example =>
        example.filename.includes("fingerprint-missing-in-backup")
      )
    ).toBe(true);
    expect(
      inspection.attachmentDiff.examples.missingOnCurrentDisk.some(example =>
        example.filename.includes("fingerprint-current-missing")
      )
    ).toBe(true);

    const hashlessPayload = JSON.parse(JSON.stringify(backupPayload));
    for (const file of hashlessPayload.attachments.files) {
      delete file.sha256;
    }
    const hashlessBackup = await localDb.importLocalBackupPayload(
      hashlessPayload,
      "hashless-fallback"
    );
    const hashlessInspection = await localDb.inspectLocalBackup(
      hashlessBackup.filename
    );
    expect(
      hashlessInspection.attachmentDiff.examples.changed.some(
        example =>
          example.filename.includes("fingerprint-changed") &&
          example.backupSha256 === sha256Text("fingerprint backup v1")
      )
    ).toBe(true);

    const mismatchedPayload = JSON.parse(JSON.stringify(backupPayload));
    mismatchedPayload.attachments.files[0].sha256 = "0".repeat(64);
    await expect(
      localDb.importLocalBackupPayload(
        mismatchedPayload,
        "mismatched-fingerprint"
      )
    ).rejects.toThrow("Mismatched backup attachment fingerprint");
  }, 15000);

  it("rejects unsafe portable backup package variants before staging backup files", async () => {
    const localDb = await localDbPromise;
    const alice = await localDb.getUserByOpenId("local:alice");

    expect(alice).toBeTruthy();

    const fileKey = `${alice!.id}-files/portable-negative.txt`;
    writeUpload(fileKey, "portable negative attachment");
    await localDb.addUserFile({
      userId: alice!.id,
      filename: "portable-negative.txt",
      fileKey,
      url: `/uploads/${fileKey}`,
      mimeType: "text/plain",
      size: "portable negative attachment".length,
      category: "note",
      notes: "negative portable backup baseline",
    });

    const backup = await localDb.createLocalBackup("portable-negative-source");
    const payload = await localDb.exportLocalBackupPayload(backup.filename);

    if (!("attachments" in payload)) {
      throw new Error("Expected archive backup payload");
    }

    const cases: Array<{
      label: string;
      mutate: (candidate: any) => void;
      message: string;
    }> = [
      {
        label: "unsafe-store-key",
        mutate: candidate => {
          candidate.store.userFiles[0].fileKey = "../evil-store.txt";
        },
        message: "Unsafe backup file key",
      },
      {
        label: "unsafe-attachment-key",
        mutate: candidate => {
          candidate.attachments.files.push({
            fileKey: "../evil-attachment.txt",
            filename: "evil-attachment.txt",
            size: 0,
            contentBase64: "",
            sha256: sha256Text(""),
            missing: false,
          });
        },
        message: "Unsafe backup file key",
      },
      {
        label: "invalid-attachment-content",
        mutate: candidate => {
          candidate.attachments.files[0].contentBase64 = 42;
        },
        message: "Invalid backup attachment content",
      },
      {
        label: "invalid-attachment-missing-flag",
        mutate: candidate => {
          candidate.attachments.files[0].missing = "false";
        },
        message: "Invalid backup attachment missing flag",
      },
      {
        label: "invalid-attachment-size",
        mutate: candidate => {
          candidate.attachments.files[0].size = 999;
        },
        message: "Invalid backup attachment size",
      },
      {
        label: "invalid-attachment-fingerprint",
        mutate: candidate => {
          candidate.attachments.files[0].sha256 = "not-a-sha256";
        },
        message: "Invalid backup attachment fingerprint",
      },
    ];

    for (const testCase of cases) {
      const beforeBackups = await localDb.listLocalBackups();
      const candidate = JSON.parse(JSON.stringify(payload));
      testCase.mutate(candidate);

      await expect(
        localDb.importLocalBackupPayload(candidate, testCase.label)
      ).rejects.toThrow(testCase.message);

      const afterBackups = await localDb.listLocalBackups();
      expect(afterBackups.map(item => item.filename)).toEqual(
        beforeBackups.map(item => item.filename)
      );
      expect(
        afterBackups.some(item => item.filename.includes(testCase.label))
      ).toBe(false);
    }
  }, 15000);

  it("preserves zero-byte attachment binaries across backup restore and user import", async () => {
    const localDb = await localDbPromise;
    const alice = await localDb.getUserByOpenId("local:alice");
    const bob = await localDb.getUserByOpenId("local:bob");

    expect(alice).toBeTruthy();
    expect(bob).toBeTruthy();

    const zeroKey = `${alice!.id}-files/zero-byte.txt`;
    writeUpload(zeroKey, "");
    await localDb.addUserFile({
      userId: alice!.id,
      filename: "zero-byte.txt",
      fileKey: zeroKey,
      url: `/uploads/${zeroKey}`,
      mimeType: "text/plain",
      size: 0,
      category: "note",
      notes: "empty but valid file",
    });

    const backup = await localDb.createLocalBackup("zero-byte");
    const payload = await localDb.exportLocalBackupPayload(backup.filename);

    expect(
      "attachments" in payload &&
        payload.attachments.files.some(
          file =>
            file.fileKey === zeroKey &&
            file.missing === false &&
            file.contentBase64 === "" &&
            file.sha256 === sha256Text("")
        )
    ).toBe(true);

    const inspection = await localDb.inspectLocalBackup(backup.filename);
    expect(inspection.attachmentDiff.supported).toBe(true);
    expect(inspection.attachmentDiff.totals.unchanged).toBeGreaterThan(0);
    expect(
      inspection.attachmentDiff.examples.missingInBackupBundle.some(
        example => example.fileKey === zeroKey
      )
    ).toBe(false);
    expect(
      inspection.attachmentDiff.examples.missingOnCurrentDisk.some(
        example => example.fileKey === zeroKey
      )
    ).toBe(false);

    fs.unlinkSync(path.join(process.env.LOCAL_UPLOAD_DIR!, zeroKey));
    await localDb.restoreLocalBackup(backup.filename);

    const restoredZeroPath = path.join(process.env.LOCAL_UPLOAD_DIR!, zeroKey);
    expect(fs.existsSync(restoredZeroPath)).toBe(true);
    expect(fs.statSync(restoredZeroPath).size).toBe(0);

    const exported = await localDb.exportUserData(alice!.id);
    expect(
      "attachments" in exported &&
        exported.attachments.files.some(
          file =>
            file.fileKey === zeroKey &&
            file.missing === false &&
            file.contentBase64 === "" &&
            file.sha256 === sha256Text("")
        )
    ).toBe(true);

    await localDb.importUserData(bob!.id, exported, "merge");
    const bobZeroFiles = (await localDb.getUserFiles(bob!.id)).filter(
      file => file.filename === "zero-byte.txt"
    );
    expect(bobZeroFiles.length).toBeGreaterThan(0);
    expect(
      bobZeroFiles.some(
        file =>
          fs.existsSync(
            path.join(process.env.LOCAL_UPLOAD_DIR!, file.fileKey)
          ) &&
          fs.statSync(path.join(process.env.LOCAL_UPLOAD_DIR!, file.fileKey))
            .size === 0
      )
    ).toBe(true);
  }, 15000);

  it("marks omitted archive attachment bundles as unsupported for binary diff", async () => {
    const localDb = await localDbPromise;
    const backup = await localDb.createLocalBackup("omitted-bundle-source");
    const payload = await localDb.exportLocalBackupPayload(backup.filename);

    if (!("attachments" in payload)) {
      throw new Error("Expected archive backup payload");
    }

    const omittedPayload = {
      ...payload,
      attachments: {
        mode: "omitted" as const,
        totalFiles: payload.attachments.totalFiles,
        totalBytes: payload.attachments.totalBytes,
        files: [],
      },
    };
    const omittedBackup = await localDb.importLocalBackupPayload(
      omittedPayload,
      "omitted-bundle"
    );
    const inspection = await localDb.inspectLocalBackup(omittedBackup.filename);

    expect(inspection.attachments.mode).toBe("omitted");
    expect(inspection.attachmentDiff).toEqual(
      expect.objectContaining({
        supported: false,
        reason: expect.stringContaining("omitted attachment binaries"),
      })
    );
  }, 15000);

  it("restores legacy JSON-only backups without attachment archive metadata", async () => {
    const localDb = await localDbPromise;
    const alice = await localDb.getUserByOpenId("local:alice");

    expect(alice).toBeTruthy();

    const legacyBackupDir = path.join(tempDir, "backups");
    fs.mkdirSync(legacyBackupDir, { recursive: true });
    const legacyFilename = "legacy.json";
    fs.copyFileSync(
      process.env.LOCAL_SERVER_DATA_FILE!,
      path.join(legacyBackupDir, legacyFilename)
    );
    const inspection = await localDb.inspectLocalBackup(legacyFilename);

    expect(inspection).toEqual(
      expect.objectContaining({
        filename: legacyFilename,
        archiveType: "legacy-json",
        attachments: expect.objectContaining({
          supported: false,
          mode: "legacy",
        }),
        warnings: expect.arrayContaining([
          "Legacy JSON-only backup: uploaded attachment binaries are not embedded in this file.",
        ]),
        recordDiff: expect.objectContaining({
          totals: expect.objectContaining({
            addedInBackup: 0,
            missingFromBackup: 0,
            changed: 0,
          }),
        }),
        attachmentDiff: expect.objectContaining({
          supported: false,
          reason: expect.stringContaining("Legacy JSON-only backups"),
        }),
      })
    );

    await localDb.addCustomRecord({
      userId: alice!.id,
      date: "2026-04-10",
      recordType: "legacy-test",
      title: "will be removed by restore",
      value: 1,
      unit: "x",
      tags: JSON.stringify([]),
      notes: null,
    });

    const divergentInspection =
      await localDb.inspectLocalBackup(legacyFilename);
    expect(divergentInspection.recordDiff.totals.missingFromBackup).toBe(1);
    expect(
      divergentInspection.recordDiff.modules
        .find(module => module.key === "customRecords")
        ?.missingExamples.some(example =>
          example.label.includes("will be removed by restore")
        )
    ).toBe(true);

    await localDb.restoreLocalBackup(legacyFilename);

    const restored = await localDb.getCustomRecords(alice!.id);
    expect(restored.some(item => item.recordType === "legacy-test")).toBe(
      false
    );
  }, 15000);

  it("normalizes legacy remote file urls to the stable uploads route", async () => {
    const localDb = await localDbPromise;
    const alice = await localDb.getUserByOpenId("local:alice");

    expect(alice).toBeTruthy();

    const previousStorageDriver = process.env.STORAGE_DRIVER;
    process.env.STORAGE_DRIVER = "forge";
    try {
      const legacyRemoteFileKey = `${alice!.id}-files/legacy-remote-link.txt`;
      await localDb.addUserFile({
        userId: alice!.id,
        filename: "legacy-remote-link.txt",
        fileKey: legacyRemoteFileKey,
        url: "https://legacy-storage.example.com/legacy-remote-link.txt",
        mimeType: "text/plain",
        size: 12,
        category: "note",
        notes: "legacy remote link",
      });

      const aliceFiles = await localDb.getUserFiles(alice!.id);
      const legacyFile = aliceFiles.find(
        item => item.fileKey === legacyRemoteFileKey
      );
      expect(legacyFile?.url).toBe(`/uploads/${legacyRemoteFileKey}`);

      const byId = await localDb.getUserFileById(legacyFile!.id, alice!.id);
      expect(byId?.url).toBe(`/uploads/${legacyRemoteFileKey}`);

      const byKey = await localDb.getUserFileByKey(
        legacyRemoteFileKey,
        alice!.id
      );
      expect(byKey?.url).toBe(`/uploads/${legacyRemoteFileKey}`);

      const exported = await localDb.exportUserData(alice!.id);
      const exportedLegacyFile = exported.data.userFiles.find(
        item => item.fileKey === legacyRemoteFileKey
      );
      expect(exportedLegacyFile?.url).toBe(`/uploads/${legacyRemoteFileKey}`);

      await localDb.deleteUserFile(legacyFile!.id, alice!.id);
    } finally {
      if (previousStorageDriver == null) {
        delete process.env.STORAGE_DRIVER;
      } else {
        process.env.STORAGE_DRIVER = previousStorageDriver;
      }
    }
  });
});
