import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { loadRootEnv, rootEnvFilePaths } from "./config/env";
import { DbModule } from "./db/db.module";
import { AdminGrpcModule } from "./grpc/admin-grpc.module";
import { StudentGrpcModule } from "./grpc/student-grpc.module";
import { MailerModule } from "./mailer/mailer.module";
import { AdminModule } from "./modules/admin/admin.module";
import { AnnouncementsModule } from "./modules/announcements/announcements.module";
import { AttendanceModule } from "./modules/attendance/attendance.module";
import { AuthModule } from "./modules/auth/auth.module";
import { CurriculumModule } from "./modules/curriculum/curriculum.module";
import { HealthModule } from "./modules/health/health.module";
import { LearningModule } from "./modules/learning/learning.module";
import { AccessModule } from "./modules/management/access.module";
import { ManagementModule } from "./modules/management/management.module";
import { AdminProgressModule } from "./modules/progress/admin-progress.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { ResultsModule } from "./modules/results/results.module";
import { SchoolsModule } from "./modules/schools/schools.module";
import { StudentsModule } from "./modules/students/students.module";
import { StudyMaterialsModule } from "./modules/study-materials/study-materials.module";
import { SuperAdminModule } from "./modules/super-admin/super-admin.module";
import { SupportModule } from "./modules/support/support.module";

loadRootEnv();

/**
 * Legacy single-process composition (both student and admin routes on port
 * 4000). New deployments should use `AppStudentModule` (`main.student.ts`) and
 * `AppAdminModule` (`main.admin.ts`) as two separate services.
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
    ManagementModule,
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
    AdminProgressModule,
    StudentGrpcModule,
    AdminGrpcModule,
  ],
})
export class AppModule {}
