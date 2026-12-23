import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { loadRootEnv, rootEnvFilePaths } from "./config/env";
import { DbModule } from "./db/db.module";
import { AccessModule } from "./modules/management/access.module";
import { PlatformManagementModule } from "./modules/management/platform-management.module";
import { HealthModule } from "./modules/health/health.module";
import { SuperAdminModule } from "./modules/super-admin/super-admin.module";

loadRootEnv();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: rootEnvFilePaths() }),
    DbModule,
    AccessModule,
    HealthModule,
    SuperAdminModule,
    PlatformManagementModule,
  ],
})
export class AppSuperAdminModule {}
