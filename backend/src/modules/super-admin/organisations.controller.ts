import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Patch,
  Param,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { ApiZodBody } from "../../common/zod-openapi";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { JwtAuthGuard } from "../auth/jwt.guard";
import { SuperAdminRoleGuard } from "./super-admin-role.guard";
import { OrganisationsService } from "./organisations.service";
import {
  createOrganisationSchema,
  suggestShortNameQuerySchema,
  type CreateOrganisationInput,
  type SuggestShortNameQuery,
  updateOrganisationSchema,
  type UpdateOrganisationInput,
} from "./dto/organisation.schemas";

/**
 * Platform organisation management under `/api/v1/super-admin/organisations`.
 * Only the Super Admin may create or list organisations.
 */
@ApiTags("super-admin-organisations")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, SuperAdminRoleGuard)
@Controller("api/v1/super-admin/organisations")
export class OrganisationsController {
  constructor(
    @Inject(OrganisationsService)
    private readonly organisations: OrganisationsService
  ) {}

  @Get()
  @ApiOperation({
    summary: "List organisations",
    description: "Returns organisations (schools) managed by the platform.",
  })
  list() {
    return this.organisations.list();
  }

  @Get("suggest-short-name")
  @ApiOperation({
    summary: "Suggest organisation short name",
    description:
      "Suggests an available short name (max 8 chars) for the principal login id principal@<short>.org.",
  })
  suggestShortName(
    @Query(new ZodValidationPipe(suggestShortNameQuerySchema))
    query: SuggestShortNameQuery
  ) {
    return this.organisations.suggestShortName(query.schoolName);
  }

  @Post()
  @HttpCode(201)
  @ApiOperation({
    summary: "Create an organisation",
    description:
      "Creates a school/organisation record, assigns an internal org code (ORG000001), " +
      "and provisions the principal ADMIN login (principal@<short>.org) with a temporary password.",
  })
  @ApiZodBody(createOrganisationSchema)
  create(
    @Body(new ZodValidationPipe(createOrganisationSchema))
    body: CreateOrganisationInput
  ) {
    return this.organisations.create(body);
  }

  @Get("stats")
  stats() {
    return this.organisations.stats();
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body(new ZodValidationPipe(updateOrganisationSchema)) body: UpdateOrganisationInput) {
    return this.organisations.update(id, body);
  }

  @Post(":id/deactivate")
  setActive(@Param("id") id: string, @Body() body: { active?: boolean }) {
    return this.organisations.setActive(id, body.active !== false);
  }

  @Post(":id/reset-principal-password")
  resetPrincipalPassword(@Param("id") id: string) {
    return this.organisations.resetPrincipalPassword(id);
  }
}
