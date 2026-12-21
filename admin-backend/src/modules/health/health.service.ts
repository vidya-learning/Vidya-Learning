import { Inject, Injectable } from "@nestjs/common";
import { DbService } from "../../db/db.service";

@Injectable()
export class HealthService {
  constructor(@Inject(DbService) private readonly db: DbService) {}

  async checkDatabase(): Promise<{
    status: "ok";
    database: "up";
    branch: string | null;
  }> {
    await this.db.query("SELECT 1");
    return {
      status: "ok",
      database: "up",
      branch: process.env.NEON_BRANCH ?? null,
    };
  }
}
