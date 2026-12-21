import { Module } from "@nestjs/common";
import { ResultsCoreModule } from "./results-core.module";
import { StaffResultsController } from "./staff-results.controller";
import { StudentResultsController } from "./student-results.controller";

/** Legacy combined module used by the single-process `main.ts` entry point. */
@Module({
  imports: [ResultsCoreModule],
  controllers: [StaffResultsController, StudentResultsController],
})
export class ResultsModule {}
