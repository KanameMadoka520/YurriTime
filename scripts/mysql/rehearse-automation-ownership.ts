import {
  emitMysqlOwnerMachineReport,
  getMysqlRehearsalReportFile,
  writeMysqlRehearsalReport,
} from "./rehearsalReport";
import { runMysqlOwnerDirectRehearsal } from "./rehearse-automation-ownership-runner";

runMysqlOwnerDirectRehearsal()
  .then(report => {
    writeMysqlRehearsalReport(getMysqlRehearsalReportFile(), report);

    if (process.env.MYSQL_REHEARSAL_EMIT_MACHINE_REPORT === "1") {
      emitMysqlOwnerMachineReport(report);
    }

    if (report.ok) {
      console.log(
        JSON.stringify(
          {
            ok: true,
            databaseName: report.database.name,
            tickMs: report.metrics.tickMs,
            initialOwner: report.owners.initialOwner,
            initialOwnerConnectionId: report.observations.initialOwnerConnectionId,
            failoverOwner: report.owners.failoverOwner,
            failoverOwnerConnectionId:
              report.observations.failoverOwnerConnectionId,
            handoffLatencyMs: report.metrics.handoffLatencyMs,
          },
          null,
          2
        )
      );
      process.exit(0);
      return;
    }

    console.error("[rehearse:mysql-owner] Failed:", report.error);
    process.exit(1);
  })
  .catch(error => {
    console.error("[rehearse:mysql-owner] Failed:", error);
    process.exit(1);
  });
