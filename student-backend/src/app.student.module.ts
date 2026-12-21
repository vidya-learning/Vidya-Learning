import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { loadRootEnv, rootEnvFilePaths } from "./config/env";
import { DbModule } from "./db/db.module";
import { StudentGrpcModule } from "./grpc/student-grpc.module";
import { MailerModule } from "./mailer/mailer.module";
import { StudentAnnouncementsModule } from "./modules/announcements/student-announcements.module";
import { StudentAttendanceModule } from "./modules/attendance/student-attendance.module";
import { AuthModule } from "./modules/auth/auth.module";
import { CurriculumModule } from "./modules/curriculum/curriculum.module";
import { HealthModule } from "./modules/health/health.module";
import { StudentLearningModule } from "./modules/learning/student-learning.module";
import { AccessModule } from "./modules/management/access.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { StudentResultsModule } from "./modules/results/student-results.module";
import { SchoolsModule } from "./modules/schools/schools.module";
import { StudentsModule } from "./modules/students/students.module";
import { StudentStudyMaterialsModule } from "./modules/study-materials/student-study-materials.module";
import { SupportModule } from "./modules/support/support.module";

loadRootEnv();

/**
 * Composition root for the student-facing API (`main.student.ts`).
 *
 * Only student controllers are registered here plus the internal gRPC
 * ProgressService consumed by the admin API. Staff/principal/super-admin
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
    AuthModule,
    HealthModule,
    StudentsModule,
    SchoolsModule,
    CurriculumModule,
    NotificationsModule,
    SupportModule,
    StudentLearningModule,
    StudentAnnouncementsModule,
    StudentResultsModule,
    StudentStudyMaterialsModule,
    StudentAttendanceModule,
    StudentGrpcModule,
  ],
})
export class AppStudentModule {}
