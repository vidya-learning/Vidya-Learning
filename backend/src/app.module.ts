import { Module } from "@nestjs/common";
import { ManagementModule } from "./modules/management/management.module";
import { ConfigModule } from "@nestjs/config";
import { AuthModule } from "./modules/auth/auth.module";
import { DbModule } from "./db/db.module";
import { loadRootEnv, rootEnvFilePaths } from "./config/env";
import { MailerModule } from "./mailer/mailer.module";
import { AdminModule } from "./modules/admin/admin.module";
import { AnnouncementsModule } from "./modules/announcements/announcements.module";
import { SuperAdminModule } from "./modules/super-admin/super-admin.module";
import { AttendanceModule } from "./modules/attendance/attendance.module";
import { CurriculumModule } from "./modules/curriculum/curriculum.module";
import { HealthModule } from "./modules/health/health.module";
import { LearningModule } from "./modules/learning/learning.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { ResultsModule } from "./modules/results/results.module";
import { SchoolsModule } from "./modules/schools/schools.module";
import { StudentsModule } from "./modules/students/students.module";
import { StudyMaterialsModule } from "./modules/study-materials/study-materials.module";
import { SupportModule } from "./modules/support/support.module";

loadRootEnv();

/**
 * Root Nest module — feature modules live under `src/modules/*`.
 * Cross-cutting auth/db/mailer stay at `src/{auth,db,mailer}`.
 *
 * API surface (aliases without `/v1` are also available, plus `/health`):
 * auth · students · schools · curriculum · learning · notifications · study-materials · support.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: rootEnvFilePaths(),
    }),
    DbModule,
    ManagementModule,
    MailerModule,
    AuthModule,
    AdminModule,
    SuperAdminModule,
    HealthModule,
    StudentsModule,
    SchoolsModule,
    CurriculumModule,
    LearningModule,
    NotificationsModule,
    SupportModule,
    StudyMaterialsModule,
    AttendanceModule,
    AnnouncementsModule,
    ResultsModule,
  ],
})
export class AppModule {}
