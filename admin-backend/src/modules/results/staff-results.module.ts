import { Module } from "@nestjs/common";
import { ResultsCoreModule } from "./results-core.module";
import { StaffResultsController } from "./staff-results.controller";

@Module({
  imports: [ResultsCoreModule],
  controllers: [StaffResultsController],
})
export class StaffResultsModule {}
