import { Global, Module } from "@nestjs/common";
import { AccessService } from "./access.service";
import { ManagementService } from "./management.service";
import { ManagementController } from "./management.controller";

@Global()
@Module({
  controllers: [ManagementController],
  providers: [AccessService, ManagementService],
  exports: [AccessService, ManagementService],
})
export class ManagementModule {}
