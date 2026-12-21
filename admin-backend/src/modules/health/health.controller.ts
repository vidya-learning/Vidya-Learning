import {
  Controller,
  Get,
  Inject,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { HealthService } from "./health.service";

@ApiTags("health")
@Controller()
export class HealthController {
  constructor(
    @Inject(HealthService) private readonly healthService: HealthService
  ) {}

  @Get("health")
  @ApiOperation({ summary: "Health check" })
  health() {
    return { status: "ok" };
  }

  @Get("health/db")
  @ApiOperation({ summary: "Database connectivity check" })
  async healthDb() {
    try {
      return await this.healthService.checkDatabase();
    } catch (err) {
      throw new ServiceUnavailableException({
        status: "error",
        database: "down",
        message: err instanceof Error ? err.message : "database unreachable",
      });
    }
  }
}
