import { Module } from "@nestjs/common";
import { StudentStudyMaterialsController } from "./student-study-materials.controller";
import { StudyMaterialsCoreModule } from "./study-materials-core.module";

@Module({
  imports: [StudyMaterialsCoreModule],
  controllers: [StudentStudyMaterialsController],
})
export class StudentStudyMaterialsModule {}
