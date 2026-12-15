import { Password } from "../../common/decorators/password.decorator.js";

export class ChangePasswordDto {
    @Password()
    currentPassword: string;

    @Password()
    newPassword: string;
}
