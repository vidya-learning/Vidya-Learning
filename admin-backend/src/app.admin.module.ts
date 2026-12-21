import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { loadRootEnv, rootEnvFilePaths } from "./config/env";
import { DbModule } from "./db/db.module";
import { AdminGrpcModule } from "./grpc/admin-grpc.module";
import { MailerModule } from "./mailer/mailer.module";
import { AdminModule } from "./modules/admin/admin.module";
import { StaffAnnouncementsModule } from "./modules/announcements/staff-announcements.module";
import { StaffAttendanceModule } from "./modules/attendance/staff-attendance.module";
import { HealthModule } from "./modules/health/health.module";
import { StaffLearningModule } from "./modules/learning/staff-learning.module";
import { AccessModule } from "./modules/management/access.module";
import { ManagementModule } from "./modules/management/management.module";
import { AdminProgressModule } from "./modules/progress/admin-progress.module";
import { StaffResultsModule } from "./modules/results/staff-results.module";
import { FacultyStudyMaterialsModule } from "./modules/study-materials/faculty-study-materials.module";
import { SuperAdminModule } from "./modules/super-admin/super-admin.module";

loadRootEnv();

/**
 * Composition root for the staff/admin API (`main.admin.ts`).
 *
 * Hosts principal, faculty and super-admin routes, management/audit endpoints,
 * and the internal gRPC ContentService consumed by the student API. Student
 * controllers are not loaded into this process at all.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: rootEnvFilePaths(),
    }),
    DbModule,
    MailerModule,
    AccessModule,
    AdminModule,
    SuperAdminModule,
    ManagementModule,
    HealthModule,
    StaffLearningModule,
    StaffAnnouncementsModule,
    StaffResultsModule,
    FacultyStudyMaterialsModule,
    StaffAttendanceModule,
    AdminGrpcModule,
    AdminProgressModule,
  ],
})
export class AppAdminModule {}
