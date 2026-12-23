import { Module } from "@nestjs/common";
import { AccessModule } from "./access.module";
import { ManagementController } from "./management.controller";
import { ManagementService } from "./management.service";

/**
 * School staff management surface (accounts, assignments and school profile).
 */
@Module({
  imports: [AccessModule],
  controllers: [ManagementController],
  providers: [ManagementService],
  exports: [ManagementService],
})
export class ManagementModule {}
