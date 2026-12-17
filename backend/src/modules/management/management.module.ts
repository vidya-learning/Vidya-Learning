import { Module } from "@nestjs/common";
import { AccessModule } from "./access.module";
import { ManagementController } from "./management.controller";
import { ManagementService } from "./management.service";

/**
 * Staff/principal management surface (accounts, assignments, settings,
 * security events). Imported only by the admin API and the legacy combined app.
 */
@Module({
  imports: [AccessModule],
  controllers: [ManagementController],
  providers: [ManagementService],
  exports: [ManagementService],
})
export class ManagementModule {}
