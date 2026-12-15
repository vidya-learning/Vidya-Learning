import { Module } from "@nestjs/common";
import { SuperAdminAuthController } from "./super-admin-auth.controller";
import { SuperAdminAuthService } from "./super-admin-auth.service";
import { SuperAdminRoleGuard } from "./super-admin-role.guard";
import { OrganisationsController } from "./organisations.controller";
import { OrganisationsService } from "./organisations.service";

@Module({
  controllers: [SuperAdminAuthController, OrganisationsController],
  providers: [SuperAdminAuthService, SuperAdminRoleGuard, OrganisationsService],
  exports: [SuperAdminAuthService, OrganisationsService],
})
export class SuperAdminModule {}
