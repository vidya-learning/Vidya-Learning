import { Module } from "@nestjs/common";
import { ResultsCoreModule } from "./results-core.module";
import { StudentResultsController } from "./student-results.controller";

@Module({
  imports: [ResultsCoreModule],
  controllers: [StudentResultsController],
})
export class StudentResultsModule {}
