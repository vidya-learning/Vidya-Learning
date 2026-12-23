import { Module } from "@nestjs/common";
import { PlatformManagementController } from "./platform-management.controller";
import { ManagementService } from "./management.service";

@Module({
  controllers: [PlatformManagementController],
  providers: [ManagementService],
})
export class PlatformManagementModule {}
