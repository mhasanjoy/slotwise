import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    InternalServerErrorException,
    Logger,
    NotFoundException,
} from "@nestjs/common";
import {
    isForeignKeyViolation,
    isUniqueViolation,
} from "../common/helpers/db-errors.js";
import { db } from "../prisma/db.js";
import { CreateRoleDto } from "./dto/create-role.dto.js";
import { GetRolesQueryDto } from "./dto/get-roles-query.dto.js";
import { UpdateRoleDto } from "./dto/update-role.dto.js";

@Injectable()
export class RoleService {
    private readonly logger = new Logger(RoleService.name);

    private async throwNotFoundOrSystem(
        roleId: string,
        action: "updated" | "deleted",
    ): Promise<never> {
        const role = await db.orm.public.Role.select("isSystem").first({
            id: roleId,
        });

        if (!role) {
            throw new NotFoundException("Role not found");
        }

        throw new ForbiddenException(`System roles cannot be ${action}`);
    }

    async create(dto: CreateRoleDto) {
        try {
            const role = await db.orm.public.Role.select(
                "id",
                "name",
                "description",
                "isSystem",
                "createdAt",
                "updatedAt",
            ).create(dto);

            return {
                data: role,
                message: "Role created successfully",
            };
        } catch (error) {
            if (isUniqueViolation(error, "roles_name_key")) {
                throw new ConflictException(
                    "A role with this name already exists",
                );
            }

            this.logger.error("Failed to create role: ", error);

            throw new InternalServerErrorException("Failed to create role");
        }
    }

    async findAll(query: GetRolesQueryDto) {
        const { page, limit, search, isSystem } = query;
        const offset = (page - 1) * limit;

        const [roles, total] = await Promise.all([
            db.orm.public.Role.select(
                "id",
                "name",
                "description",
                "isSystem",
                "createdAt",
                "updatedAt",
            )
                .where((r) =>
                    search ? r.name.ilike(`%${search}%`) : r.name.ilike("%"),
                )
                .where((r) =>
                    isSystem !== undefined
                        ? r.isSystem.eq(isSystem)
                        : r.isSystem.eq(r.isSystem),
                )
                .orderBy([(r) => r.createdAt.desc()])
                .limit(limit)
                .offset(offset)
                .all(),

            db.orm.public.Role.where((r) =>
                search ? r.name.ilike(`%${search}%`) : r.name.ilike("%"),
            )
                .where((r) =>
                    isSystem !== undefined
                        ? r.isSystem.eq(isSystem)
                        : r.isSystem.eq(r.isSystem),
                )
                .count(),
        ]);

        const totalCount = Number(total);

        return {
            data: roles,
            meta: {
                total: totalCount,
                page,
                limit,
                totalPages: Math.ceil(totalCount / limit),
            },
        };
    }

    async update(roleId: string, dto: UpdateRoleDto) {
        const updateData = {
            ...(dto.name !== undefined && { name: dto.name }),
            ...(dto.description !== undefined && {
                description: dto.description,
            }),
        };

        if (Object.keys(updateData).length === 0) {
            throw new BadRequestException("No fields provided for update");
        }

        let updated;

        try {
            // The system-role check is part of the UPDATE, so it can't race
            updated = await db.orm.public.Role.select(
                "id",
                "name",
                "description",
                "isSystem",
                "createdAt",
                "updatedAt",
            )
                .where({ id: roleId, isSystem: false })
                .update(updateData);
        } catch (error) {
            if (isUniqueViolation(error, "roles_name_key")) {
                throw new ConflictException("Role name already exists");
            }

            this.logger.error("Failed to update role: ", error);
            throw new InternalServerErrorException("Failed to update role");
        }

        if (!updated) {
            await this.throwNotFoundOrSystem(roleId, "updated");
        }

        return { data: updated, message: "Role updated successfully" };
    }

    async remove(roleId: string) {
        let deleted;

        try {
            deleted = await db.orm.public.Role.where({
                id: roleId,
                isSystem: false,
            }).delete();
        } catch (error) {
            if (isForeignKeyViolation(error)) {
                throw new ConflictException(
                    "Role is assigned to users and cannot be deleted",
                );
            }

            this.logger.error("Failed to delete role: ", error);
            throw new InternalServerErrorException("Failed to delete role");
        }

        if (!deleted) {
            await this.throwNotFoundOrSystem(roleId, "deleted");
        }

        return { message: "Role deleted successfully" };
    }
}
