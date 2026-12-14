import { Module } from "@nestjs/common";
import { SuperAdminAuthController } from "./super-admin-auth.controller";
import { SuperAdminAuthService } from "./super-admin-auth.service";
import { SuperAdminRoleGuard } from "./super-admin-role.guard";

@Module({
  controllers: [SuperAdminAuthController],
  providers: [SuperAdminAuthService, SuperAdminRoleGuard],
  exports: [SuperAdminAuthService],
})
export class SuperAdminModule {}
