import { Module } from "@nestjs/common";
import { AdminAuthController } from "./admin-auth.controller";
import { AdminAuthService } from "./admin-auth.service";
import { AdminRoleGuard } from "./admin-role.guard";
import { StaffRoleGuard } from "./staff-role.guard";
import { StaffController } from "./staff.controller";
import { StaffService } from "./staff.service";
import { ManagementModule } from "../management/management.module";

@Module({
  imports: [ManagementModule],
  controllers: [AdminAuthController, StaffController],
  providers: [AdminAuthService, AdminRoleGuard, StaffRoleGuard, StaffService],
  exports: [AdminAuthService],
})
export class AdminModule {}
