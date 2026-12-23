import { Module } from "@nestjs/common";
import { AdminAuthController } from "./admin-auth.controller";
import { AdminAuthService } from "./admin-auth.service";
import { AdminRoleGuard } from "./admin-role.guard";
import { StaffRoleGuard } from "./staff-role.guard";
import { StaffController } from "./staff.controller";
import { StaffService } from "./staff.service";
import { BulkImportController } from "./bulk-import.controller";
import { BulkImportService } from "./bulk-import.service";
import { ManagementModule } from "../management/management.module";

@Module({
  imports: [ManagementModule],
  controllers: [AdminAuthController, StaffController, BulkImportController],
  providers: [
    AdminAuthService,
    AdminRoleGuard,
    StaffRoleGuard,
    StaffService,
    BulkImportService,
  ],
  exports: [AdminAuthService],
})
export class AdminModule {}
