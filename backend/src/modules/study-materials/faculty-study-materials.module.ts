import { Module } from "@nestjs/common";
import { FacultyStudyMaterialsController } from "./faculty-study-materials.controller";
import { StudyMaterialsCoreModule } from "./study-materials-core.module";

@Module({
  imports: [StudyMaterialsCoreModule],
  controllers: [FacultyStudyMaterialsController],
})
export class FacultyStudyMaterialsModule {}
