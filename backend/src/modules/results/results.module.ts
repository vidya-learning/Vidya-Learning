import { Module } from "@nestjs/common";
import { ResultsService } from "./results.service";
import { StaffResultsController } from "./staff-results.controller";
import { StudentResultsController } from "./student-results.controller";

@Module({
  controllers: [StaffResultsController, StudentResultsController],
  providers: [ResultsService],
  exports: [ResultsService],
})
export class ResultsModule {}
