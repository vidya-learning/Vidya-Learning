import { Module } from "@nestjs/common";
import { StudentProgressClient } from "./student-progress.client";

@Module({
  providers: [StudentProgressClient],
  exports: [StudentProgressClient],
})
export class StudentProgressClientModule {}
